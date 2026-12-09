import { currentUserQuery } from "@mobile-stack/client-core";
import { useQuery } from "@tanstack/react-query";
import { Text } from "react-native";
import { useClientCore } from "../../core/client-core-context";
import { Button, Message, Screen, Title } from "../../ui/primitives";

/** Placeholder signed-in screen: replace with your product's home. */
export function HomeScreen() {
  const core = useClientCore();
  const me = useQuery(currentUserQuery(core.api));

  return (
    <Screen>
      <Title>Account</Title>
      {me.data ? (
        <>
          <Text>{me.data.name}</Text>
          <Text>{me.data.email}</Text>
        </>
      ) : me.error ? (
        <Message tone="error">Couldn't load your account.</Message>
      ) : (
        <Text>Loading…</Text>
      )}
      <Button title="Sign out" onPress={() => void core.session.signOut()} />
    </Screen>
  );
}
