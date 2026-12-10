/**
 * Minimal structured logger port. ADR-017 (Pino/OpenTelemetry/Sentry) is still *Proposed*,
 * so only a dependency-free JSON adapter exists. Swap the adapter at the composition root
 * once a vendor/library decision is accepted.
 */
export type LogFields = Record<string, unknown>;

export interface Logger {
  debug(msg: string, fields?: LogFields): void;
  info(msg: string, fields?: LogFields): void;
  warn(msg: string, fields?: LogFields): void;
  error(msg: string, fields?: LogFields): void;
  child(fields: LogFields): Logger;
}

// ---------------------------------------------------------------------------------------------
// Redaction (review finding 4). Design rule: FAIL CLOSED. Anything we cannot inspect safely is
// replaced with a placeholder rather than emitted raw, and redaction itself never throws.
// ---------------------------------------------------------------------------------------------

const REDACTED = "[redacted]";
const MAX_DEPTH = 8;
const MAX_KEYS = 50;
const MAX_ITEMS = 50;
const MAX_STRING = 2_000;

/** Keys whose values are always secret, at any depth. */
const SENSITIVE_KEY =
  /pass(word|wd|phrase)?|secret|token|auth(orization)?|cookie|session|api[-_]?key|private[-_]?key|credential|signature|otp|^code$|^url$|^link$|href|callback/i;

/** Patterns scrubbed inside any string (messages, stacks, free-text fields). */
const STRING_RULES: Array<[RegExp, string]> = [
  // URL query parameters that commonly carry credentials (verification/reset links, OAuth).
  [
    /([?&#](?:token|code|key|secret|signature|sig|password|state|access_token|refresh_token|id_token|session|callbackURL)=)[^&#\s"']+/gi,
    `$1${REDACTED}`,
  ],
  [/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, `$1 ${REDACTED}`],
  // Cookie-style pairs (Better Auth and generic session cookies).
  [/\b((?:__Secure-|__Host-)?[\w.-]*(?:session|token|auth)[\w.-]*)=[^;,\s"']+/gi, `$1=${REDACTED}`],
  // JWT-shaped values.
  [/\beyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]{5,}\b/g, REDACTED],
  // Credentials embedded in URLs (postgres://user:pass@host).
  [/(\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]+:)[^\s@/]+@/gi, `$1${REDACTED}@`],
];

export function scrubString(value: string): string {
  let out = value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…[truncated]` : value;
  for (const [pattern, replacement] of STRING_RULES) out = out.replace(pattern, replacement);
  return out;
}

function redactError(error: Error, seen: WeakSet<object>, depth: number): Record<string, unknown> {
  const out: Record<string, unknown> = {
    name: scrubString(String(error.name)),
    message: scrubString(String(error.message)),
  };
  if (typeof error.stack === "string") out.stack = scrubString(error.stack);
  if ("cause" in error && error.cause !== undefined)
    out.cause = redactValue(error.cause, seen, depth + 1);
  return out;
}

function redactValue(value: unknown, seen: WeakSet<object>, depth: number): unknown {
  try {
    switch (typeof value) {
      case "string":
        return scrubString(value);
      case "number":
      case "boolean":
      case "undefined":
        return value;
      case "bigint":
        return value.toString();
      case "symbol":
      case "function":
        return `[${typeof value}]`;
    }
    if (value === null) return null;
    if (depth > MAX_DEPTH) return "[truncated]";
    const obj = value as object;
    if (seen.has(obj)) return "[circular]";
    seen.add(obj);
    if (obj instanceof Error) return redactError(obj, seen, depth);
    if (obj instanceof Date)
      return Number.isNaN(obj.getTime()) ? "[invalid date]" : obj.toISOString();
    if (obj instanceof URL) return scrubString(obj.href);
    if (obj instanceof Map) return redactValue(Object.fromEntries(obj), seen, depth + 1);
    if (obj instanceof Set) return redactValue([...obj], seen, depth + 1);
    if (Array.isArray(obj)) {
      const items = obj.slice(0, MAX_ITEMS).map((v) => redactValue(v, seen, depth + 1));
      if (obj.length > MAX_ITEMS) items.push(`[+${obj.length - MAX_ITEMS} more]`);
      return items;
    }
    if (ArrayBuffer.isView(obj) || obj instanceof ArrayBuffer) return "[binary]";

    const out: Record<string, unknown> = {};
    const keys = Object.keys(obj);
    for (const key of keys.slice(0, MAX_KEYS)) {
      if (SENSITIVE_KEY.test(key)) {
        out[key] = REDACTED;
        continue;
      }
      let child: unknown;
      try {
        child = (obj as Record<string, unknown>)[key];
      } catch {
        out[key] = "[unreadable]";
        continue;
      }
      out[key] = redactValue(child, seen, depth + 1);
    }
    if (keys.length > MAX_KEYS) out["…"] = `[+${keys.length - MAX_KEYS} keys]`;
    return out;
  } catch {
    return "[unserializable]";
  }
}

/** Redact a value for logging. Never throws; never returns unredacted nested data. */
export function redact(value: unknown): unknown {
  return redactValue(value, new WeakSet(), 0);
}

type Level = "debug" | "info" | "warn" | "error";
const ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

/** Serialize one log record. Exported for tests. Never throws. */
export function formatLine(level: Level, msg: string, fields: LogFields): string {
  const time = new Date().toISOString();
  try {
    const redacted = redact(fields);
    const safeFields =
      redacted && typeof redacted === "object" && !Array.isArray(redacted) ? redacted : {};
    return JSON.stringify({ ...safeFields, time, level, msg: scrubString(msg) });
  } catch {
    return JSON.stringify({
      time,
      level,
      msg: scrubString(String(msg)),
      logError: "unserializable fields",
    });
  }
}

export function createJsonLogger(
  options: { level?: Level; base?: LogFields; write?: (line: string) => void } = {},
): Logger {
  const min = ORDER[options.level ?? "info"];
  // biome-ignore lint/suspicious/noConsole: this is the console adapter
  const write = options.write ?? ((line: string) => console.log(line));
  const base = options.base ?? {};
  const log = (level: Level, msg: string, fields?: LogFields) => {
    if (ORDER[level] < min) return;
    try {
      write(formatLine(level, msg, { ...base, ...fields }));
    } catch {
      // Logging must never take down a request.
    }
  };
  return {
    debug: (m, f) => log("debug", m, f),
    info: (m, f) => log("info", m, f),
    warn: (m, f) => log("warn", m, f),
    error: (m, f) => log("error", m, f),
    child: (fields) => createJsonLogger({ ...options, base: { ...base, ...fields } }),
  };
}

export const silentLogger: Logger = {
  debug() {},
  info() {},
  warn() {},
  error() {},
  child: () => silentLogger,
};
