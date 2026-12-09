import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { getAppCore } from "../core/app-core";
import { ClientCoreProvider } from "../core/client-core-context";
import { UpdateGate } from "../features/app-update/update-gate";

export default function RootLayout() {
  return (
    <ClientCoreProvider core={getAppCore()}>
      <UpdateGate>
        <Stack screenOptions={{ headerShown: false }} />
      </UpdateGate>
      <StatusBar style="auto" />
    </ClientCoreProvider>
  );
}
