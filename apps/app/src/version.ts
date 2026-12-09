import packageJson from "../package.json";

/**
 * Version of the mobile app package, read from apps/app/package.json (single source of truth).
 * Not yet wired into app.json / native version or the UI; where it is surfaced is not yet decided.
 */
export const appPackageVersion: string = packageJson.version;
