# ADR-002 — Expo and React Native

**Status:** Accepted | 2026-12-09

## Context
The app needs native iOS and Android screens, starting with account and session flows.

## Decision
Use Expo, React Native and Expo Router; use native FlatList and Expo Image initially, SecureStore for credentials, EAS for distribution. Enable React Compiler after compatibility checks.

## Alternatives considered
Separate Swift/Kotlin apps; Flutter; web wrappers; FlashList from day one.

## Rationale
One cross-platform UI codebase with native rendering and a mature delivery workflow.

## Consequences
Platform-specific integrations still need adapters; test device performance, accessibility and release behavior. Native SDK/version choices are implementation gates.

## Revisit criteria
Revisit list recycling only after profiling; reconsider the framework only if product/device constraints exceed it.

## Official references
- https://docs.expo.dev/router/introduction/
- https://docs.expo.dev/guides/monorepos/
- https://react.dev/learn/react-compiler
