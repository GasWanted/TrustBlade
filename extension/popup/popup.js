// TrustBlade Popup Script

const API_BASE_URL = "http://localhost:3000/api";

// DOM Elements
const searchForm = document.getElementById("searchForm");
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const profileSection = document.getElementById("profileSection");
const loadingSection = document.getElementById("loadingSection");
const errorSection = document.getElementById("errorSection");
const errorMessage = document.getElementById("errorMessage");

// Profile elements
const avatar = document.getElementById("avatar");
const displayName = document.getElementById("displayName");
const username = document.getElementById("username");
const trustScore = document.querySelector(".score-value");
const trustGrade = document.getElementById("trustGrade");
const totalClaims = document.getElementById("totalClaims");
const trueCount = document.getElementById("trueCount");
const falseCount = document.getElementById("falseCount");
const misleadingCount = document.getElementById("misleadingCount");
const viewProfileBtn = document.getElementById("viewProfileBtn");

// Auth elements
const loginSection = document.getElementById("loginSection");
const userSection = document.getElementById("userSection");
const userAvatar = document.getElementById("userAvatar");
const googleLoginBtn = document.getElementById("googleLoginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const factCheckerStats = document.getElementById("factCheckerStats");
const userPoints = document.getElementById("userPoints");
const userRank = document.getElementById("userRank");
const userChecks = document.getElementById("userChecks");

// State
let currentProfile = null;
let currentUser = null;

// Show section
function showSection(section) {
  profileSection.classList.add("hidden");
  loadingSection.classList.add("hidden");
  errorSection.classList.add("hidden");

  if (section) {
    section.classList.remove("hidden");
  }
}

// Get grade class
function getGradeClass(grade) {
  if (grade.startsWith("A")) return "grade-a";
  if (grade.startsWith("B")) return "grade-b";
  if (grade.startsWith("C")) return "grade-c";
  if (grade === "D") return "grade-d";
  return "grade-f";
}

// Display profile
function displayProfile(profile) {
  currentProfile = profile;

  // Avatar
  if (profile.avatar_url) {
    avatar.innerHTML = `<img src="${profile.avatar_url}" alt="${profile.username}">`;
  } else {
    avatar.innerHTML = `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
        <circle cx="12" cy="7" r="4"/>
      </svg>
    `;
  }

  // Info
  displayName.textContent = profile.display_name || profile.username;
  username.textContent = `@${profile.username}`;

  // Trust score
  trustScore.textContent = Math.round(profile.trust_score);
  trustGrade.textContent = profile.trust_grade;
  trustGrade.className = `score-grade ${getGradeClass(profile.trust_grade)}`;

  // Stats
  totalClaims.textContent = profile.total_claims;
  trueCount.textContent = profile.true_count;
  falseCount.textContent = profile.false_count;
  misleadingCount.textContent = profile.misleading_count;

  // View profile link
  viewProfileBtn.href = `http://localhost:3000/profile/${profile.username}`;

  showSection(profileSection);
}

// Show error
function showError(message) {
  errorMessage.textContent = message;
  showSection(errorSection);
}

// Search for profile
async function searchProfile(usernameQuery) {
  const cleanUsername = usernameQuery.trim().replace("@", "").toLowerCase();

  if (!cleanUsername) {
    showError("Please enter a username");
    return;
  }

  showSection(loadingSection);
  searchBtn.disabled = true;

  try {
    const response = await fetch(`${API_BASE_URL}/profile/${cleanUsername}`);

    if (response.status === 404) {
      showError("Profile not found. This user hasn't been analyzed yet.");
      return;
    }

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const profile = await response.json();
    displayProfile(profile);
  } catch (error) {
    console.error("Error fetching profile:", error);
    showError("Failed to load profile. Please try again.");
  } finally {
    searchBtn.disabled = false;
  }
}

// Try to get current tab's profile
async function getCurrentTabProfile() {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (!tab?.url) return;

    const url = new URL(tab.url);
    if (!["twitter.com", "x.com"].includes(url.hostname)) return;

    // Extract username from path
    const match = url.pathname.match(/^\/([a-zA-Z0-9_]+)(?:\/|$)/);
    if (!match) return;

    const pathUsername = match[1].toLowerCase();

    // Skip non-user paths
    const skipPaths = [
      "home",
      "explore",
      "notifications",
      "messages",
      "i",
      "settings",
      "search",
      "compose",
    ];
    if (skipPaths.includes(pathUsername)) return;

    // Pre-fill search and auto-search
    searchInput.value = pathUsername;
    await searchProfile(pathUsername);
  } catch (error) {
    console.error("Error getting current tab:", error);
  }
}

// ========== Auth Functions ==========

