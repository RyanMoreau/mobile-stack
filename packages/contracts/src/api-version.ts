/**
 * Current public API contract version. Breaking changes require a new version
 * prefix and a compatibility window (ADR-007, ADR-015).
 */
export const API_VERSION = "v1" as const;
export type ApiVersion = typeof API_VERSION;
