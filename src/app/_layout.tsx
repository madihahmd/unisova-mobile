import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { LoadingScreen } from "@/components/ui";
import VerifiedGate from "@/components/VerifiedGate";
import { colors } from "@/constants/theme";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { SavedProvider } from "@/contexts/SavedContext";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <SavedProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </SavedProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

// Which screens exist depends on the auth state. When the state changes
// (log in, log out, finish onboarding), Expo Router moves the user to the
// first screen they're allowed to see, so no screen has to navigate itself.
function RootNavigator() {
  const { status, user } = useAuth();

  if (status === "loading") return <LoadingScreen />;

  const signedIn = status === "signedIn";
  const needsOnboarding = signedIn && !user?.onboardingCompleted;

  return (
    <>
    <VerifiedGate />
    <Stack
      screenOptions={{
        headerShown: false,
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text },
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.background },
        headerBackTitle: "Back",
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Protected guard={signedIn && !needsOnboarding}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="services/[id]" options={{ headerShown: true, title: "Service" }} />
        <Stack.Screen name="services/create" />
        <Stack.Screen name="listings/[id]" options={{ headerShown: true, title: "Listing" }} />
        <Stack.Screen name="market/[id]" options={{ headerShown: true, title: "Item" }} />
        <Stack.Screen name="market/sell" />
        <Stack.Screen name="saved" options={{ headerShown: true, title: "Saved" }} />
        <Stack.Screen name="messages/index" options={{ headerShown: true, title: "Messages" }} />
        <Stack.Screen name="messages/[id]" options={{ headerShown: true, title: "" }} />
        <Stack.Screen name="messages/start" options={{ headerShown: true, title: "" }} />
        <Stack.Screen name="profile/edit" options={{ headerShown: true, title: "Edit Profile" }} />
        <Stack.Screen name="user/[id]" options={{ headerShown: true, title: "Profile" }} />
        <Stack.Screen name="my-listing/[id]" options={{ headerShown: true, title: "Tenant Requests" }} />
        <Stack.Screen name="verify" options={{ headerShown: true, title: "Verification" }} />
        <Stack.Screen name="apply/[leaseId]" options={{ headerShown: true, title: "Apply" }} />
        <Stack.Screen name="lease/create" />
        <Stack.Screen name="lease/bulk" />
        <Stack.Screen name="support" options={{ headerShown: true, title: "Contact Support" }} />
        <Stack.Screen name="concierge" options={{ headerShown: true, title: "" }} />
        <Stack.Screen name="building/[groupId]" options={{ headerShown: true, title: "Building" }} />
      </Stack.Protected>

      <Stack.Protected guard={needsOnboarding}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>

      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" options={{ headerShown: true, title: "Create account" }} />
        <Stack.Screen name="verify-email" options={{ headerShown: true, title: "Verify email" }} />
        <Stack.Screen name="auth/callback" />
        <Stack.Screen
          name="forgot-password"
          options={{ headerShown: true, title: "Forgot password" }}
        />
        <Stack.Screen
          name="reset-password"
          options={{ headerShown: true, title: "Reset password" }}
        />
        <Stack.Screen
          name="reactivate"
          options={{ headerShown: true, title: "Reactivate account" }}
        />
      </Stack.Protected>
    </Stack>
    </>
  );
}
