import { createApp } from "./app.js";
import { config } from "./config.js";
import { logger } from "./logger.js";
import { startScheduler, stopScheduler, markMissedCheckins } from "./services/scheduler.js";
import { disconnectDb } from "./lib/prisma.js";

const app = createApp();

const server = app.listen(config.port, () => {
  logger.info({ port: config.port, demo: config.demoMode }, "saathi-api listening");
});

// Start the background scheduler (dev in-process loop)
startScheduler();
// Sweep missed check-ins on startup
void markMissedCheckins();

const signals: NodeJS.Signals[] = ["SIGTERM", "SIGINT"];
for (const sig of signals) {
  process.on(sig, async () => {
    logger.info({ signal: sig }, "shutting down");
    stopScheduler();
    server.close(() => {
      logger.info("http server closed");
    });
    await disconnectDb();
    process.exit(0);
  });
}

export { app, server };
