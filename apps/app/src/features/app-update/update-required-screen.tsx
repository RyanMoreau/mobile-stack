import { Message, Screen, Title } from "../../ui/primitives";

/** Shown when the API reports this build is unsupported (ADR-015). Store links are TBD. */
export function UpdateRequiredScreen() {
  return (
    <Screen>
      <Title>Update required</Title>
      <Message tone="info">
        This version of the app is no longer supported. Please update from your app store.
      </Message>
    </Screen>
  );
}
