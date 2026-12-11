import { getApiBase, getSessionStorageKey } from "./api";

const VOICE_SETTINGS_KEY = "loy-payway-voice-settings";

export function loadVoiceSettings() {
  if (typeof window === "undefined") {
    return { enabled: true, language: "km" };
  }
  try {
    const raw = window.localStorage.getItem(VOICE_SETTINGS_KEY);
    if (!raw) {
      return { enabled: true, language: "km" };
    }
    const parsed = JSON.parse(raw);
    return {
      enabled: parsed.enabled !== false,
      language: parsed.language === "en" ? "en" : "km",
    };
  } catch {
    return { enabled: true, language: "km" };
  }
}

export function saveVoiceSettings(settings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VOICE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

function getSavedApiKey() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getSessionStorageKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed.apiKey || null;
  } catch {
    return null;
  }
}

function speakWithBrowserFallback(text, language) {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = language === "km" ? "km-KH" : "en-US";
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

async function playAudioBlob(blob) {
  const objectUrl = URL.createObjectURL(blob);
  const audio = new Audio(objectUrl);

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
    };

    audio.onended = () => {
      cleanup();
      resolve();
    };
    audio.onerror = (event) => {
      cleanup();
      reject(event);
    };

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch((err) => {
        cleanup();
        reject(err);
      });
    }
  });
}

export async function playPaymentVoice({ transactionId, amount, currency = "USD", language = "km" }) {
  const apiBase = getApiBase();
  const apiKey = getSavedApiKey();
  const headers = {};
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  let response;
  if (transactionId) {
    const params = new URLSearchParams({ language });
    response = await fetch(`${apiBase}/api/voice/transactions/${encodeURIComponent(transactionId)}?${params}`, {
      method: "GET",
      headers,
      cache: "no-store",
    });
  } else {
    headers["Content-Type"] = "application/json";
    response = await fetch(`${apiBase}/api/voice/announce`, {
      method: "POST",
      headers,
      body: JSON.stringify({ amount, currency, language }),
      cache: "no-store",
    });
  }

  if (response.ok) {
    const blob = await response.blob();
    const textHeader = response.headers.get("X-Voice-Text");
    const spokenText = textHeader ? decodeURIComponent(textHeader) : "";
    await playAudioBlob(blob);
    return { engine: "gemini", text: spokenText, language };
  }

  // Graceful fallback to browser TTS when GEMINI_API_KEY is not configured yet
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const payload = await response.json();
    if (payload?.fallbackText && speakWithBrowserFallback(payload.fallbackText, payload.language || language)) {
      return { engine: "browser-fallback", text: payload.fallbackText, language: payload.language || language };
    }
    throw new Error(payload?.error || "Voice announcement failed.");
  }

  throw new Error("Voice announcement failed.");
}
