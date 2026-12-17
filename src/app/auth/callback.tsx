import Ionicons from "@expo/vector-icons/Ionicons";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { getMe } from "@/api/auth";
import { Button } from "@/components/ui";
import { colors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { readTokens, takePendingSocial, verifySocial } from "@/utils/socialAuth";

// The Google/Apple page sends the user back here with tokens in the URL,
// and we swap them for a UniSova session.

export default function AuthCallbackScreen() {
  const url = Linking.useURL();
  const { signIn } = useAuth();
  const [message, setMessage] = useState("Signing you in...");
  const [failed, setFailed] = useState(false);
  const handled = useRef(false);

  useEffect(() => {
    if (!url || handled.current) return;
    const { accessToken, refreshToken, error } = readTokens(url);
    if (!accessToken && !error) return; // not the OAuth return URL yet
    handled.current = true;

    (async () => {
      const req = await takePendingSocial();
      if (!accessToken) {
        setFailed(true);
        setMessage(error || "Authentication failed. No access token received.");
        return;
      }
      try {
        const result = await verifySocial(req, accessToken, refreshToken);
        if (result.kind === "deactivated") {
          router.replace({ pathname: "/reactivate", params: { email: result.email, name: result.firstName } });
          return;
        }
        // Load the full profile so the app knows about onboarding right away.
        const full = (await getMe(result.token).catch(() => null)) ?? result.user;
        // Signing in swaps the screens: onboarding, verification or home.
        await signIn({ user: full, token: result.token });
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Failed to verify sign-in.";
        setFailed(true);
        if (/already exists/i.test(msg)) setMessage('Account already exists. Please use "Continue with Google" on the login screen.');
        else if (/no account found/i.test(msg)) setMessage("No account found. Please sign up first.");
        else setMessage(msg);
      }
    })();
  }, [url, signIn]);

  // If nothing arrives (the browser was closed), don't leave a spinner forever.
  useEffect(() => {
    const t = setTimeout(() => {
      if (!handled.current) {
        setFailed(true);
        setMessage("Sign-in was cancelled or didn't finish.");
      }
    }, 20000);
    return () => clearTimeout(t);
  }, []);

  return (
    <View style={styles.screen}>
      {failed ? (
        <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
      ) : (
        <ActivityIndicator size="large" color={colors.primary} />
      )}
      <Text style={styles.text}>{message}</Text>
      {failed ? (
        <>
          <Button title="Back to login" onPress={() => router.replace("/login")} style={styles.button} />
          <Button title="Sign up" variant="secondary" onPress={() => router.replace("/signup")} style={styles.button} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: colors.background },
  text: { fontSize: 15, color: colors.textSecondary, textAlign: "center", marginTop: 16, lineHeight: 21 },
  button: { alignSelf: "stretch", marginTop: 12 },
});
