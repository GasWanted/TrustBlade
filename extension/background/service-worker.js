// TrustBlade Background Service Worker

const API_BASE_URL = "http://localhost:3000/api";
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

// Cache for profile data
const profileCache = new Map();

// Get profile from cache or API
async function getProfile(username) {
  const cacheKey = username.toLowerCase();
  const cached = profileCache.get(cacheKey);

  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.data;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/profile/${cacheKey}`);

    if (response.status === 404) {
      profileCache.set(cacheKey, {
        data: null,
        timestamp: Date.now(),
      });
      return null;
    }

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const data = await response.json();

    profileCache.set(cacheKey, {
      data,
      timestamp: Date.now(),
    });

    return data;
  } catch (error) {
    console.error("Error fetching profile:", error);
    return null;
  }
}

// Batch get profiles
async function getProfiles(usernames) {
  const results = {};

  const batchSize = 10;
  for (let i = 0; i < usernames.length; i += batchSize) {
    const batch = usernames.slice(i, i + batchSize);
    const promises = batch.map(async (username) => {
      const profile = await getProfile(username);
      results[username] = profile;
    });
    await Promise.all(promises);
  }

  return results;
}

// Fact-check a tweet
async function factCheckTweet(tweetData) {
  try {
    const response = await fetch(`${API_BASE_URL}/fact-check`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tweet_text: tweetData.tweet_text,
        tweet_id: tweetData.tweet_id,
        username: tweetData.username,
        skip_eligibility: true, // Skip for now, can enable later
      }),
    });

    const data = await response.json();

    if (data.success) {
      // Clear cache for this username to get fresh data
      profileCache.delete(tweetData.username.toLowerCase());

      return {
        success: true,
        claims: data.claims || [],
        profile: data.profile,
        points: 5 + (data.claims?.length || 0) * 10, // Estimate points
      };
    } else {
      return {
        success: false,
        error: data.message || data.error || "Failed to fact-check",
      };
    }
  } catch (error) {
    console.error("Error fact-checking tweet:", error);
    return {
      success: false,
      error: "Network error",
    };
  }
}

// Handle messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "GET_PROFILE") {
    getProfile(message.username).then(sendResponse);
    return true;
  }

  if (message.type === "GET_PROFILES") {
    getProfiles(message.usernames).then(sendResponse);
    return true;
  }

  if (message.type === "FACT_CHECK_TWEET") {
    factCheckTweet(message.data).then(sendResponse);
    return true;
  }

  if (message.type === "CLEAR_CACHE") {
    profileCache.clear();
    sendResponse({ success: true });
    return true;
  }
});

// Clear cache periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of profileCache.entries()) {
    if (now - value.timestamp > CACHE_DURATION) {
      profileCache.delete(key);
    }
  }
}, 60 * 1000);

// ========== Context Menu ==========

// Create context menu on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "trustblade-factcheck",
    title: "Fact-check with TrustBlade",
    contexts: ["selection"],
    documentUrlPatterns: ["https://twitter.com/*", "https://x.com/*"],
  });
});

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "trustblade-factcheck" && info.selectionText && tab?.id) {
    // Send selected text to the content script for fact-checking
    chrome.tabs.sendMessage(tab.id, {
      type: "CONTEXT_MENU_FACTCHECK",
      text: info.selectionText,
    }).catch((error) => {
      console.error("Failed to send context menu message:", error);
    });
  }
});

console.log("TrustBlade service worker initialized");
