import pino from "pino";
import { config } from "./config.js";

const isProduction = config.nodeEnv === "production";

export const logger = pino({
  level: isProduction ? "info" : "debug",
  transport: isProduction
    ? undefined
    : {
        target: "pino-pretty",
        options: { colorize: true, translateTime: "SYS:standard", ignore: "pid,hostname" },
      },
  redact: ["req.headers.authorization", "passwordHash", "req.body.password"],
  base: { service: "saathi-api" },
});

export type Logger = typeof logger;
