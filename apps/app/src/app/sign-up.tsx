import { router } from "expo-router";
import { SignUpScreen } from "../features/session/sign-up-screen";

export default function SignUpRoute() {
  return <SignUpScreen onHaveAccount={() => router.replace("/sign-in")} />;
}
