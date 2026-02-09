// TrustBlade Content Script - Badge Injection for Twitter/X

const BADGE_CLASS = "trustblade-badge";
const FACTCHECK_BTN_CLASS = "trustblade-factcheck-btn";
const RESULT_CLASS = "trustblade-result";
const AVATAR_RING_CLASS = "trustblade-avatar-ring";
const PROCESSED_ATTR = "data-trustblade-processed";
const TWEET_PROCESSED_ATTR = "data-trustblade-tweet-processed";
const AVATAR_PROCESSED_ATTR = "data-trustblade-avatar-processed";

// Cache for checked tweets
const checkedTweets = new Map();

// Check if extension context is still valid
function isContextValid() {
  try {
    return !!chrome.runtime?.id;
  } catch {
    return false;
  }
}

// Grade colors
const GRADE_COLORS = {
  "A+": { bg: "#22c55e", text: "#ffffff" },
  A: { bg: "#22c55e", text: "#ffffff" },
  "A-": { bg: "#4ade80", text: "#ffffff" },
  "B+": { bg: "#84cc16", text: "#ffffff" },
  B: { bg: "#a3e635", text: "#365314" },
  "B-": { bg: "#bef264", text: "#365314" },
  "C+": { bg: "#facc15", text: "#422006" },
  C: { bg: "#fbbf24", text: "#422006" },
  "C-": { bg: "#f59e0b", text: "#ffffff" },
  D: { bg: "#f97316", text: "#ffffff" },
  F: { bg: "#ef4444", text: "#ffffff" },
};

// Create compact badge for known profile
function createBadge(profile) {
  const colors = GRADE_COLORS[profile.trust_grade] || GRADE_COLORS.C;

  const badge = document.createElement("span");
  badge.className = BADGE_CLASS;
  badge.setAttribute("data-username", profile.username);
  badge.style.cssText = `
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 16px;
    padding: 0 4px;
    margin-left: 4px;
    font-size: 9px;
    font-weight: 700;
    border-radius: 3px;
    background-color: ${colors.bg};
    color: ${colors.text};
    cursor: pointer;
    vertical-align: middle;
    transition: transform 0.15s;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    line-height: 1;
  `;

  badge.textContent = profile.trust_grade;

  badge.addEventListener("mouseenter", () => {
    badge.style.transform = "scale(1.1)";
  });
  badge.addEventListener("mouseleave", () => {
    badge.style.transform = "scale(1)";
  });

  badge.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    window.open(`http://localhost:3000/profile/${profile.username}`, "_blank");
  });

  badge.title = `TrustBlade: ${profile.trust_grade} (${Math.round(profile.trust_score)}/100)\n${profile.total_claims} claims · Click for details`;

  return badge;
}

// Create trust score ring around avatar
function createAvatarRing(profile, avatarElement) {
  const colors = GRADE_COLORS[profile.trust_grade] || GRADE_COLORS.C;
  const score = Math.round(profile.trust_score);

  // Get avatar dimensions
  const avatarRect = avatarElement.getBoundingClientRect();
  const size = Math.max(avatarRect.width, avatarRect.height) || 40;

  const wrapper = document.createElement("div");
  wrapper.className = AVATAR_RING_CLASS;
  wrapper.style.cssText = `
    position: relative;
    display: inline-block;
  `;

  // SVG ring
  const ringSize = size + 6;
  const radius = (ringSize - 4) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / 100) * circumference;

  const ring = document.createElement("div");
  ring.style.cssText = `
    position: absolute;
    top: -3px;
    left: -3px;
    width: ${ringSize}px;
    height: ${ringSize}px;
    pointer-events: none;
    z-index: 1;
  `;

  ring.innerHTML = `
    <svg width="${ringSize}" height="${ringSize}" style="transform: rotate(-90deg);">
      <circle
        cx="${ringSize/2}"
        cy="${ringSize/2}"
        r="${radius}"
        fill="none"
        stroke="#e5e7eb"
        stroke-width="2"
      />
      <circle
        cx="${ringSize/2}"
        cy="${ringSize/2}"
        r="${radius}"
        fill="none"
        stroke="${colors.bg}"
        stroke-width="2.5"
        stroke-dasharray="${circumference}"
        stroke-dashoffset="${circumference - progress}"
        stroke-linecap="round"
      />
    </svg>
  `;

  // Grade badge at bottom right
  const gradeBadge = document.createElement("span");
  gradeBadge.style.cssText = `
    position: absolute;
    bottom: -2px;
    right: -2px;
    min-width: 14px;
    height: 14px;
    padding: 0 3px;
    font-size: 8px;
    font-weight: 700;
    border-radius: 4px;
    background: ${colors.bg};
    color: ${colors.text};
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1.5px solid white;
    z-index: 2;
    cursor: pointer;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  `;
  gradeBadge.textContent = profile.trust_grade;
  gradeBadge.title = `TrustBlade: ${profile.trust_grade} (${score}/100)`;

  gradeBadge.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    window.open(`http://localhost:3000/profile/${profile.username}`, "_blank");
  });

  wrapper.appendChild(ring);
  wrapper.appendChild(gradeBadge);

  return wrapper;
}

