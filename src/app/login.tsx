import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Alert, StyleSheet, Text, TextInput, View } from "react-native";

import { login } from "@/api/auth";
import {
  BrandHeader,
  Button,
  Card,
  Field,
  FormScreen,
  Message,
  OrDivider,
  PasswordField,
  TextLink,
  Title,
} from "@/components/ui";
import { colors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { type SocialProvider, startSocialAuth } from "@/utils/socialAuth";
import { isValidEmail } from "@/utils/validation";

// Optional params let other screens send the user back here with a note:
//   notice=verified | reset, email=<prefill>
type Params = { email?: string; notice?: string };

const NOTICES: Record<string, string> = {
  verified: "Email verified successfully! You can now log in.",
  reset: "Password updated. Log in with your new password.",
};

export default function LoginScreen() {
  const params = useLocalSearchParams<Params>();
  const { signIn, signOutReason } = useAuth();

  const [email, setEmail] = useState(params.email ?? "");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<TextInput>(null);

  const notice = (params.notice && NOTICES[params.notice]) || signOutReason;

  const handleLogin = async () => {
    if (loading) return;
    // Not lowercased: the backend looks emails up exactly as typed.
    const trimmed = email.trim();

    const newErrors: string[] = [];
    if (!trimmed || !isValidEmail(trimmed)) newErrors.push("Please enter a valid email address");
    if (!password || password.length < 6) newErrors.push("Password must be at least 6 characters long");
    setErrors(newErrors);
    if (newErrors.length > 0) return;

    setLoading(true);
    try {
      const result = await login(trimmed, password);

      if (result.kind === "signedIn") {
        // The root layout notices the sign-in and opens the app.
        await signIn(result.session);
      } else if (result.kind === "verifyEmail") {
        // The backend has just emailed a fresh code.
        router.push({ pathname: "/verify-email", params: { email: result.email } });
      } else if (result.byAdmin) {
        setErrors([
          "Your account has been deactivated by an administrator. Please contact support@unisova.com.",
        ]);
      } else {
        router.push({
          pathname: "/reactivate",
          params: { email: result.email, name: result.firstName },
        });
      }
    } catch (error) {
      setErrors([
        error instanceof Error && error.message ? error.message : "Login failed. Please check your credentials.",
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Opens the provider's sign-in page; it comes back to /auth/callback.
  const social = async (provider: SocialProvider) => {
    try {
      await startSocialAuth({ provider, mode: "login" });
      // The browser hands back to /auth/callback when it is done.
    } catch (e) {
      Alert.alert("Couldn't start sign-in", e instanceof Error ? e.message : "Please try again.");
    }
  };

  return (
    <FormScreen centered>
      <BrandHeader tagline="Exclusive Deals for University Affiliates" />

      <Card>
        <Title>Sign In</Title>
        <View style={{ height: 12 }} />

        <Message messages={notice} tone={params.notice ? "success" : "info"} />

        <Field
          label="Email"
          placeholder="username@mail.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          value={email}
          onChangeText={setEmail}
          onSubmitEditing={() => passwordRef.current?.focus()}
        />

        <PasswordField
          ref={passwordRef}
          label="Password"
          placeholder="Enter your password"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={handleLogin}
        />

        <Message messages={errors} />

        <Button title="Log In" onPress={handleLogin} loading={loading} />

        <TextLink
          title="Forgot your password?"
          onPress={() =>
            router.push({ pathname: "/forgot-password", params: { email: email.trim() } })
          }
          style={styles.forgot}
        />

        <View style={styles.signupRow}>
          <Text style={styles.signupText}>Still not part of the UniSova family? </Text>
          <TextLink title="Sign Up" onPress={() => router.push("/signup")} />
        </View>

        <OrDivider />

        <Button
          title="Continue with Apple"
          variant="secondary"
          onPress={() => social("apple")}
          style={styles.social}
        />
        <Button
          title="Continue with Google"
          variant="secondary"
          onPress={() => social("google")}
        />
      </Card>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  forgot: { alignSelf: "flex-end", marginTop: 16 },
  signupRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 24,
  },
  signupText: { color: colors.muted, fontSize: 13 },
  social: { marginBottom: 12 },
});
