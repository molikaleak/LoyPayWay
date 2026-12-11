const axios = require("axios");

const DEFAULT_GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_GEMINI_TTS_MODEL = "gemini-3.8-flash-lite-tts";
const DEFAULT_GEMINI_TTS_VOICE = "Kore";
const DEFAULT_GEMINI_TTS_LANGUAGE = "km";

const EN_ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
  "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
];
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const EN_SCALES = ["", "thousand", "million", "billion"];

const KM_DIGITS = ["សូន្យ", "មួយ", "ពីរ", "បី", "បួន", "ប្រាំ", "ប្រាំមួយ", "ប្រាំពីរ", "ប្រាំបី", "ប្រាំបួន"];
const KM_TENS = ["", "ដប់", "ម្ភៃ", "សាមសិប", "សែសិប", "ហាសិប", "ហុកសិប", "ចិតសិប", "ប៉ែតសិប", "កៅសិប"];

function normalizeLanguage(language) {
  const value = String(language || process.env.GEMINI_TTS_LANGUAGE || DEFAULT_GEMINI_TTS_LANGUAGE)
    .trim()
    .toLowerCase();
  if (value.startsWith("en")) {
    return "en";
  }
  return "km";
}

function numberToEnglishWords(num) {
  const n = Math.floor(Math.abs(Number(num) || 0));
  if (n === 0) {
    return EN_ONES[0];
  }

  function chunkToWords(chunk) {
    const parts = [];
    const hundreds = Math.floor(chunk / 100);
    const remainder = chunk % 100;

    if (hundreds > 0) {
      parts.push(`${EN_ONES[hundreds]} hundred`);
    }
    if (remainder >= 20) {
      const ten = Math.floor(remainder / 10);
      const one = remainder % 10;
      parts.push(one > 0 ? `${EN_TENS[ten]}-${EN_ONES[one]}` : EN_TENS[ten]);
    } else if (remainder > 0) {
      parts.push(EN_ONES[remainder]);
    }

    return parts.join(" ");
  }

  const parts = [];
  let remaining = n;
  let scaleIndex = 0;

  while (remaining > 0 && scaleIndex < EN_SCALES.length) {
    const chunk = remaining % 1000;
    if (chunk > 0) {
      const words = chunkToWords(chunk);
      parts.unshift(EN_SCALES[scaleIndex] ? `${words} ${EN_SCALES[scaleIndex]}` : words);
    }
    remaining = Math.floor(remaining / 1000);
    scaleIndex += 1;
  }

  return parts.join(" ");
}

function numberToKhmerWords(num) {
  const n = Math.floor(Math.abs(Number(num) || 0));
  if (n === 0) {
    return KM_DIGITS[0];
  }

  function convertBelowTenThousand(val) {
    if (val === 0) return "";
    let out = "";

    const thousands = Math.floor(val / 1000);
    if (thousands > 0) {
      out += `${KM_DIGITS[thousands]}ពាន់`;
      val %= 1000;
    }

    const hundreds = Math.floor(val / 100);
    if (hundreds > 0) {
      out += `${KM_DIGITS[hundreds]}រយ`;
      val %= 100;
    }

    if (val >= 10) {
      const tens = Math.floor(val / 10);
      const ones = val % 10;
      out += KM_TENS[tens];
      if (ones > 0) {
        out += KM_DIGITS[ones];
      }
    } else if (val > 0) {
      out += KM_DIGITS[val];
    }

    return out;
  }

  let remaining = n;
  let result = "";

  const millions = Math.floor(remaining / 1_000_000);
  if (millions > 0) {
    result += `${numberToKhmerWords(millions)}លាន`;
    remaining %= 1_000_000;
  }

  const hundredThousands = Math.floor(remaining / 100_000);
  if (hundredThousands > 0) {
    result += `${KM_DIGITS[hundredThousands]}សែន`;
    remaining %= 100_000;
  }

  const tenThousands = Math.floor(remaining / 10_000);
  if (tenThousands > 0) {
    result += `${KM_DIGITS[tenThousands]}ម៉ឺន`;
    remaining %= 10_000;
  }

  if (remaining > 0) {
    result += convertBelowTenThousand(remaining);
  }

  return result;
}

function formatPaymentAnnouncement({ amount, currency = "USD", language = "km" }) {
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount < 0) {
    throw new Error("A valid non-negative payment amount is required.");
  }

  const lang = normalizeLanguage(language);
  const curr = String(currency || "USD").trim().toUpperCase();
  const whole = Math.floor(numericAmount);
  const cents = Math.round((numericAmount - whole) * 100);

  if (lang === "km") {
    if (curr === "KHR") {
      const riels = Math.round(numericAmount);
      return `បានទទួលការទូទាត់ ${numberToKhmerWords(riels)} រៀល`;
    }
    if (curr === "USD") {
      if (cents > 0 && whole > 0) {
        return `បានទទួលការទូទាត់ ${numberToKhmerWords(whole)} ដុល្លារ ${numberToKhmerWords(cents)} សេន`;
      }
      if (cents > 0 && whole === 0) {
        return `បានទទួលការទូទាត់ ${numberToKhmerWords(cents)} សេន`;
      }
      return `បានទទួលការទូទាត់ ${numberToKhmerWords(whole)} ដុល្លារ`;
    }
    return `បានទទួលការទូទាត់ ${numberToKhmerWords(whole)} ${curr}`;
  }

  // English
  if (curr === "KHR") {
    const riels = Math.round(numericAmount);
    const unit = riels === 1 ? "riel" : "riels";
    return `Payment received: ${numberToEnglishWords(riels)} ${unit}.`;
  }
  if (curr === "USD") {
    const dollarUnit = whole === 1 ? "dollar" : "dollars";
    const centUnit = cents === 1 ? "cent" : "cents";
    if (cents > 0 && whole > 0) {
      return `Payment received: ${numberToEnglishWords(whole)} ${dollarUnit} and ${numberToEnglishWords(cents)} ${centUnit}.`;
    }
    if (cents > 0 && whole === 0) {
      return `Payment received: ${numberToEnglishWords(cents)} ${centUnit}.`;
    }
    return `Payment received: ${numberToEnglishWords(whole)} ${dollarUnit}.`;
  }

  return `Payment received: ${numberToEnglishWords(whole)} ${curr}.`;
}

