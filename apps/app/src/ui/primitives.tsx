import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";

// Unstyled-by-design primitives. Visual design is not yet specified; keep these minimal and accessible.

export function Screen({ children }: { children: ReactNode }) {
  return <View style={styles.screen}>{children}</View>;
}

export function Title({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={styles.title}>
      {children}
    </Text>
  );
}

export function Field({
  label,
  error,
  ...input
}: TextInputProps & { label: string; error?: string | undefined }) {
  return (
    <View style={styles.field}>
      <Text>{label}</Text>
      <TextInput accessibilityLabel={label} style={styles.input} autoCapitalize="none" {...input} />
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function Button({
  title,
  onPress,
  busy = false,
}: {
  title: string;
  onPress: () => void;
  busy?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      style={styles.button}
    >
      {busy ? <ActivityIndicator /> : <Text style={styles.buttonText}>{title}</Text>}
    </Pressable>
  );
}

export function Message({ tone, children }: { tone: "error" | "info"; children: ReactNode }) {
  return (
    <Text
      accessibilityRole={tone === "error" ? "alert" : "text"}
      style={tone === "error" ? styles.error : undefined}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 24, gap: 16, justifyContent: "center" },
  title: { fontSize: 24, fontWeight: "600" },
  field: { gap: 4 },
  input: { borderWidth: 1, borderColor: "#888", borderRadius: 8, padding: 12, minHeight: 44 },
  error: { color: "#b00020" },
  button: {
    minHeight: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#333",
  },
  buttonText: { color: "#fff", fontWeight: "600" },
});
