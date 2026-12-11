"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { loadVoiceSettings, playPaymentVoice, saveVoiceSettings } from "../lib/voice";

const VoiceContext = createContext({
  enabled: true,
  language: "km",
  speaking: false,
  lastAnnouncement: "",
  voiceError: "",
  setEnabled: () => {},
  setLanguage: () => {},
  announcePayment: async () => {},
});

export function VoiceProvider({ children }) {
  const [settings, setSettings] = useState({ enabled: true, language: "km" });
  const [speaking, setSpeaking] = useState(false);
  const [lastAnnouncement, setLastAnnouncement] = useState("");
  const [voiceError, setVoiceError] = useState("");

  useEffect(() => {
    setSettings(loadVoiceSettings());
  }, []);

  const setEnabled = useCallback((nextEnabled) => {
    setSettings((prev) => {
      const updated = { ...prev, enabled: Boolean(nextEnabled) };
      saveVoiceSettings(updated);
      return updated;
    });
  }, []);

  const setLanguage = useCallback((nextLanguage) => {
    const normalized = nextLanguage === "en" ? "en" : "km";
    setSettings((prev) => {
      const updated = { ...prev, language: normalized };
      saveVoiceSettings(updated);
      return updated;
    });
  }, []);

  const announcePayment = useCallback(
    async ({ transactionId, amount, currency = "USD", force = false }) => {
      if (!force && !settings.enabled) {
        return null;
      }

      setSpeaking(true);
      setVoiceError("");
      try {
        const result = await playPaymentVoice({
          transactionId,
          amount,
          currency,
          language: settings.language,
        });
        if (result?.text) {
          setLastAnnouncement(result.text);
        }
        return result;
      } catch (error) {
        setVoiceError(error?.message || "Unable to play voice announcement.");
        return null;
      } finally {
        setSpeaking(false);
      }
    },
    [settings.enabled, settings.language],
  );

  return (
    <VoiceContext.Provider
      value={{
        enabled: settings.enabled,
        language: settings.language,
        speaking,
        lastAnnouncement,
        voiceError,
        setEnabled,
        setLanguage,
        announcePayment,
      }}
    >
      {children}
    </VoiceContext.Provider>
  );
}

export function useVoiceAlerts() {
  return useContext(VoiceContext);
}
