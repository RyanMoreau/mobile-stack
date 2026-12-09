import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDatabase } from "./client";

/** Apply committed Drizzle migrations. Usage: DATABASE_URL=... bun src/db/migrate.ts */
export async function runMigrations(url: string): Promise<void> {
  const handle = createDatabase(url, { max: 1 });
  try {
    await migrate(handle.db, {
      migrationsFolder: new URL("../../drizzle", import.meta.url).pathname,
    });
  } finally {
    await handle.close();
  }
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  await runMigrations(url);
  console.warn("migrations applied");
}
