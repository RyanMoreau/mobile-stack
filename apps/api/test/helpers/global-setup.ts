import { runMigrations } from "../../src/db/migrate";
import { assertTestDatabase, TEST_DATABASE_URL } from "./test-env";

export default async function setup() {
  assertTestDatabase(TEST_DATABASE_URL);
  await runMigrations(TEST_DATABASE_URL);
}
