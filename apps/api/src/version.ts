import packageJson from "../package.json";

/**
 * Version of the API deployable, read from apps/api/package.json (single source of truth).
 * Where it is surfaced (logs, headers, health, release tooling) is not yet decided.
 */
export const apiPackageVersion: string = packageJson.version;
