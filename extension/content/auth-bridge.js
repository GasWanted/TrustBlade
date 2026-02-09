// TrustBlade Auth Bridge - Connects web app auth to extension

// Listen for auth messages from the web page
window.addEventListener("message", async (event) => {
  // Only accept messages from our web app
  if (event.origin !== "http://localhost:3000") return;

  if (event.data?.type === "TRUSTBLADE_AUTH") {
    console.log("TrustBlade: Received auth data from web app");

    const { user, profile } = event.data;

    // Store in extension storage
    await chrome.storage.local.set({
      user: user,
      factCheckerProfile: profile,
    });

    console.log("TrustBlade: Auth data saved to extension storage");

    // Show success message on the page
    showAuthSuccess();
  }
});

// Show success feedback
function showAuthSuccess() {
  const banner = document.createElement("div");
  banner.style.cssText = `
    position: fixed;
    top: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%);
    color: white;
    padding: 16px 24px;
    border-radius: 12px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 14px;
    font-weight: 600;
    box-shadow: 0 10px 40px rgba(0,0,0,0.2);
    z-index: 999999;
    display: flex;
    align-items: center;
    gap: 10px;
    animation: slideDown 0.3s ease-out;
  `;

  banner.innerHTML = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
    Extension connected! You can close this tab.
  `;

  // Add animation
  const style = document.createElement("style");
  style.textContent = `
    @keyframes slideDown {
      from { opacity: 0; transform: translateX(-50%) translateY(-20px); }
      to { opacity: 1; transform: translateX(-50%) translateY(0); }
    }
  `;
  document.head.appendChild(style);
  document.body.appendChild(banner);

  // Remove after 5 seconds
  setTimeout(() => {
    banner.style.animation = "slideDown 0.3s ease-out reverse";
    setTimeout(() => banner.remove(), 300);
  }, 5000);
}

// Check if this page was opened from extension
const params = new URLSearchParams(window.location.search);
if (params.get("extension") === "true") {
  console.log("TrustBlade: Page opened from extension, waiting for auth...");
}
