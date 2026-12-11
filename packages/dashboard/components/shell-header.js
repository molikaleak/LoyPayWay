"use client";

import { useMerchantSession } from "./merchant-session";
import { useTheme } from "./theme-provider";
import { useVoiceAlerts } from "./voice-provider";

export function ShellHeader() {
  const { selectedMerchant, merchants, selectedMerchantId, setSelectedMerchantId, loading } =
    useMerchantSession();
  const { enabled, language, speaking, setEnabled, setLanguage, announcePayment } = useVoiceAlerts();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="topbar">
      <div className="topbar-identity">
        <p className="eyebrow">Active Merchant</p>
        <h2 className="topbar-title">{selectedMerchant?.name || "No merchant selected"}</h2>
      </div>
      <div className="topbar-controls">
        <button
          type="button"
          className="button button-sm"
          onClick={toggleTheme}
          title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          {theme === "dark" ? "☀️ Light" : "🌙 Dark"}
        </button>

        <div className="control-group" role="group" aria-label="Voice alerts">
          <button
            type="button"
            className={`button button-sm ${enabled ? "button-active" : ""}`}
            onClick={() => setEnabled(!enabled)}
            title={enabled ? "Mute payment voice alerts" : "Enable payment voice alerts"}
          >
            {enabled ? "🔊 On" : "🔇 Off"}
          </button>
          <select
            className="select select-sm"
            aria-label="Voice language"
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
          >
            <option value="km">KH</option>
            <option value="en">EN</option>
          </select>
          <button
            type="button"
            className="button button-sm"
            disabled={speaking}
            onClick={() => announcePayment({ amount: 4.5, currency: "USD", force: true })}
            title="Test Gemini payment voice announcement"
          >
            {speaking ? "..." : "Test"}
          </button>
        </div>

        <span className="mode-pill">
          <span className="status-dot" />
          {loading ? "Syncing" : "Live"}
        </span>

        {merchants.length > 0 ? (
          <select
            className="select select-sm merchant-select"
            aria-label="Select merchant"
            value={selectedMerchantId}
            onChange={(event) => setSelectedMerchantId(event.target.value)}
          >
            {merchants.map((merchant) => (
              <option value={merchant.id} key={merchant.id}>
                {merchant.name}
              </option>
            ))}
          </select>
        ) : null}
      </div>
    </header>
  );
}