function wrapPcmToWav(pcmBuffer, { sampleRate = 24000, channels = 1, bitDepth = 16 } = {}) {
  const byteRate = (sampleRate * channels * bitDepth) / 8;
  const blockAlign = (channels * bitDepth) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // Subchunk1Size (PCM)
  header.writeUInt16LE(1, 20); // AudioFormat (1 = PCM)
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function parseSampleRateFromMime(mimeType) {
  const match = String(mimeType || "").match(/rate=(\d+)/i);
  return match ? Number(match[1]) : 24000;
}

function isVoiceConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

function getVoiceConfig() {
  return {
    enabled: isVoiceConfigured(),
    model: process.env.GEMINI_TTS_MODEL || DEFAULT_GEMINI_TTS_MODEL,
    defaultVoice: process.env.GEMINI_TTS_VOICE || DEFAULT_GEMINI_TTS_VOICE,
    defaultLanguage: normalizeLanguage(process.env.GEMINI_TTS_LANGUAGE),
    supportedLanguages: ["km", "en"],
  };
}

async function synthesizePaymentVoice({
  amount,
  currency = "USD",
  language,
  text,
  voiceName,
  model,
  apiKey,
  httpClient = axios,
} = {}) {
  const resolvedApiKey = (apiKey || process.env.GEMINI_API_KEY || "").trim();
  if (!resolvedApiKey) {
    const error = new Error("GEMINI_API_KEY is not configured on the server.");
    error.statusCode = 503;
    throw error;
  }

  const resolvedLanguage = normalizeLanguage(language);
  const resolvedModel = (model || process.env.GEMINI_TTS_MODEL || DEFAULT_GEMINI_TTS_MODEL).trim();
  const resolvedVoice = (voiceName || process.env.GEMINI_TTS_VOICE || DEFAULT_GEMINI_TTS_VOICE).trim();
  const spokenText =
    typeof text === "string" && text.trim().length > 0
      ? text.trim()
      : formatPaymentAnnouncement({ amount, currency, language: resolvedLanguage });

  const endpoint = `${(process.env.GEMINI_API_BASE || DEFAULT_GEMINI_API_BASE).replace(/\/$/, "")}/models/${encodeURIComponent(resolvedModel)}:generateContent`;

  const requestBody = {
    contents: [
      {
        role: "user",
        parts: [{ text: spokenText }],
      },
    ],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        languageCode: resolvedLanguage === "km" ? "km-KH" : "en-US",
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: resolvedVoice,
          },
        },
      },
    },
  };

  const response = await httpClient.post(endpoint, requestBody, {
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": resolvedApiKey,
    },
    timeout: Number(process.env.GEMINI_TTS_TIMEOUT_MS || 20000),
  });

  const parts = response?.data?.candidates?.[0]?.content?.parts || [];
  const audioPart = parts.find((part) => part?.inlineData?.data);

  if (!audioPart) {
    throw new Error("Gemini TTS response did not include audio data.");
  }

  const rawBuffer = Buffer.from(audioPart.inlineData.data, "base64");
  const rawMimeType = String(audioPart.inlineData.mimeType || "audio/wav");

  let audioBuffer = rawBuffer;
  let mimeType = rawMimeType;

  const isWavHeader = rawBuffer.length >= 4 && rawBuffer.subarray(0, 4).toString("ascii") === "RIFF";
  if (!isWavHeader && (rawMimeType.toLowerCase().includes("l16") || rawMimeType.toLowerCase().includes("pcm"))) {
    audioBuffer = wrapPcmToWav(rawBuffer, {
      sampleRate: parseSampleRateFromMime(rawMimeType),
      channels: 1,
      bitDepth: 16,
    });
    mimeType = "audio/wav";
  } else if (isWavHeader) {
    mimeType = "audio/wav";
  }

  return {
    audioBuffer,
    mimeType,
    text: spokenText,
    language: resolvedLanguage,
    model: resolvedModel,
    voiceName: resolvedVoice,
  };
}

module.exports = {
  DEFAULT_GEMINI_TTS_LANGUAGE,
  DEFAULT_GEMINI_TTS_MODEL,
  DEFAULT_GEMINI_TTS_VOICE,
  formatPaymentAnnouncement,
  getVoiceConfig,
  isVoiceConfigured,
  normalizeLanguage,
  numberToEnglishWords,
  numberToKhmerWords,
  synthesizePaymentVoice,
  wrapPcmToWav,
};
