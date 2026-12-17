import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { forgotPassword } from "@/api/auth";
import { BrandHeader, Button, Card, Field, FormScreen, Message, Subtitle, TextLink, Title } from "@/components/ui";
import { colors } from "@/constants/theme";
import { isValidEmail } from "@/utils/validation";

export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (loading) return;
    const trimmed = email.trim();
    if (!isValidEmail(trimmed)) {
      setError("Please enter a valid email address");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await forgotPassword(trimmed);
      router.push({ pathname: "/reset-password", params: { email: trimmed } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send reset code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <FormScreen centered>
      <BrandHeader tagline="Exclusive Deals for University Affiliates" />
      <Card>
        <Title>Forgot Password?</Title>
        <Subtitle>Enter your email and we&apos;ll send you a code to reset your password</Subtitle>

        <Field
          label="Email"
          placeholder="username@mail.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="send"
          autoFocus={!params.email}
          value={email}
          onChangeText={setEmail}
          onSubmitEditing={submit}
        />

        <Message messages={error} />

        <Button title="Send Reset Code" onPress={submit} loading={loading} />

        <View style={styles.loginRow}>
          <Text style={styles.muted}>Remember your password? </Text>
          <TextLink title="Log In" onPress={() => router.dismissTo("/login")} />
        </View>
      </Card>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  loginRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 20 },
  muted: { color: colors.muted, fontSize: 13 },
});