// Check if user is logged in
async function checkAuth() {
  try {
    const result = await chrome.storage.local.get(["user", "factCheckerProfile"]);
    if (result.user) {
      currentUser = result.user;
      showLoggedInState(result.factCheckerProfile);
    } else {
      showLoggedOutState();
    }
  } catch (error) {
    console.error("Error checking auth:", error);
    showLoggedOutState();
  }
}

// Show logged in state
function showLoggedInState(profile) {
  loginSection.classList.add("hidden");
  userSection.classList.remove("hidden");
  factCheckerStats.classList.remove("hidden");

  if (currentUser?.picture) {
    userAvatar.src = currentUser.picture;
    userAvatar.style.display = "block";
  }

  if (profile) {
    userPoints.textContent = profile.points || 0;
    userRank.textContent = profile.rank || "—";
    userChecks.textContent = profile.total_submissions || 0;
  }
}

// Show logged out state
function showLoggedOutState() {
  loginSection.classList.remove("hidden");
  userSection.classList.add("hidden");
  factCheckerStats.classList.add("hidden");
  currentUser = null;
}

// Google login
async function handleGoogleLogin() {
  googleLoginBtn.disabled = true;
  googleLoginBtn.textContent = "Opening...";

  // Open the web app's fact-checkers page for login
  // The web app will handle OAuth
  chrome.tabs.create({
    url: `http://localhost:3000/feed`
  });

  // Reset button after a short delay
  setTimeout(() => {
    googleLoginBtn.disabled = false;
    googleLoginBtn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
      </svg>
      Sign in with Google
    `;
  }, 500);
}

// Logout
async function handleLogout() {
  try {
    await chrome.storage.local.remove(["user", "factCheckerProfile", "accessToken"]);
    showLoggedOutState();
  } catch (error) {
    console.error("Logout error:", error);
  }
}

// Listen for auth updates from the web app
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "AUTH_UPDATE") {
    currentUser = message.user;
    chrome.storage.local.set({
      user: message.user,
      factCheckerProfile: message.profile,
      accessToken: message.accessToken
    });
    showLoggedInState(message.profile);
  }
});

// ========== Settings Functions ==========

const settingsSection = document.getElementById("settingsSection");
const showBadgesToggle = document.getElementById("showBadges");
const showFactCheckBtnToggle = document.getElementById("showFactCheckBtn");
const apiUrlInput = document.getElementById("apiUrl");
const tabSearch = document.getElementById("tabSearch");
const tabSettings = document.getElementById("tabSettings");

// Load settings
async function loadSettings() {
  try {
    const result = await chrome.storage.local.get(["settings"]);
    const settings = result.settings || {};
    showBadgesToggle.checked = settings.showBadges !== false;
    showFactCheckBtnToggle.checked = settings.showFactCheckBtn !== false;
    if (settings.apiUrl) {
      apiUrlInput.value = settings.apiUrl;
    }
  } catch (error) {
    console.error("Error loading settings:", error);
  }
}

// Save settings
async function saveSettings() {
  try {
    const settings = {
      showBadges: showBadgesToggle.checked,
      showFactCheckBtn: showFactCheckBtnToggle.checked,
      apiUrl: apiUrlInput.value.trim() || "http://localhost:3000/api",
    };
    await chrome.storage.local.set({ settings });

    // Notify content script of settings change
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      chrome.tabs.sendMessage(tab.id, { type: "SETTINGS_UPDATED", settings }).catch(() => {});
    }
  } catch (error) {
    console.error("Error saving settings:", error);
  }
}

// Tab switching
function switchTab(tab) {
  const searchElements = [document.querySelector(".search-section"), profileSection, loadingSection, errorSection, factCheckerStats];

  if (tab === "settings") {
    tabSearch.classList.remove("active");
    tabSettings.classList.add("active");
    searchElements.forEach(el => { if (el) el.classList.add("hidden"); });
    settingsSection.classList.remove("hidden");
  } else {
    tabSettings.classList.remove("active");
    tabSearch.classList.add("active");
    settingsSection.classList.add("hidden");
    document.querySelector(".search-section").classList.remove("hidden");
    if (currentProfile) profileSection.classList.remove("hidden");
  }
}

// Settings event listeners
showBadgesToggle.addEventListener("change", saveSettings);
showFactCheckBtnToggle.addEventListener("change", saveSettings);
apiUrlInput.addEventListener("change", saveSettings);
tabSearch.addEventListener("click", () => switchTab("search"));
tabSettings.addEventListener("click", () => switchTab("settings"));

// Event listeners
searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  searchProfile(searchInput.value);
});

searchInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    searchProfile(searchInput.value);
  }
});

googleLoginBtn.addEventListener("click", handleGoogleLogin);
logoutBtn.addEventListener("click", handleLogout);

// Initialize
document.addEventListener("DOMContentLoaded", () => {
  checkAuth();
  loadSettings();
  getCurrentTabProfile();
  searchInput.focus();
});
