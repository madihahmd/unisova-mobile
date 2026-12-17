import React, { forwardRef, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  StyleProp,
  View,
  ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, radius } from "@/constants/theme";

// ---- Layout ---------------------------------------------------------------

/** Scrollable screen that keeps inputs above the keyboard. */
export function FormScreen({
  children,
  centered = false,
}: {
  children: React.ReactNode;
  centered?: boolean;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, centered && styles.scrollCentered]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function BrandHeader({ tagline }: { tagline?: string }) {
  return (
    <View style={styles.brandHeader}>
      <Text style={styles.logo}>
        <Text style={{ color: colors.brand }}>Uni</Text>
        <Text style={{ color: colors.primary }}>Sova</Text>
      </Text>
      {tagline ? <Text style={styles.tagline}>{tagline}</Text> : null}
    </View>
  );
}

export function Title({ children }: { children: React.ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Subtitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.subtitle}>{children}</Text>;
}

// ---- Inputs ---------------------------------------------------------------

type FieldProps = TextInputProps & { label?: string; containerStyle?: StyleProp<ViewStyle> };

export const Field = forwardRef<TextInput, FieldProps>(function Field(
  { label, style, containerStyle, ...props },
  ref
) {
  return (
    <View style={[styles.fieldWrap, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        ref={ref}
        placeholderTextColor={colors.placeholder}
        style={[styles.input, style]}
        {...props}
      />
    </View>
  );
});

export const PasswordField = forwardRef<TextInput, FieldProps>(function PasswordField(
  { label, containerStyle, ...props },
  ref
) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={[styles.fieldWrap, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.passwordRow}>
        <TextInput
          ref={ref}
          placeholderTextColor={colors.placeholder}
          style={styles.passwordInput}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          {...props}
        />
        <Pressable
          onPress={() => setVisible((v) => !v)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={visible ? "Hide password" : "Show password"}
        >
          <Text style={styles.showToggle}>{visible ? "Hide" : "Show"}</Text>
        </Pressable>
      </View>
    </View>
  );
});

/** Six boxes backed by one hidden input, so paste and SMS/email autofill work. */
export function CodeInput({
  value,
  onChange,
  length = 6,
  autoFocus = true,
}: {
  value: string;
  onChange: (code: string) => void;
  length?: number;
  autoFocus?: boolean;
}) {
  const inputRef = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const digits = value.split("");

  return (
    <Pressable style={styles.codeRow} onPress={() => inputRef.current?.focus()}>
      {Array.from({ length }).map((_, i) => {
        const active = focused && i === Math.min(value.length, length - 1);
        return (
          <View key={i} style={[styles.codeBox, active && styles.codeBoxActive]}>
            <Text style={styles.codeDigit}>{digits[i] ?? ""}</Text>
          </View>
        );
      })}
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, "").slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={length}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.hiddenInput}
        accessibilityLabel="Verification code"
      />
    </Pressable>
  );
}

// ---- Buttons & messages ---------------------------------------------------

export function Button({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = "primary",
  style,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary";
  style?: ViewStyle;
}) {
  const isPrimary = variant === "primary";
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        isPrimary ? styles.buttonPrimary : styles.buttonSecondary,
        pressed && (isPrimary ? styles.buttonPrimaryPressed : styles.buttonSecondaryPressed),
        inactive && styles.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? "#FFFFFF" : colors.primary} />
      ) : (
        <Text style={isPrimary ? styles.buttonPrimaryText : styles.buttonSecondaryText}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function TextLink({
  title,
  onPress,
  style,
}: {
  title: string;
  onPress: () => void;
  style?: ViewStyle;
}) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="link" style={style}>
      <Text style={styles.link}>{title}</Text>
    </Pressable>
  );
}

export function Message({
  messages,
  tone = "error",
}: {
  messages: string | string[] | null | undefined;
  tone?: "error" | "success" | "info";
}) {
  const list = (Array.isArray(messages) ? messages : messages ? [messages] : []).filter(Boolean);
  if (list.length === 0) return null;
  const palette =
    tone === "error"
      ? { bg: colors.errorSoft, fg: colors.error }
      : tone === "success"
        ? { bg: colors.successSoft, fg: colors.success }
        : { bg: colors.primarySoft, fg: colors.primary };
  return (
    <View style={[styles.message, { backgroundColor: palette.bg }]} accessibilityLiveRegion="polite">
      {list.map((m, i) => (
        <Text key={i} style={[styles.messageText, { color: palette.fg }]}>
          {m}
        </Text>
      ))}
    </View>
  );
}

export function OrDivider() {
  return (
    <View style={styles.dividerRow}>
      <View style={styles.divider} />
      <Text style={styles.orText}>Or</Text>
      <View style={styles.divider} />
    </View>
  );
}

export function LoadingScreen() {
  return (
    <View style={[styles.flex, styles.center, { backgroundColor: colors.background }]}>
      <BrandHeader />
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

// ---- Styles ---------------------------------------------------------------

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center" },
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 24 },
  scrollCentered: { justifyContent: "center", paddingVertical: 40 },

  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 24,
    shadowColor: "#0F172A",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  brandHeader: { alignItems: "center", marginBottom: 28 },
  logo: { fontSize: 38, fontWeight: "800", marginBottom: 8 },
  tagline: { fontSize: 14, color: colors.primary, fontWeight: "500", textAlign: "center" },

  title: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: colors.muted,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },

  fieldWrap: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: "600", color: colors.textSecondary, marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.card,
  },
  passwordRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    height: 48,
    paddingHorizontal: 14,
    backgroundColor: colors.card,
  },
  passwordInput: { flex: 1, fontSize: 15, color: colors.text, height: "100%" },
  showToggle: { color: colors.primary, fontWeight: "600", paddingLeft: 10 },

  codeRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  codeBox: {
    width: 46,
    height: 54,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.card,
  },
  codeBoxActive: { borderColor: colors.primary, borderWidth: 2 },
  codeDigit: { fontSize: 22, fontWeight: "700", color: colors.text },
  hiddenInput: { position: "absolute", opacity: 0, width: 1, height: 1 },

  button: {
    height: 48,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonPrimaryPressed: { backgroundColor: colors.primaryPressed },
  buttonSecondary: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  buttonSecondaryPressed: { backgroundColor: colors.background },
  buttonDisabled: { opacity: 0.6 },
  buttonPrimaryText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  buttonSecondaryText: { color: colors.textSecondary, fontSize: 15, fontWeight: "600" },

  link: { color: colors.primary, fontWeight: "600", fontSize: 14 },

  message: { borderRadius: radius.sm, padding: 12, marginBottom: 16, gap: 4 },
  messageText: { fontSize: 13, lineHeight: 18 },

  dividerRow: { flexDirection: "row", alignItems: "center", marginVertical: 24 },
  divider: { flex: 1, height: 1, backgroundColor: colors.divider },
  orText: { marginHorizontal: 12, color: colors.placeholder, fontSize: 13 },
});
