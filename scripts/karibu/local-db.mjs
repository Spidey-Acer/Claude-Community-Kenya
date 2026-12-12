/**
 * A throwaway Postgres for a laptop with no database access.
 *
 *   npm run db:local            start it (first run downloads nothing extra: the
 *                               binaries came with the embedded-postgres dev
 *                               dependency); Ctrl-C stops it
 *
 * Data lives in .pg/data (git-ignored). The server listens on localhost:54329
 * as user `cck`, password `cck`, database `cck`, which is what .env.local's
 * DATABASE_URL and DIRECT_URL point at. First time through:
 *
 *   npm run db:local                      (leave it running)
 *   npx prisma migrate deploy             (the 40 migrations, in another terminal)
 *   npm run db:seed                       (admin account + starter data)
 *
 * Nothing here touches the real database: the URL is localhost only.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import EmbeddedPostgres from "embedded-postgres";

const PORT = 54329;
const USER = "cck";
const PASSWORD = "cck";
const DATABASE = "cck";
const dataDir = resolve(".pg/data");
const fresh = !existsSync(dataDir);

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  port: PORT,
  user: USER,
  password: PASSWORD,
  persistent: true,
  onLog: () => {},
  onError: (error) => console.error("[local-db]", error),
});

if (fresh) {
  console.log(`[local-db] initialising a new cluster in ${dataDir}`);
  await pg.initialise();
}
await pg.start();
if (fresh) await pg.createDatabase(DATABASE);

console.log(`[local-db] ready: postgresql://${USER}:${PASSWORD}@localhost:${PORT}/${DATABASE}`);
console.log("[local-db] Ctrl-C to stop");

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
