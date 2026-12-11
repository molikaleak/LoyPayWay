"use client";

import { useMerchantSession } from "./merchant-session";
import { useVoiceAlerts } from "./voice-provider";

export function ShellHeader() {
  const { selectedMerchant, merchants, selectedMerchantId, setSelectedMerchantId, loading } =
    useMerchantSession();
  const { enabled, language, speaking, setEnabled, setLanguage, announcePayment } = useVoiceAlerts();

  return (
    <header className="topbar">
      <div>
        <p className="eyebrow">Loy Payway Gateway</p>
        <h2 className="topbar-title">{selectedMerchant?.name || "Choose a merchant"}</h2>
      </div>
      <div className="topbar-controls">
        <button
          type="button"
          className="button"
          onClick={() => setEnabled(!enabled)}
          title={enabled ? "Mute payment voice alerts" : "Enable payment voice alerts"}
        >
          {enabled ? "🔊 Voice On" : "🔇 Voice Off"}
        </button>
        <select
          className="select"
          aria-label="Voice language"
          value={language}
          onChange={(event) => setLanguage(event.target.value)}
        >
          <option value="km">KH (ខ្មែរ)</option>
          <option value="en">EN (English)</option>
        </select>
        <button
          type="button"
          className="button"
          disabled={speaking}
          onClick={() => announcePayment({ amount: 4.5, currency: "USD", force: true })}
          title="Test Gemini payment voice announcement"
        >
          {speaking ? "Speaking..." : "Test Voice"}
        </button>
        <span className="mode-pill">{loading ? "Loading..." : "System Active"}</span>
        <select
          className="select"
          value={selectedMerchantId}
          onChange={(event) => setSelectedMerchantId(event.target.value)}
        >
          {merchants.length === 0 ? <option value="">No merchants yet</option> : null}
          {merchants.map((merchant) => (
            <option value={merchant.id} key={merchant.id}>
              {merchant.name}
            </option>
          ))}
        </select>
      </div>
    </header>
  );
}

