import { fireEvent, render, screen } from "@testing-library/react-native";
import { SignInScreen } from "../src/features/session/sign-in-screen";
import { makeCore } from "../test-utils/test-core";

const user = {
  id: "u1",
  email: "a@example.test",
  name: "A",
  emailVerified: true,
  createdAt: "2026-01-01T00:00:00.000Z",
};

describe("SignInScreen", () => {
  it("shows a validation error for an invalid email on blur", async () => {
    const { wrapper } = makeCore();
    await render(<SignInScreen onSignedIn={jest.fn()} onCreateAccount={jest.fn()} />, { wrapper });
    const email = screen.getByLabelText("Email");
    await fireEvent.changeText(email, "not-an-email");
    await fireEvent(email, "blur");
    expect(await screen.findByRole("alert")).toBeTruthy();
  });

  it("signs in through the ViewModel and navigates on success", async () => {
    const onSignedIn = jest.fn();
    const { auth, wrapper } = makeCore(async () => Response.json({ user }));
    await render(<SignInScreen onSignedIn={onSignedIn} onCreateAccount={jest.fn()} />, { wrapper });
    await fireEvent.changeText(screen.getByLabelText("Email"), user.email);
    await fireEvent.changeText(screen.getByLabelText("Password"), "correct-horse");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByRole("button", { name: "Sign in" });
    expect(auth.signInCalls).toEqual([{ email: user.email, password: "correct-horse" }]);
    expect(onSignedIn).toHaveBeenCalled();
  });

  it("renders gateway failures from ViewModel state", async () => {
    const { auth, wrapper } = makeCore();
    auth.result = { ok: false, code: "invalid_credentials", message: "Wrong email or password" };
    await render(<SignInScreen onSignedIn={jest.fn()} onCreateAccount={jest.fn()} />, { wrapper });
    await fireEvent.changeText(screen.getByLabelText("Email"), user.email);
    await fireEvent.changeText(screen.getByLabelText("Password"), "nope");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Wrong email or password")).toBeTruthy();
  });
});
