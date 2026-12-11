"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";
import { useMerchantSession } from "./merchant-session";
import { OnboardingCard } from "./onboarding-card";

export function SettingsPanel() {
  const { refreshMerchants, selectedMerchant, setApiKey } = useMerchantSession();
  const [form, setForm] = useState({
    name: "",
    accountId: "",
    webhookUrl: "",
    telegramChatId: "",
  });
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [copiedField, setCopiedField] = useState("");

  useEffect(() => {
    setForm({
      name: selectedMerchant?.name || "",
      accountId: selectedMerchant?.accountId || "",
      webhookUrl: selectedMerchant?.webhookUrl || "",
      telegramChatId: selectedMerchant?.telegramChatId || "",
    });
  }, [selectedMerchant]);

  async function handleSave(event) {
    event.preventDefault();
    if (!selectedMerchant?.id) {
      setStatus("Create or select a merchant first.");
      return;
    }

    setSaving(true);
    setStatus("");

    try {
      await apiRequest(`/api/merchant/${selectedMerchant.id}`, {
        method: "PATCH",
        body: JSON.stringify(form),
      });
      await refreshMerchants(selectedMerchant.id);
      setStatus("Merchant settings saved.");
    } catch (error) {
      setStatus(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleCopy(label, value) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      window.setTimeout(() => setCopiedField(""), 1800);
    } catch {
      setStatus("Could not copy to clipboard.");
    }
  }

  const showOnboarding = !selectedMerchant || showCreateForm;

  return (
    <section className="stack-gap">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Configuration</p>
          <h2>Settings</h2>
        </div>
        {selectedMerchant ? (
          <button
            className="button"
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
          >
            {showCreateForm ? "✕ Close" : "+ New Merchant"}
          </button>
        ) : null}
      </div>

      {showOnboarding ? <OnboardingCard /> : null}

      {selectedMerchant ? (
        <section className="stack-grid-2">
          <section className="panel stack-gap">
            <div className="panel-header">
              <div>
                <h3>Merchant profile</h3>
                <p className="muted" style={{ margin: "4px 0 0" }}>
                  Bakong account and notification destinations.
                </p>
              </div>
            </div>
            <form className="form-grid" onSubmit={handleSave}>
              <label className="field">
                <span>Merchant name</span>
                <input
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  required
                />
              </label>
              <label className="field">
                <span>Bakong account ID</span>
                <input
                  value={form.accountId}
                  onChange={(event) => setForm({ ...form, accountId: event.target.value })}
                  required
                />
              </label>
              <label className="field field-wide">
                <span>Webhook URL</span>
                <input
                  value={form.webhookUrl}
                  onChange={(event) => setForm({ ...form, webhookUrl: event.target.value })}
                  placeholder="https://example.com/webhook"
                />
              </label>
              <label className="field field-wide">
                <span>Telegram chat ID</span>
                <input
                  value={form.telegramChatId}
                  onChange={(event) => setForm({ ...form, telegramChatId: event.target.value })}
                  placeholder="-1001234567890"
                />
              </label>
              <div className="field-wide">
                <button className="button button-primary" type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
            {status ? <p className="notice">{status}</p> : null}
          </section>

          <section className="panel stack-gap">
            <div className="panel-header">
              <div>
                <h3>API credentials</h3>
                <p className="muted" style={{ margin: "4px 0 0" }}>
                  Use these keys to integrate your POS or backend.
                </p>
              </div>
            </div>
            <div className="credential-list">
              {[
                { label: "Merchant ID", value: selectedMerchant.id },
                { label: "API Key", value: selectedMerchant.apiKey },
                { label: "Secret Key", value: selectedMerchant.secretKey },
              ].map((item) => (
                <div className="detail-card" key={item.label}>
                  <div className="credential-row">
                    <span className="muted">{item.label}</span>
                    <button
                      type="button"
                      className="button button-sm"
                      onClick={() => handleCopy(item.label, item.value)}
                    >
                      {copiedField === item.label ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <strong className="hash">{item.value}</strong>
                </div>
              ))}
              <button
                className="button"
                type="button"
                style={{ width: "100%" }}
                onClick={() => {
                  setApiKey(selectedMerchant.apiKey);
                  setStatus("Active session switched to this merchant's API key.");
                }}
              >
                Use this API key in dashboard
              </button>
            </div>
          </section>
        </section>
      ) : null}
    </section>
  );
}
