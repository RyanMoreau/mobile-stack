/**
 * Commit message rules. Every commit subject becomes a CHANGELOG.md line (git-cliff), so these
 * rules exist to keep that changelog pleasant to read. Run by lefthook's commit-msg hook:
 *   bun scripts/commit-msg.ts <path-to-COMMIT_EDITMSG>
 *
 *   feat(api): add version-check endpoint
 *   fix(app,client-core)!: clear cache on sign-out
 */
import { readFileSync } from "node:fs";

export const TYPES = [
  "feat",
  "fix",
  "docs",
  "refactor",
  "perf",
  "test",
  "build",
  "ci",
  "chore",
  "revert",
] as const;
/**
 * Scopes answer "which part of the system changed?"; the type says what kind of change it was.
 * Keep in sync with workspaces. Add a scope when adding a workspace or top-level area, and never
 * add one that duplicates a type (that's why there is no `docs` or `ci` scope).
 */
export const SCOPES = [
  "api",
  "app",
  "contracts",
  "client-core",
  "infra",
  "adr",
  "repo",
  "deps",
] as const;

const HEADER =
  /^(?<type>[a-z]+)\((?<scopes>[a-z-]+(?:,[a-z-]+)*)\)(?<breaking>!)?: (?<subject>\S.*)$/;
const PASSTHROUGH = /^(Merge |Revert "|fixup! |squash! |amend! )/;
const MAX_HEADER = 72;
const MIN_SUBJECT = 10;
const MAX_SCOPES = 3;

/** Subjects that say nothing to a changelog reader. */
const VAGUE =
  /^(update|updates|change|changes|fix|fixes|tweak|tweaks|cleanup|clean up|misc|minor|wip|stuff|various|more|temp|tmp|test|tests|refactor|improvements?)(\s+(stuff|things|code|files|it|this|changes|fixes|tweaks|misc|some|various|more))*$/i;
const PLACEHOLDER = /\b(wip|tmp|temp|todo|asdf|xxx|fixme)\b/i;
/** First words that aren't imperative ("add", not "added"/"adding"/"adds"). */
const NOT_IMPERATIVE =
  /^(\w+ed|\w+ing|adds|fixes|updates|removes|changes|makes|uses|moves|renames)\b/i;
/** Past/gerund forms that are legitimate imperative words. */
const IMPERATIVE_EXCEPTIONS = /^(need|seed|embed|feed|shed|bring|ring|string|ping)\b/i;

export interface ParsedHeader {
  type: string;
  scopes: string[];
  breaking: boolean;
  subject: string;
}

export function parseHeader(message: string): ParsedHeader | null {
  const header = headerOf(message);
  const m = HEADER.exec(header);
  if (!m?.groups) return null;
  return {
    type: m.groups.type ?? "",
    scopes: (m.groups.scopes ?? "").split(","),
    breaking: Boolean(m.groups.breaking),
    subject: m.groups.subject ?? "",
  };
}

function headerOf(message: string): string {
  return message.split("\n").find((line) => line.trim() !== "" && !line.startsWith("#")) ?? "";
}

/** The CHANGELOG.md line this commit will produce (mirrors cliff.toml). */
export function changelogPreview(parsed: ParsedHeader): string {
  return `- **${parsed.scopes.join(",")}:** ${parsed.breaking ? "**BREAKING** " : ""}${parsed.subject}`;
}

export function validateCommitMessage(message: string): string[] {
  const header = headerOf(message);
  if (PASSTHROUGH.test(header)) return [];
  const parsed = parseHeader(message);
  if (!parsed) return [`Header must be "type(scope): subject", got: "${header}"`];

  const { type, scopes, subject } = parsed;
  const errors: string[] = [];
  if (!(TYPES as readonly string[]).includes(type)) {
    errors.push(`Unknown type "${type}". Use: ${TYPES.join(", ")}`);
  }
  for (const scope of scopes) {
    if (!(SCOPES as readonly string[]).includes(scope)) {
      errors.push(`Unknown scope "${scope}". Use: ${SCOPES.join(", ")}`);
    }
  }
  if (new Set(scopes).size !== scopes.length) errors.push("Scopes must not repeat");
  if (scopes.length > MAX_SCOPES) {
    errors.push(
      `At most ${MAX_SCOPES} scopes; split the commit or use "repo" for cross-cutting work`,
    );
  }

  // Changelog readability.
  if (subject.endsWith(".")) errors.push("Subject must not end with a period");
  if (/^[A-Z]/.test(subject)) errors.push('Subject must start lowercase: "add …", not "Add …"');
  if (subject.length < MIN_SUBJECT || !subject.includes(" ")) {
    errors.push(`Subject is too short to be useful in the changelog; say what changed and where`);
  }
  if (VAGUE.test(subject))
    errors.push(`"${subject}" is too vague for the changelog; describe the change`);
  if (PLACEHOLDER.test(subject))
    errors.push("Subject contains a placeholder (wip/tmp/todo); squash or reword first");
  if (NOT_IMPERATIVE.test(subject) && !IMPERATIVE_EXCEPTIONS.test(subject)) {
    const word = subject.split(" ")[0];
    errors.push(`Use the imperative mood: "${word}" → e.g. "add", "fix", "remove"`);
  }
  if (header.length > MAX_HEADER)
    errors.push(`Header is ${header.length} chars; max ${MAX_HEADER}`);

  const lines = message.split("\n").filter((line) => !line.startsWith("#"));
  const headerIndex = lines.indexOf(header);
  const next = lines[headerIndex + 1];
  if (
    next !== undefined &&
    next.trim() !== "" &&
    lines.slice(headerIndex + 1).some((l) => l.trim() !== "")
  ) {
    errors.push("Leave a blank line between the header and the body");
  }
  return errors;
}

if (import.meta.main) {
  const file = process.argv[2];
  if (!file) throw new Error("usage: bun scripts/commit-msg.ts <commit-msg-file>");
  const message = readFileSync(file, "utf8");
  const errors = validateCommitMessage(message);
  if (errors.length > 0) {
    console.error(
      `✗ Commit message won't make a good changelog entry:\n  ${errors.join("\n  ")}\n\nExample: feat(api): add version-check endpoint`,
    );
    process.exit(1);
  }
  const parsed = parseHeader(message);
  if (parsed) console.warn(`changelog ▸ ${changelogPreview(parsed)}`);
}
