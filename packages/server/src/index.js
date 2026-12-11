require("dotenv").config({ path: require("node:path").join(__dirname, "../../../.env"), override: true });
require("dotenv").config({ override: true });

const cors = require("cors");
const express = require("express");
const merchantRoutes = require("./routes/merchant.route");
const qrRoutes = require("./routes/qr.route");
const voiceRoutes = require("./routes/voice.route");
const webhookRoutes = require("./routes/webhook.route");
const { initDatabase, seedDemoData } = require("./store");

function createApp() {
  const app = express();
  const demoEnabled = process.env.PAYWAY_ALLOW_DEMO !== "false";
  const corsOrigin = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean)
    : true;

  app.use(
    cors({
      origin: corsOrigin,
      exposedHeaders: ["X-Voice-Text", "X-Voice-Language", "X-Voice-Model"],
    }),
  );
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      mode: demoEnabled ? "demo" : "live",
      voiceEnabled: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/api", (_req, res) => {
    res.json({
      name: "Loy Payway API",
      version: "0.1.0",
      routes: [
        "POST /api/merchant/register",
        "GET /api/merchant",
        "POST /api/qr/generate",
        "GET /api/qr/transactions",
        "GET /api/qr/transactions/:id",
        "POST /api/webhook/preview",
        "GET /api/voice/config",
        "POST /api/voice/announce",
        "GET /api/voice/transactions/:id",
      ],
    });
  });

  app.use("/api/merchant", merchantRoutes);
  app.use("/api/qr", qrRoutes);
  app.use("/api/voice", voiceRoutes);
  app.use("/api/webhook", webhookRoutes);

  app.use((error, _req, res, _next) => {
    res.status(error.statusCode || 500).json({
      error: error.message || "Internal server error.",
    });
  });

  return app;
}

async function start() {
  await initDatabase();
  await seedDemoData();

  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || "0.0.0.0";
  createApp().listen(port, host, () => {
    console.log(`Loy Payway server running on http://${host}:${port}`);
  });
}

if (require.main === module) {
  start().catch((error) => {
    console.error("Failed to start server:", error);
    process.exit(1);
  });
}

module.exports = {
  createApp,
};
