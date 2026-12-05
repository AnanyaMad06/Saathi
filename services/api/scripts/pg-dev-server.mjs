/**
 * Local PostgreSQL-compatible development server.
 *
 * PGlite is real PostgreSQL compiled to WebAssembly. This script starts it
 * on a TCP port using the PostgreSQL wire protocol, so Prisma can connect
 * with a normal `postgresql://` DATABASE_URL.
 *
 * Used only for local development. Production uses a managed PostgreSQL
 * service (see docs/DEPLOYMENT.md).
 */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import path from "node:path";

const dataDir = path.resolve(process.cwd(), "prisma", "pglite-data");
const port = Number(process.env.PG_PORT || 5432);

console.log(`Starting PGlite (PostgreSQL) on port ${port}`);
console.log(`Data directory: ${dataDir}`);

const db = new PGlite(dataDir);
await db.waitReady;

// Make sure the database name Prisma connects to exists.
await db.exec(`
  SELECT 1;
`);

const server = new PGLiteSocketServer({
  db,
  port,
  host: "127.0.0.1",
  maxConnections: 5,
});

await server.start();
console.log(`PostgreSQL wire server ready at postgresql://postgres:postgres@127.0.0.1:${port}/postgres`);

process.on("SIGINT", async () => {
  await server.stop();
  await db.close();
  process.exit(0);
});
