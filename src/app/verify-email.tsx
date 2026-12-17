import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { resendVerification, verifyEmail } from "@/api/auth";
import {
  Button,
  Card,
  CodeInput,
  FormScreen,
  Message,
  Subtitle,
  TextLink,
  Title,
} from "@/components/ui";
import { colors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";

const RESEND_COOLDOWN_SECONDS = 60;

export default function VerifyEmailScreen() {
  const { email = "" } = useLocalSearchParams<{ email?: string }>();
  const { signIn } = useAuth();

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  // A code was just sent by sign-up / login, so start on cooldown.
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const submittedCode = useRef<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const submit = useCallback(
    async (value: string) => {
      if (verifying || value.length !== 6) return;
      submittedCode.current = value;
      setVerifying(true);
      setError(null);
      setInfo(null);
      try {
        const result = await verifyEmail(email, value);
        // Show "Email Verified!" briefly, then move on.
        setSuccess(true);
        if (result.kind === "signedIn") {
          // Root layout then moves on to onboarding, /verify or the app.
          setTimeout(() => signIn(result.session), 1500);
        } else {
          setTimeout(
            () => router.replace({ pathname: "/login", params: { email, notice: "verified" } }),
            2000
          );
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Verification failed");
        setCode("");
      } finally {
        setVerifying(false);
      }
    },
    [email, signIn, verifying]
  );

  // Submit automatically once all six digits are in.
  useEffect(() => {
    if (code.length === 6 && submittedCode.current !== code) submit(code);
    if (code.length < 6) submittedCode.current = null;
  }, [code, submit]);

  const resend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    setError(null);
    try {
      await resendVerification(email);
      setInfo("A new code is on its way. Check your inbox and spam folder.");
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setCode("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to resend code");
    } finally {
      setResending(false);
    }
  };

  if (success) {
    return (
      <FormScreen centered>
        <Card>
          <Title>Email Verified!</Title>
          <Subtitle>Signing you in...</Subtitle>
        </Card>
      </FormScreen>
    );
  }

  if (!email) {
    return (
      <FormScreen centered>
        <Card>
          <Title>Missing email</Title>
          <Subtitle>Start again from sign up or log in.</Subtitle>
          <Button title="Back to log in" onPress={() => router.replace("/login")} />
        </Card>
      </FormScreen>
    );
  }

  return (
    <FormScreen centered>
      <Card>
        <Title>Check your email</Title>
        <Subtitle>
          We sent a 6-digit verification code to{" "}
          <Text style={styles.email}>{email}</Text>
        </Subtitle>

        <CodeInput value={code} onChange={setCode} />

        <Message messages={error} />
        <Message messages={info} tone="info" />

        <Button
          title="Verify Email"
          onPress={() => submit(code)}
          loading={verifying}
          disabled={code.length !== 6}
        />

        <View style={styles.resendRow}>
          <Text style={styles.muted}>Didn&apos;t receive the code? </Text>
          {cooldown > 0 ? (
            <Text style={styles.muted}>Resend in {cooldown}s</Text>
          ) : (
            <TextLink title={resending ? "Sending..." : "Resend code"} onPress={resend} />
          )}
        </View>
        <View style={styles.resendRow}>
          <Text style={styles.muted}>Wrong email? </Text>
          <TextLink title="Sign up again" onPress={() => router.replace("/signup")} />
        </View>
      </Card>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  email: { color: colors.text, fontWeight: "600" },
  resendRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
  },
  muted: { color: colors.muted, fontSize: 13 },
});
