import "dotenv/config";
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { telephonyRouter } from "./server/telephony/routes";
import { validateTwilioEnv } from "./server/telephony/provider.js";
import { authRouter } from "./server/auth";
import { complaintsRouter } from "./server/complaintsRoutes";
import { verifyFirestoreConnectivity } from "./server/firebaseAdmin";
import {
  verifyComplaintImage,
  analyzeMultiIssueWithAI,
  analyzeSafetyScanWithAI,
  VerificationServiceError
} from "./server/aiVerification";

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();

  // Support base64 image payloads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));

  // Simple Health checks (both /health and /api/health)
  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, status: "ok", timestamp: Date.now() });
  });

  // Standalone simple HTML/CSS/JS frontend for "Munic Guard Number Setup"
  app.use("/number-setup", express.static(path.join(process.cwd(), "public", "number-setup")));

  // Unified Authentication & Role Verification Router
  app.use("/api/auth", authRouter);

  // Unified Complaints Store Router (Citizen-isolated records + Admin approval management)
  app.use("/api", complaintsRouter);

  // Dedicated Telephony & Virtual Helpline Router (In-Memory Store + Twilio / Mock Provider)
  app.use("/api/telephony", telephonyRouter);

  // API 1: Strict Category-Specific Image Verification (all 4 City Repair + all 4 Public Safety categories)
  app.post("/api/analyze-report", async (req, res) => {
    try {
      const { mode = 'City Repair', category, images = [], description = "" } = req.body || {};
      const result = await verifyComplaintImage({
        mode: String(mode),
        category: typeof category === 'string' ? category : undefined,
        images: Array.isArray(images) ? images : [],
        description: typeof description === 'string' ? description : ""
      });
      return res.json(result);
    } catch (error: any) {
      if (error instanceof VerificationServiceError) {
        return res.status(error.statusCode).json({
          error: error.message,
          retryable: error.retryable
        });
      }
      console.error("Server /api/analyze-report error:", error?.message || error);
      return res.status(502).json({
        error: "Unable to verify the uploaded image right now. Please try again in a moment.",
        retryable: true
      });
    }
  });

  // API 1.5: Multi-Issue Compound Forensic Analysis (Dual Authority Routing — real AI only, no mock fallback)
  app.post("/api/analyze-multi-issue", async (req, res) => {
    try {
      const { images = [], description = "" } = req.body || {};
      const result = await analyzeMultiIssueWithAI({
        images: Array.isArray(images) ? images : [],
        description: typeof description === "string" ? description : ""
      });
      return res.json(result);
    } catch (error: any) {
      if (error instanceof VerificationServiceError) {
        return res.status(error.statusCode).json({
          error: error.message,
          retryable: error.retryable
        });
      }
      console.error("Server /api/analyze-multi-issue error:", error?.message || error);
      return res.status(502).json({
        error: "Unable to analyze dual issues right now. Please try again in a moment.",
        retryable: true
      });
    }
  });

  // API 2: 360-Degree Sentinel Safety Analysis (real AI only, no mock "SAFE" fallback)
  app.post("/api/analyze-safety", async (req, res) => {
    try {
      const { frames = [] } = req.body || {};
      if (!Array.isArray(frames) || frames.length === 0) {
        return res.status(400).json({ error: "No frames provided" });
      }
      const result = await analyzeSafetyScanWithAI(frames);
      return res.json(result);
    } catch (error: any) {
      if (error instanceof VerificationServiceError) {
        return res.status(error.statusCode).json({
          error: error.message,
          retryable: error.retryable
        });
      }
      console.error("Server /api/analyze-safety error:", error?.message || error);
      return res.status(502).json({
        error: "Unable to complete safety scan right now. Please try again in a moment.",
        retryable: true
      });
    }
  });

  // Vite development middleware or static production serving
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // In Express v5, wildcard route requires *all
    app.get("*all", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    const envCheck = validateTwilioEnv();
    console.log(`Server running on http://0.0.0.0:${PORT}`);
    console.log(`[Munic Guard Setup] MOCK_MODE=${envCheck.mockMode}, Twilio Env Valid=${envCheck.valid}`);
    void verifyFirestoreConnectivity();
  });
}

startServer();
