import { Redirect } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator } from "react-native";
import { useSnapshot } from "valtio";
import { useClientCore } from "@/core/client-core-context";
import { HomeScreen } from "@/features/session/home-screen";
import { Button, Message, Screen } from "@/ui/primitives";

export default function Index() {
  const { session } = useClientCore();
  const state = useSnapshot(session.state);

  useEffect(() => {
    if (state.status === "unknown") session.restore().catch(() => undefined);
  }, [session, state.status]);

  if (state.status === "unreachable") {
    return (
      <Screen>
        <Message tone="error">Can't reach the server. Check your connection.</Message>
        <Button
          title="Try again"
          busy={state.pending}
          onPress={() => void session.restore().catch(() => undefined)}
        />
      </Screen>
    );
  }
  if (state.status === "unknown") {
    return (
      <Screen>
        <ActivityIndicator accessibilityLabel="Loading" />
      </Screen>
    );
  }
  return state.status === "signedIn" ? <HomeScreen /> : <Redirect href="/sign-in" />;
}