// Find avatar elements for a username
function findAvatarForUser(username, tweetElement) {
  // Find avatar image in the tweet
  const avatarImg = tweetElement.querySelector('div[data-testid="Tweet-User-Avatar"] img');
  if (avatarImg && !avatarImg.hasAttribute(AVATAR_PROCESSED_ATTR)) {
    return avatarImg;
  }
  return null;
}

// Get verdict color
function getVerdictColor(verdict) {
  switch (verdict) {
    case "TRUE": return "#22c55e";
    case "FALSE": return "#ef4444";
    case "MISLEADING": return "#f59e0b";
    default: return "#6b7280";
  }
}

// Get overall verdict from claims
function getOverallVerdict(claims) {
  if (!claims || claims.length === 0) return null;
  // If any FALSE, return FALSE. If any MISLEADING, return MISLEADING. Otherwise TRUE.
  if (claims.some(c => c.verdict === "FALSE")) return "FALSE";
  if (claims.some(c => c.verdict === "MISLEADING")) return "MISLEADING";
  if (claims.some(c => c.verdict === "TRUE")) return "TRUE";
  return "UNVERIFIABLE";
}

// Create fact-check button
function createFactCheckButton(tweetData, tweetElement) {
  const tweetKey = tweetData.tweet_id || tweetData.tweet_url || tweetData.tweet_text.substring(0, 50);
  const cachedResult = checkedTweets.get(tweetKey);
  const isChecked = cachedResult && cachedResult.claims && cachedResult.claims.length > 0;
  const verdict = isChecked ? getOverallVerdict(cachedResult.claims) : null;

  const btn = document.createElement("button");
  btn.className = FACTCHECK_BTN_CLASS;

  const bgColor = isChecked ? getVerdictColor(verdict) : "#536471";

  // 20% smaller: 28 * 0.8 = 22.4 ≈ 22
  btn.style.cssText = `
    display: flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    padding: 0;
    font-size: 9px;
    font-weight: 600;
    border-radius: 50%;
    background: ${bgColor};
    color: white;
    border: none;
    cursor: pointer;
    transition: all 0.15s;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    position: absolute;
    top: 12px;
    right: 80px;
    z-index: 5;
    opacity: 0.85;
  `;

  // Checkmark icon (smaller)
  btn.innerHTML = `
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  `;

  btn.title = isChecked ? "Click to view fact-check results" : "Fact-check this tweet";

  btn.addEventListener("mouseenter", () => {
    btn.style.opacity = "1";
    btn.style.transform = "scale(1.1)";
  });
  btn.addEventListener("mouseleave", () => {
    btn.style.opacity = "0.9";
    btn.style.transform = "scale(1)";
  });

  btn.addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopPropagation();

    console.log("TrustBlade: Button clicked", { tweetData, isChecked });

    // If already checked, toggle showing results
    if (isChecked) {
      const existingResult = tweetElement.querySelector(`.${RESULT_CLASS}`);
      if (existingResult) {
        existingResult.remove();
      } else {
        showFactCheckResults(tweetElement, cachedResult);
      }
      return;
    }

    // Show loading state
    btn.innerHTML = `
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" class="trustblade-spin">
        <path d="M12 2v4m0 12v4m-8-10H2m20 0h-2"/>
      </svg>
    `;
    btn.disabled = true;

    try {
      console.log("TrustBlade: Sending fact-check request...");
      const result = await chrome.runtime.sendMessage({
        type: "FACT_CHECK_TWEET",
        data: tweetData,
      });

      console.log("TrustBlade: Received result", result);

      if (result.success && result.claims && result.claims.length > 0) {
        // Cache the result
        checkedTweets.set(tweetKey, result);

        const newVerdict = getOverallVerdict(result.claims);
        btn.style.background = getVerdictColor(newVerdict);
        btn.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        `;
        btn.title = "Click to view fact-check results";

        // Show results
        showFactCheckResults(tweetElement, result);

        // Refresh username badges
        setTimeout(() => {
          document.querySelectorAll(`[${PROCESSED_ATTR}]`).forEach(el => el.removeAttribute(PROCESSED_ATTR));
          processUsernameBadges();
        }, 500);
      } else if (result.success) {
        btn.style.background = "#6b7280";
        btn.innerHTML = `<span style="font-size:10px">—</span>`;
        btn.title = "No verifiable claims found";
      } else {
        btn.style.background = "#ef4444";
        btn.innerHTML = `!`;
        btn.title = result.error || "Error";
      }
    } catch (error) {
      btn.style.background = "#ef4444";
      btn.innerHTML = `!`;
      btn.title = "Failed to check";
    }

    btn.disabled = false;
  });

  return btn;
}

// Show fact-check results under the tweet
function showFactCheckResults(tweetElement, result) {
  // Remove existing results
  const existing = tweetElement.querySelector(`.${RESULT_CLASS}`);
  if (existing) existing.remove();

  if (!result.claims || result.claims.length === 0) return;

  const container = document.createElement("div");
  container.className = RESULT_CLASS;
  container.style.cssText = `
    margin: 12px 0 0 0;
    padding: 12px;
    background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
    border-radius: 12px;
    border: 1px solid #e2e8f0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  `;

  const header = document.createElement("div");
  header.style.cssText = `
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
  `;

  const headerLeft = document.createElement("div");
  headerLeft.style.cssText = `display: flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 600; color: #475569;`;
  headerLeft.innerHTML = `
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
    TrustBlade
  `;

  const closeBtn = document.createElement("button");
  closeBtn.style.cssText = `
    background: none;
    border: none;
    cursor: pointer;
    padding: 2px;
    color: #94a3b8;
    display: flex;
    align-items: center;
  `;
  closeBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>`;
  closeBtn.addEventListener("click", () => container.remove());

  header.appendChild(headerLeft);
  header.appendChild(closeBtn);
  container.appendChild(header);

  result.claims.forEach((claim) => {
    const claimEl = document.createElement("div");
    claimEl.style.cssText = `
      padding: 10px;
      margin-bottom: 8px;
      background: white;
      border-radius: 8px;
      border-left: 3px solid ${getVerdictColor(claim.verdict)};
      box-shadow: 0 1px 2px rgba(0,0,0,0.05);
    `;

    const verdictBadge = document.createElement("span");
    verdictBadge.style.cssText = `
      display: inline-block;
      padding: 2px 6px;
      font-size: 9px;
      font-weight: 700;
      border-radius: 3px;
      background: ${getVerdictColor(claim.verdict)};
      color: white;
      margin-bottom: 6px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    `;
    verdictBadge.textContent = claim.verdict;

    const claimText = document.createElement("p");
    claimText.style.cssText = `
      font-size: 12px;
      color: #334155;
      margin: 6px 0;
      line-height: 1.4;
      font-style: italic;
    `;
    claimText.textContent = `"${claim.claim_text}"`;

    const explanation = document.createElement("p");
    explanation.style.cssText = `
      font-size: 11px;
      color: #64748b;
      margin: 0;
      line-height: 1.4;
    `;
    explanation.textContent = claim.explanation;

    claimEl.appendChild(verdictBadge);
    claimEl.appendChild(claimText);
    claimEl.appendChild(explanation);
    container.appendChild(claimEl);
  });

  // Find tweet text and insert after it
  const tweetText = tweetElement.querySelector('[data-testid="tweetText"]');
  if (tweetText && tweetText.parentElement) {
    tweetText.parentElement.appendChild(container);
  }
}

// Find username elements
function findUsernameElements() {
  const elements = [];
  const selectors = [
    '[data-testid="User-Name"] a[href^="/"]',
    '[data-testid="UserName"] a[href^="/"]',
  ];

  for (const selector of selectors) {
    document.querySelectorAll(selector).forEach(el => {
      if (el.textContent.includes("@")) {
        elements.push(el);
      }
    });
  }

  return elements;
}

// Find tweets
function findTweets() {
  return document.querySelectorAll('article[data-testid="tweet"]');
}

// Extract username
function extractUsername(element) {
  const href = element.getAttribute("href");
  if (!href) return null;

  const match = href.match(/^\/([a-zA-Z0-9_]+)(?:\/|$)/);
  if (!match) return null;

  const username = match[1].toLowerCase();
  const skip = ["home", "explore", "notifications", "messages", "i", "settings", "search", "compose", "hashtag", "lists"];
  if (skip.includes(username)) return null;

  return username;
}

// Extract tweet data
function extractTweetData(tweetElement) {
  try {
    const userLink = tweetElement.querySelector('a[href^="/"][role="link"]');
    const username = userLink ? extractUsername(userLink) : null;
    if (!username) return null;

    const tweetTextEl = tweetElement.querySelector('[data-testid="tweetText"]');
    const tweetText = tweetTextEl ? tweetTextEl.textContent : "";
    if (!tweetText || tweetText.length < 20) return null;

    const timeLink = tweetElement.querySelector('a[href*="/status/"] time')?.parentElement;
    const tweetUrl = timeLink ? `https://twitter.com${timeLink.getAttribute("href")}` : null;
    const tweetIdMatch = tweetUrl?.match(/\/status\/(\d+)/);
    const tweetId = tweetIdMatch ? tweetIdMatch[1] : null;

    return { username, tweet_text: tweetText, tweet_url: tweetUrl, tweet_id: tweetId };
  } catch (error) {
    return null;
  }
}

// Inject badge (only for known profiles with claims)
function injectBadge(element, profile) {
  if (element.hasAttribute(PROCESSED_ATTR)) return;
  element.setAttribute(PROCESSED_ATTR, "true");

  if (!profile || profile.total_claims === 0) return;

  const existingBadge = element.parentElement?.querySelector(`.${BADGE_CLASS}`);
  if (existingBadge) return;

  const badge = createBadge(profile);

  if (element.nextSibling) {
    element.parentElement?.insertBefore(badge, element.nextSibling);
  } else {
    element.parentElement?.appendChild(badge);
  }
}

// Inject fact-check button on tweets
function injectFactCheckButton(tweetElement) {
  if (tweetElement.hasAttribute(TWEET_PROCESSED_ATTR)) return;
  tweetElement.setAttribute(TWEET_PROCESSED_ATTR, "true");

  const tweetData = extractTweetData(tweetElement);
  if (!tweetData) return;

  if (tweetElement.querySelector(`.${FACTCHECK_BTN_CLASS}`)) return;

  tweetElement.style.position = "relative";

  const btn = createFactCheckButton(tweetData, tweetElement);
  tweetElement.appendChild(btn);
}

// Inject avatar ring for a profile
function injectAvatarRing(tweetElement, profile) {
  if (!profile || profile.total_claims === 0) return;

  const avatarContainer = tweetElement.querySelector('div[data-testid="Tweet-User-Avatar"]');
  if (!avatarContainer) return;
  if (avatarContainer.hasAttribute(AVATAR_PROCESSED_ATTR)) return;
  avatarContainer.setAttribute(AVATAR_PROCESSED_ATTR, "true");

  const avatarImg = avatarContainer.querySelector('img');
  if (!avatarImg) return;

  // Already has ring?
  if (avatarContainer.querySelector(`.${AVATAR_RING_CLASS}`)) return;

  const ring = createAvatarRing(profile, avatarImg);

  // Position the ring elements relative to the avatar container
  avatarContainer.style.position = "relative";

  // Append ring elements
  const ringOverlay = ring.querySelector('div'); // The SVG ring
  const gradeBadge = ring.querySelector('span'); // The grade badge

  if (ringOverlay) {
    ringOverlay.style.position = "absolute";
    ringOverlay.style.top = "-3px";
    ringOverlay.style.left = "-3px";
    avatarContainer.appendChild(ringOverlay);
  }

  if (gradeBadge) {
    avatarContainer.appendChild(gradeBadge);
  }
}

// Process username badges only
async function processUsernameBadges() {
  const elements = findUsernameElements();
  const usernameMap = new Map();

  for (const element of elements) {
    if (element.hasAttribute(PROCESSED_ATTR)) continue;
    const username = extractUsername(element);
    if (!username) continue;

    if (!usernameMap.has(username)) {
      usernameMap.set(username, []);
    }
    usernameMap.get(username).push(element);
  }

  if (usernameMap.size > 0 && isContextValid()) {
    try {
      const profiles = await chrome.runtime.sendMessage({
        type: "GET_PROFILES",
        usernames: Array.from(usernameMap.keys()),
      });

      for (const [username, els] of usernameMap.entries()) {
        const profile = profiles[username];
        for (const el of els) {
          el.setAttribute(PROCESSED_ATTR, "true");
          if (profile) injectBadge(el, profile);
        }
      }
    } catch (error) {
      if (isContextValid()) console.error("TrustBlade error:", error);
    }
  }
}

// Process avatar rings for tweets
async function processAvatarRings() {
  const tweets = findTweets();
  const usernameMap = new Map();

  for (const tweet of tweets) {
    if (tweet.hasAttribute(AVATAR_PROCESSED_ATTR)) continue;

    const userLink = tweet.querySelector('a[href^="/"][role="link"]');
    const username = userLink ? extractUsername(userLink) : null;
    if (!username) continue;

    if (!usernameMap.has(username)) {
      usernameMap.set(username, []);
    }
    usernameMap.get(username).push(tweet);
  }

  if (usernameMap.size > 0 && isContextValid()) {
    try {
      const profiles = await chrome.runtime.sendMessage({
        type: "GET_PROFILES",
        usernames: Array.from(usernameMap.keys()),
      });

      for (const [username, tweetEls] of usernameMap.entries()) {
        const profile = profiles[username];
        if (profile && profile.total_claims > 0) {
          for (const tweet of tweetEls) {
            injectAvatarRing(tweet, profile);
          }
        }
      }
    } catch (error) {
      if (isContextValid()) console.error("TrustBlade avatar ring error:", error);
    }
  }
}

// Debounce
let timeout = null;
function debouncedProcess() {
  if (timeout) clearTimeout(timeout);
  timeout = setTimeout(processPage, 300);
}

// Observer
function observe() {
  new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.addedNodes.length > 0) {
        debouncedProcess();
        break;
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
}

// Styles
function addStyles() {
  const style = document.createElement("style");
  style.textContent = `
    @keyframes trustblade-spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    .trustblade-spin { animation: trustblade-spin 0.6s linear infinite; }
  `;
  document.head.appendChild(style);
}

// ========== Settings ==========

let extensionSettings = {
  showBadges: true,
  showFactCheckBtn: true,
  apiUrl: "http://localhost:3000/api",
};

// Load settings
async function loadSettings() {
  try {
    const result = await chrome.storage.local.get(["settings"]);
    if (result.settings) {
      extensionSettings = { ...extensionSettings, ...result.settings };
    }
  } catch (error) {
    console.error("TrustBlade: Failed to load settings:", error);
  }
}

// ========== Message Listeners ==========

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "SETTINGS_UPDATED") {
    extensionSettings = { ...extensionSettings, ...message.settings };
    // Reprocess page with new settings
    debouncedProcess();
    sendResponse({ success: true });
  }

  if (message.type === "CONTEXT_MENU_FACTCHECK") {
    handleContextMenuFactCheck(message.text);
    sendResponse({ success: true });
  }
});

