import { router } from "expo-router";
import { SignInScreen } from "../features/session/sign-in-screen";

export default function SignInRoute() {
  return (
    <SignInScreen
      onSignedIn={() => router.replace("/")}
      onCreateAccount={() => router.push("/sign-up")}
    />
  );
}
