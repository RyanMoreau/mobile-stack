import { EmailAddress } from "@mobile-stack/contracts";
import { useForm } from "@tanstack/react-form";
import { useSnapshot } from "valtio";
import { z } from "zod";
import { useClientCore } from "../../core/client-core-context";
import { Button, Field, Message, Screen, Title } from "../../ui/primitives";

const firstError = (errors: unknown[]) => {
  const e = errors[0];
  return typeof e === "string" ? e : (e as { message?: string } | undefined)?.message;
};

/** View: renders ViewModel snapshot, forwards intents (ADR-003). Navigation is injected. */
export function SignInScreen({
  onSignedIn,
  onCreateAccount,
}: {
  onSignedIn: () => void;
  onCreateAccount: () => void;
}) {
  const { session } = useClientCore();
  const state = useSnapshot(session.state);
  const form = useForm({
    defaultValues: { email: "", password: "" },
    onSubmit: async ({ value }) => {
      if (await session.signIn(value)) onSignedIn();
    },
  });

  return (
    <Screen>
      <Title>Sign in</Title>
      <form.Field name="email" validators={{ onBlur: EmailAddress }}>
        {(field) => (
          <Field
            label="Email"
            keyboardType="email-address"
            autoComplete="email"
            value={field.state.value}
            onChangeText={field.handleChange}
            onBlur={field.handleBlur}
            error={firstError(field.state.meta.errors)}
          />
        )}
      </form.Field>
      <form.Field
        name="password"
        validators={{ onSubmit: z.string().min(1, "Enter your password") }}
      >
        {(field) => (
          <Field
            label="Password"
            secureTextEntry
            autoComplete="current-password"
            value={field.state.value}
            onChangeText={field.handleChange}
            onBlur={field.handleBlur}
            error={firstError(field.state.meta.errors)}
          />
        )}
      </form.Field>
      {state.error ? <Message tone="error">{state.error.message}</Message> : null}
      <Button title="Sign in" busy={state.pending} onPress={() => void form.handleSubmit()} />
      <Button title="Create an account" onPress={onCreateAccount} />
    </Screen>
  );
}
