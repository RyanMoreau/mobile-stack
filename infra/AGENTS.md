# AGENTS.md — infra

ADR-014: SST is the accepted IaC tool, but the **hosting provider is undecided**.
Options under discovery: Bun/container + pg-boss worker, or Cloudflare Workers + queue adapter.

- Do not add `sst.config.ts`, provider components, or cloud credentials until an ADR accepts a hosting choice.
- Never deploy, `sst deploy`, or mutate cloud resources from an agent session.
