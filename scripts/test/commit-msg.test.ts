import { describe, expect, it } from "vitest";
import { changelogPreview, parseHeader, validateCommitMessage } from "../commit-msg";

describe("commit-msg convention", () => {
  it.each([
    "feat(api): add version-check endpoint",
    "fix(app,client-core)!: clear cache on sign-out",
    "docs(adr): add ADR-020 hosting",
    "Merge branch 'main' into feature",
    "fixup! feat(api): add thing",
  ])("accepts %s", (msg) => {
    expect(validateCommitMessage(msg)).toEqual([]);
  });

  it.each([
    ["no type/scope", "Add stuff"],
    ["missing scope", "feat: add thing"],
    ["unknown scope", "feat(server): add thing"],
    ["unknown type", "feature(api): add thing"],
    ["capitalized subject", "feat(api): Add thing"],
    ["trailing period", "feat(api): add thing."],
    ["too long", `feat(api): ${"x".repeat(80)}`],
  ])("rejects %s", (_reason, msg) => {
    expect(validateCommitMessage(msg).length).toBeGreaterThan(0);
  });

  it("ignores comment lines git adds to the message file", () => {
    expect(
      validateCommitMessage(
        "# Please enter the commit message\nfeat(api): add version-check endpoint\n",
      ),
    ).toEqual([]);
  });
});

describe("changelog readability rules", () => {
  it.each([
    ["vague subject", "fix(api): update stuff"],
    ["single vague word", "chore(repo): cleanup"],
    ["placeholder", "feat(app): wip sign-in screen"],
    ["past tense", "fix(api): fixed login redirect"],
    ["gerund", "feat(app): adding resend button"],
    ["third person", "fix(api): fixes retention window"],
    ["too short", "fix(api): typo"],
    ["too many scopes", "fix(api,app,client-core,contracts): align errors"],
    ["repeated scope", "fix(api,api): align error codes"],
    ["missing blank line", "feat(api): add version check\nbody right away"],
  ])("rejects %s", (_reason, msg) => {
    expect(validateCommitMessage(msg).length).toBeGreaterThan(0);
  });

  it.each([
    "feat(api): add version-check endpoint",
    "fix(api): seed test data deterministically",
    "build(deps): bump biome to 2.6.11",
    "feat(api): add version check\n\nWith a body after a blank line.",
  ])("accepts %s", (msg) => {
    expect(validateCommitMessage(msg)).toEqual([]);
  });

  it("previews the changelog line", () => {
    const parsed = parseHeader("fix(app,client-core)!: clear cache on sign-out");
    expect(parsed && changelogPreview(parsed)).toBe(
      "- **app,client-core:** **BREAKING** clear cache on sign-out",
    );
  });
});

describe("scopes describe where, types describe what", () => {
  it.each(["docs(docs): update readme", "ci(ci): cache bun install"])(
    "rejects scope duplicating a type: %s",
    (msg) => {
      expect(validateCommitMessage(msg).length).toBeGreaterThan(0);
    },
  );

  it.each([
    "docs(adr): add hosting decision",
    "ci(repo): cache bun install",
    "build(deps): bump expo to sdk 59",
  ])("accepts %s", (msg) => {
    expect(validateCommitMessage(msg)).toEqual([]);
  });
});
