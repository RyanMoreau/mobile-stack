// Jest config (jest-expo preset + React Native Testing Library).
const preset = require("jest-expo/jest-preset");

// Reuse the preset's Babel transform (Expo preset + options) for .mjs files, which some
// dependencies (e.g. @better-auth/core) ship and Jest would otherwise load untransformed.
const babelTransform = preset.transform["\\.[jt]sx?$"];

module.exports = {
  preset: "jest-expo",
  transform: { ...preset.transform, "\\.mjs$": babelTransform },
  // Bun's isolated linker: Babel-injected helpers (@babel/runtime) and workspace sources
  // resolve from the app's node_modules.
  modulePaths: ["<rootDir>/node_modules"],
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  testMatch: ["**/__tests__/**/*.test.ts?(x)"],
  // Expo path alias (tsconfig "paths"); Metro and TypeScript resolve it natively.
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1" },
  transformIgnorePatterns: [
    "node_modules/(?!(.bun|(jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|expo-router|react-navigation|@react-navigation/.*|@tanstack/.*|valtio|proxy-compare|hono|zod|better-auth|@better-auth/.*|better-call|nanostores|@better-fetch/.*))",
  ],
};
