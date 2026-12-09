import Constants from "expo-constants";

const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

export const appConfig = {
  apiUrl,
  /** Must match app.json `expo.scheme` and the API's APP_SCHEME. */
  scheme: String(Constants.expoConfig?.scheme ?? "mobilestack"),
} as const;
