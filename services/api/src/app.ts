import express from "express";
import helmet from "helmet";
import cors from "cors";
import { config } from "./config.js";
import { logger } from "./logger.js";
import { errorMiddleware, HttpError } from "./middleware/error.js";
import { rateLimiter } from "./middleware/rateLimit.js";
import apiRouter from "./routes/index.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", true);

  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(
    cors({
      origin: config.corsOrigins.length
        ? config.corsOrigins
        : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));

  app.use(rateLimiter);

  // Request logger
  app.use((req, _res, next) => {
    logger.debug({ method: req.method, url: req.url, ip: req.ip }, "request");
    next();
  });

  app.get("/", (_req, res) => {
    res.json({ service: "saathi-api", version: "1.0.0", demo: config.demoMode });
  });

  app.use("/api/v1", apiRouter);

  // 404
  app.use((_req, _res, next) => {
    next(new HttpError("Not found", 404, "NOT_FOUND"));
  });

  app.use(errorMiddleware);

  return app;
}
