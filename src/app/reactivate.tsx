import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { reactivate } from "@/api/auth";
import {
  Button,
  Card,
  Field,
  FormScreen,
  Message,
  PasswordField,
  Subtitle,
  TextLink,
  Title,
} from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";

export default function ReactivateScreen() {
  const { email = "", name = "" } = useLocalSearchParams<{ email?: string; name?: string }>();
  const { signIn } = useAuth();

  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const submit = async () => {
    if (loading) return;
    if (!password) {
      return; // the website's button does nothing without a password
    }
    setError(null);
    setLoading(true);
    try {
      const session = await reactivate(email, password);
      setSuccess(true);
      // Short delay so the success message shows before moving on.
      setTimeout(() => signIn(session), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to reactivate account");
    } finally {
      setLoading(false);
    }
  };

  return (
    <FormScreen centered>
      <Card>
        <Title>{`Welcome back${name ? `, ${name}` : ""}!`}</Title>
        <Subtitle>
          Your account is currently deactivated. Enter your password to reactivate it.
        </Subtitle>

        {success ? (
          <Message messages="Account reactivated successfully! Redirecting..." tone="success" />
        ) : null}

        <Field label="Email" value={email} editable={false} />

        <PasswordField
          label="Password"
          placeholder="Enter your password"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          autoFocus
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={submit}
        />

        <Message messages={error} />

        <Button title="Reactivate Account" onPress={submit} loading={loading} disabled={success} />
        <TextLink title="Back to Login" onPress={() => router.dismissTo("/login")} style={{ alignSelf: "center", marginTop: 16 }} />
      </Card>
    </FormScreen>
  );
}

