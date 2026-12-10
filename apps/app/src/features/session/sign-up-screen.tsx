import { DisplayName, EmailAddress, Password } from "@mobile-stack/contracts";
import { useForm } from "@tanstack/react-form";
import { useSnapshot } from "valtio";
import { useClientCore } from "@/core/client-core-context";
import { Button, Field, Message, Screen, Title } from "@/ui/primitives";

const firstError = (errors: unknown[]) => {
  const e = errors[0];
  return typeof e === "string" ? e : (e as { message?: string } | undefined)?.message;
};

export function SignUpScreen({ onHaveAccount }: { onHaveAccount: () => void }) {
  const { session } = useClientCore();
  const state = useSnapshot(session.state);
  const form = useForm({
    defaultValues: { name: "", email: "", password: "" },
    onSubmit: async ({ value }) => {
      await session.signUp(value);
    },
  });

  if (state.notice === "verification_sent" || state.notice === "verification_resent") {
    return (
      <Screen>
        <Title>Check your email</Title>
        <Message tone="info">
          {state.notice === "verification_resent"
            ? "If that account needs verifying, we sent a new link."
            : "We sent a verification link. Open it on this device, then sign in."}
        </Message>
        {state.error ? <Message tone="error">{state.error.message}</Message> : null}
        <Button
          title="Resend email"
          busy={state.pending}
          onPress={() => void session.resendVerification()}
        />
        <Button title="Back to sign in" onPress={onHaveAccount} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>Create an account</Title>
      <form.Field name="name" validators={{ onBlur: DisplayName }}>
        {(field) => (
          <Field
            label="Name"
            autoCapitalize="words"
            value={field.state.value}
            onChangeText={field.handleChange}
            onBlur={field.handleBlur}
            error={firstError(field.state.meta.errors)}
          />
        )}
      </form.Field>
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
      <form.Field name="password" validators={{ onBlur: Password }}>
        {(field) => (
          <Field
            label="Password"
            secureTextEntry
            autoComplete="new-password"
            value={field.state.value}
            onChangeText={field.handleChange}
            onBlur={field.handleBlur}
            error={firstError(field.state.meta.errors)}
          />
        )}
      </form.Field>
      {state.error ? <Message tone="error">{state.error.message}</Message> : null}
      <Button
        title="Create account"
        busy={state.pending}
        onPress={() => void form.handleSubmit()}
      />
      <Button title="I already have an account" onPress={onHaveAccount} />
    </Screen>
  );
}
