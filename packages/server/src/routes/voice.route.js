const express = require("express");
const {
  formatPaymentAnnouncement,
  getVoiceConfig,
  normalizeLanguage,
  synthesizePaymentVoice,
} = require("@loy-payway/core");
const { findMerchantByApiKey, getTransactionById } = require("../store");

const router = express.Router();

// Simple in-memory LRU-like cache for generated transaction voice announcements
// so replaying the same payment doesn't call Gemini repeatedly.
const MAX_CACHE_ENTRIES = 100;
const voiceCache = new Map();

function getCachedVoice(cacheKey) {
  if (!voiceCache.has(cacheKey)) {
    return null;
  }
  const entry = voiceCache.get(cacheKey);
  voiceCache.delete(cacheKey);
  voiceCache.set(cacheKey, entry);
  return entry;
}

function setCachedVoice(cacheKey, value) {
  if (voiceCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = voiceCache.keys().next().value;
    if (oldestKey) {
      voiceCache.delete(oldestKey);
    }
  }
  voiceCache.set(cacheKey, value);
}

router.get("/config", (_req, res) => {
  res.json(getVoiceConfig());
});

router.post("/announce", async (req, res, next) => {
  try {
    const { amount, currency = "USD", language, text, voiceName } = req.body || {};
    const resolvedLanguage = normalizeLanguage(language);

    if (text === undefined && (amount === undefined || amount === null || Number.isNaN(Number(amount)))) {
      return res.status(400).json({ error: "Provide either a numeric amount or custom text." });
    }

    const result = await synthesizePaymentVoice({
      amount: amount !== undefined ? Number(amount) : undefined,
      currency,
      language: resolvedLanguage,
      text,
      voiceName,
    });

    if (req.query.format === "json") {
      return res.json({
        mimeType: result.mimeType,
        audioBase64: result.audioBuffer.toString("base64"),
        text: result.text,
        language: result.language,
        model: result.model,
        voiceName: result.voiceName,
      });
    }

    res.setHeader("Content-Type", result.mimeType);
    res.setHeader("Content-Length", String(result.audioBuffer.length));
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Voice-Language", result.language);
    res.setHeader("X-Voice-Model", result.model);
    res.setHeader("X-Voice-Text", encodeURIComponent(result.text));
    return res.send(result.audioBuffer);
  } catch (error) {
    if (error.statusCode === 503) {
      const resolvedLanguage = normalizeLanguage(req.body?.language);
      const fallbackText =
        req.body?.text ||
        (req.body?.amount !== undefined
          ? formatPaymentAnnouncement({
              amount: Number(req.body.amount),
              currency: req.body.currency || "USD",
              language: resolvedLanguage,
            })
          : "");
      return res.status(503).json({
        error: error.message,
        fallbackText,
        language: resolvedLanguage,
      });
    }
    return next(error);
  }
});

router.get("/transactions/:id", async (req, res, next) => {
  try {
    const transaction = await getTransactionById(req.params.id);
    if (!transaction) {
      return res.status(404).json({ error: "Transaction not found." });
    }

    const authHeader = req.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
    const apiKey = token || req.get("x-api-key");

    if (apiKey) {
      const merchant = await findMerchantByApiKey(apiKey);
      if (merchant && transaction.merchantId !== merchant.id) {
        return res.status(403).json({ error: "Access denied. This transaction does not belong to your account." });
      }
    }

    const language = normalizeLanguage(req.query.language);
    const voiceName = req.query.voiceName ? String(req.query.voiceName) : undefined;
    const cacheKey = `${transaction.id}:${language}:${voiceName || "default"}`;

    let result = getCachedVoice(cacheKey);
    if (!result) {
      result = await synthesizePaymentVoice({
        amount: transaction.amount,
        currency: transaction.currency,
        language,
        voiceName,
      });
      setCachedVoice(cacheKey, result);
    }

    if (req.query.format === "json") {
      return res.json({
        transactionId: transaction.id,
        mimeType: result.mimeType,
        audioBase64: result.audioBuffer.toString("base64"),
        text: result.text,
        language: result.language,
        model: result.model,
        voiceName: result.voiceName,
      });
    }

    res.setHeader("Content-Type", result.mimeType);
    res.setHeader("Content-Length", String(result.audioBuffer.length));
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.setHeader("X-Voice-Language", result.language);
    res.setHeader("X-Voice-Model", result.model);
    res.setHeader("X-Voice-Text", encodeURIComponent(result.text));
    return res.send(result.audioBuffer);
  } catch (error) {
    if (error.statusCode === 503) {
      const transaction = await getTransactionById(req.params.id);
      const language = normalizeLanguage(req.query.language);
      const fallbackText = transaction
        ? formatPaymentAnnouncement({
            amount: transaction.amount,
            currency: transaction.currency,
            language,
          })
        : "";
      return res.status(503).json({
        error: error.message,
        fallbackText,
        language,
      });
    }
    return next(error);
  }
});

module.exports = router;
