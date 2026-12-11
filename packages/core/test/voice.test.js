const test = require("node:test");
const assert = require("node:assert/strict");
const {
  formatPaymentAnnouncement,
  numberToEnglishWords,
  numberToKhmerWords,
  synthesizePaymentVoice,
  wrapPcmToWav,
} = require("../src/voice");

test("numberToEnglishWords converts payment amounts accurately", () => {
  assert.equal(numberToEnglishWords(0), "zero");
  assert.equal(numberToEnglishWords(4), "four");
  assert.equal(numberToEnglishWords(50), "fifty");
  assert.equal(numberToEnglishWords(125), "one hundred twenty-five");
  assert.equal(numberToEnglishWords(15000), "fifteen thousand");
});

test("numberToKhmerWords converts payment amounts accurately", () => {
  assert.equal(numberToKhmerWords(0), "សូន្យ");
  assert.equal(numberToKhmerWords(4), "បួន");
  assert.equal(numberToKhmerWords(50), "ហាសិប");
  assert.equal(numberToKhmerWords(4000), "បួនពាន់");
  assert.equal(numberToKhmerWords(15000), "មួយម៉ឺនប្រាំពាន់");
});

test("formatPaymentAnnouncement formats USD and KHR in Khmer and English", () => {
  assert.equal(
    formatPaymentAnnouncement({ amount: 4.5, currency: "USD", language: "km" }),
    "បានទទួលការទូទាត់ បួន ដុល្លារ ហាសិប សេន",
  );
  assert.equal(
    formatPaymentAnnouncement({ amount: 15000, currency: "KHR", language: "km" }),
    "បានទទួលការទូទាត់ មួយម៉ឺនប្រាំពាន់ រៀល",
  );
  assert.equal(
    formatPaymentAnnouncement({ amount: 4.5, currency: "USD", language: "en" }),
    "Payment received: four dollars and fifty cents.",
  );
  assert.equal(
    formatPaymentAnnouncement({ amount: 1, currency: "USD", language: "en" }),
    "Payment received: one dollar.",
  );
  assert.equal(
    formatPaymentAnnouncement({ amount: 15000, currency: "KHR", language: "en" }),
    "Payment received: fifteen thousand riels.",
  );
});

test("wrapPcmToWav adds a valid 44-byte RIFF WAVE header", () => {
  const pcm = Buffer.from([0, 1, 2, 3, 4, 5, 6, 7]);
  const wav = wrapPcmToWav(pcm, { sampleRate: 24000, channels: 1, bitDepth: 16 });
  assert.equal(wav.length, 44 + pcm.length);
  assert.equal(wav.subarray(0, 4).toString("ascii"), "RIFF");
  assert.equal(wav.subarray(8, 12).toString("ascii"), "WAVE");
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wav.readUInt32LE(40), pcm.length);
});

test("synthesizePaymentVoice calls Gemini TTS API and wraps PCM to WAV when needed", async () => {
  let capturedUrl = "";
  let capturedBody = null;
  let capturedHeaders = null;

  const mockHttp = {
    async post(url, body, config) {
      capturedUrl = url;
      capturedBody = body;
      capturedHeaders = config.headers;
      return {
        data: {
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: "audio/L16;codec=pcm;rate=24000",
                      data: Buffer.from([1, 2, 3, 4]).toString("base64"),
                    },
                  },
                ],
              },
            },
          ],
        },
      };
    },
  };

  const result = await synthesizePaymentVoice({
    amount: 4.5,
    currency: "USD",
    language: "km",
    apiKey: "test-gemini-key",
    httpClient: mockHttp,
  });

  assert.match(capturedUrl, /models\/gemini-3\.8-flash-lite-tts:generateContent$/);
  assert.equal(capturedHeaders["x-goog-api-key"], "test-gemini-key");
  assert.deepEqual(capturedBody.generationConfig.responseModalities, ["AUDIO"]);
  assert.equal(capturedBody.generationConfig.speechConfig.languageCode, "km-KH");
  assert.equal(capturedBody.contents[0].parts[0].text, "បានទទួលការទូទាត់ បួន ដុល្លារ ហាសិប សេន");
  assert.equal(result.mimeType, "audio/wav");
  assert.equal(result.audioBuffer.subarray(0, 4).toString("ascii"), "RIFF");
});

test("synthesizePaymentVoice returns direct WAV audio unchanged when Gemini returns RIFF WAV", async () => {
  const fakeWav = wrapPcmToWav(Buffer.from([10, 20, 30, 40]));
  const mockHttp = {
    async post() {
      return {
        data: {
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: "audio/wav",
                      data: fakeWav.toString("base64"),
                    },
                  },
                ],
              },
            },
          ],
        },
      };
    },
  };

  const result = await synthesizePaymentVoice({
    amount: 10,
    currency: "USD",
    language: "en",
    apiKey: "test-gemini-key",
    httpClient: mockHttp,
  });

  assert.equal(result.mimeType, "audio/wav");
  assert.deepEqual(result.audioBuffer, fakeWav);
  assert.equal(result.text, "Payment received: ten dollars.");
});
