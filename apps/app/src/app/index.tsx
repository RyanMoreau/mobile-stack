import { Redirect } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator } from "react-native";
import { useSnapshot } from "valtio";
import { useClientCore } from "../core/client-core-context";
import { HomeScreen } from "../features/session/home-screen";
import { Screen } from "../ui/primitives";

export default function Index() {
  const { session } = useClientCore();
  const state = useSnapshot(session.state);

  useEffect(() => {
    if (state.status === "unknown") session.restore().catch(() => undefined);
  }, [session, state.status]);

  if (state.status === "unknown") {
    return (
      <Screen>
        <ActivityIndicator accessibilityLabel="Loading" />
      </Screen>
    );
  }
  return state.status === "signedIn" ? <HomeScreen /> : <Redirect href="/sign-in" />;
}
