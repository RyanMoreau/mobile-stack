import { fireEvent, render, screen } from "@testing-library/react-native";
import { SignUpScreen } from "@/features/session/sign-up-screen";
import { makeCore } from "./helpers/test-core";

describe("SignUpScreen verification recovery (finding 3)", () => {
  it("offers a resend after sign-up and uses a non-enumerating message", async () => {
    const { auth, wrapper } = makeCore();
    await render(<SignUpScreen onHaveAccount={jest.fn()} />, { wrapper });
    await fireEvent.changeText(screen.getByLabelText("Name"), "Player");
    await fireEvent.changeText(screen.getByLabelText("Email"), "player@example.test");
    await fireEvent.changeText(screen.getByLabelText("Password"), "long-enough-password");
    await fireEvent.press(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Check your email")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Resend email" }));
    expect(
      await screen.findByText("If that account needs verifying, we sent a new link."),
    ).toBeTruthy();
    expect(auth.resendVerification).toHaveBeenCalledWith("player@example.test");
  });
});
