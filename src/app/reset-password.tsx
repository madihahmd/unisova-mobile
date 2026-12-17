import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { forgotPassword, resetPassword } from "@/api/auth";
import {
  BrandHeader,
  Button,
  Card,
  CodeInput,
  FormScreen,
  Message,
  PasswordField,
  Subtitle,
  TextLink,
  Title,
} from "@/components/ui";
import { PasswordStrength } from "@/components/PasswordStrength";
import { colors } from "@/constants/theme";
import { newPasswordErrors } from "@/utils/validation";

const RESEND_COOLDOWN_SECONDS = 60;

export default function ResetPasswordScreen() {
  const { email = "" } = useLocalSearchParams<{ email?: string }>();

  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);
  const confirmRef = useRef<TextInput>(null);

  const submit = async () => {
    if (loading) return;
    const newErrors: string[] = [];
    if (code.length !== 6) newErrors.push("Please enter the complete 6-digit code");
    newErrors.push(...newPasswordErrors(password, confirm));
    setErrors(newErrors);
    if (newErrors.length > 0) return;

    setLoading(true);
    setInfo(null);
    try {
      await resetPassword(email, code, password);
      setSuccess(true);
      setTimeout(() => {
        router.dismissAll();
        router.replace({ pathname: "/login", params: { email, notice: "reset" } });
      }, 2000);
    } catch (e) {
      setErrors([e instanceof Error ? e.message : "Failed to reset password. Please try again."]);
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    if (resending || cooldown > 0) return;
    setResending(true);
    setErrors([]);
    try {
      await forgotPassword(email);
      setInfo("A new code is on its way.");
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setCode("");
    } catch (e) {
      setErrors([e instanceof Error ? e.message : "Failed to resend code"]);
    } finally {
      setResending(false);
    }
  };

  if (success) {
    return (
      <FormScreen centered>
        <BrandHeader tagline="Exclusive Deals for University Affiliates" />
        <Card>
          <Title>Password Reset!</Title>
          <Subtitle>Redirecting to login...</Subtitle>
        </Card>
      </FormScreen>
    );
  }

  return (
    <FormScreen centered>
      <BrandHeader tagline="Exclusive Deals for University Affiliates" />
      <Card>
        <Title>Reset Password</Title>
        <Subtitle>
          Enter the code sent to <Text style={styles.email}>{email}</Text> and your new password
        </Subtitle>
        <Text style={styles.codeLabel}>Verification Code</Text>

        <CodeInput value={code} onChange={setCode} />

        <PasswordField
          placeholder="New password"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={() => confirmRef.current?.focus()}
        />
        <PasswordField
          ref={confirmRef}
          placeholder="Confirm new password"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          value={confirm}
          onChangeText={setConfirm}
          onSubmitEditing={submit}
        />
        {/* Shown once you start typing. */}
        {password ? <PasswordStrength password={password} /> : null}
        <Text style={styles.hint}>
          Password should contain: uppercase letters (A–Z), lowercase letters (a–z), numbers (0–9).
        </Text>

        <Message messages={errors} />
        <Message messages={info} tone="info" />

        <Button title="Reset Password" onPress={submit} loading={loading} />

        <View style={styles.resendRow}>
          <Text style={styles.muted}>Didn&apos;t receive the code? </Text>
          {cooldown > 0 ? (
            <Text style={styles.muted}>Resend in {cooldown}s</Text>
          ) : (
            <TextLink title={resending ? "Sending..." : "Resend code"} onPress={resend} />
          )}
        </View>
        <View style={styles.resendRow}>
          <Text style={styles.muted}>Remember your password? </Text>
          <TextLink title="Log In" onPress={() => router.dismissTo("/login")} />
        </View>
      </Card>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  email: { color: colors.text, fontWeight: "600" },
  codeLabel: { fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginBottom: 8 },
  hint: { fontSize: 11, color: colors.muted, marginTop: -6, marginBottom: 16 },
  resendRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
  },
  muted: { color: colors.muted, fontSize: 13 },
});