// Handle context menu fact-check
async function handleContextMenuFactCheck(selectedText) {
  if (!selectedText || selectedText.length < 10) return;

  // Find the username from the current page URL
  const match = window.location.pathname.match(/^\/([a-zA-Z0-9_]+)/);
  if (!match) return;

  const username = match[1].toLowerCase();
  const skip = ["home", "explore", "notifications", "messages", "i", "settings", "search", "compose"];
  if (skip.includes(username)) return;

  try {
    const result = await chrome.runtime.sendMessage({
      type: "FACT_CHECK_TWEET",
      data: {
        username,
        tweet_text: selectedText,
        tweet_id: null,
      },
    });

    if (result.success && result.claims && result.claims.length > 0) {
      // Show results in a floating panel
      showFloatingResults(result, selectedText);
    }
  } catch (error) {
    console.error("TrustBlade: Context menu fact-check failed:", error);
  }
}

// Show floating results panel
function showFloatingResults(result, selectedText) {
  // Remove existing floating panel
  const existing = document.querySelector(".trustblade-floating-result");
  if (existing) existing.remove();

  const panel = document.createElement("div");
  panel.className = "trustblade-floating-result";
  panel.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    width: 350px;
    max-height: 400px;
    overflow-y: auto;
    background: white;
    border-radius: 16px;
    box-shadow: 0 20px 60px rgba(0,0,0,0.3);
    z-index: 99999;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  `;

  // Build content
  let html = `
    <div style="padding: 16px; border-bottom: 1px solid #e2e8f0;">
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <div style="display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: #475569;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
          TrustBlade
        </div>
        <button id="trustblade-close-float" style="background:none;border:none;cursor:pointer;padding:4px;color:#94a3b8;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 6L6 18M6 6l12 12"/>
          </svg>
        </button>
      </div>
    </div>
  `;

  for (const claim of result.claims) {
    const color = getVerdictColor(claim.verdict);
    html += `
      <div style="padding: 12px 16px; border-bottom: 1px solid #f1f5f9;">
        <span style="display:inline-block;padding:2px 8px;font-size:10px;font-weight:700;border-radius:4px;background:${color};color:white;margin-bottom:6px;text-transform:uppercase;">${claim.verdict}</span>
        <p style="font-size:12px;color:#334155;margin:4px 0;line-height:1.4;font-style:italic;">"${claim.claim_text}"</p>
        <p style="font-size:11px;color:#64748b;margin:0;line-height:1.4;">${claim.explanation || ""}</p>
      </div>
    `;
  }

  panel.innerHTML = html;
  document.body.appendChild(panel);

  // Close button
  panel.querySelector("#trustblade-close-float")?.addEventListener("click", () => panel.remove());

  // Auto-remove after 30 seconds
  setTimeout(() => panel.remove(), 30000);
}

// Process page with settings check
async function processPage() {
  if (!isContextValid()) return;
  try {
    if (extensionSettings.showBadges) {
      await processUsernameBadges();
      await processAvatarRings();
    }
    if (extensionSettings.showFactCheckBtn) {
      findTweets().forEach(tweet => injectFactCheckButton(tweet));
    }
  } catch (error) {
    if (!isContextValid()) return;
    console.error("TrustBlade processPage error:", error);
  }
}

// Init
async function init() {
  console.log("TrustBlade loaded");
  await loadSettings();
  addStyles();
  processPage();
  observe();
  window.addEventListener("scroll", () => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(processPage, 500);
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
