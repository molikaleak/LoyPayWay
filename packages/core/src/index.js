const { generateQR } = require("./qr");
const { pollUntilConfirmed, createBakongClient } = require("./poller");
const { dispatch, signPayload } = require("./dispatcher");
const { getBearerToken } = require("./token");
const {
  formatPaymentAnnouncement,
  getVoiceConfig,
  isVoiceConfigured,
  normalizeLanguage,
  numberToEnglishWords,
  numberToKhmerWords,
  synthesizePaymentVoice,
  wrapPcmToWav,
} = require("./voice");

module.exports = {
  createBakongClient,
  dispatch,
  formatPaymentAnnouncement,
  generateQR,
  getBearerToken,
  getVoiceConfig,
  isVoiceConfigured,
  normalizeLanguage,
  numberToEnglishWords,
  numberToKhmerWords,
  pollUntilConfirmed,
  signPayload,
  synthesizePaymentVoice,
  wrapPcmToWav,
};
