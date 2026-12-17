import { router } from "expo-router";
import { useRef, useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { register } from "@/api/auth";
import {
  BrandHeader,
  Button,
  Card,
  Field,
  FormScreen,
  Message,
  PasswordField,
  TextLink,
  Title,
} from "@/components/ui";
import { PasswordStrength } from "@/components/PasswordStrength";
import { WEB_URL } from "@/constants/config";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import type { UniversityAffiliation, UserRole } from "@/types/auth";
import { type SocialProvider, startSocialAuth } from "@/utils/socialAuth";
import { isValidEmail, newPasswordErrors } from "@/utils/validation";

const ROLES: { value: UserRole; label: string }[] = [
  { value: "university", label: "Uni Affiliate" },
  { value: "landlord", label: "Landlord" },
];

const AFFILIATIONS: { value: UniversityAffiliation; label: string }[] = [
  { value: "STUDENT", label: "Student" },
  { value: "STAFF", label: "Staff" },
  { value: "FACULTY", label: "Faculty" },
];

export default function SignupScreen() {
  const { signIn } = useAuth();

  const [role, setRole] = useState<UserRole | null>(null);
  const [affiliation, setAffiliation] = useState<UniversityAffiliation>("STUDENT");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const lastRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

  const handleSignup = async () => {
    if (loading) return;
    const newErrors: string[] = [];
    if (!role) newErrors.push("Please select your role");
    if (!firstName.trim()) newErrors.push("First name is required");
    if (!lastName.trim()) newErrors.push("Last name is required");
    if (!isValidEmail(email.trim())) newErrors.push("Please enter a valid email address");
    newErrors.push(...newPasswordErrors(password, confirm));
    setErrors(newErrors);
    if (newErrors.length > 0) return;

    setLoading(true);
    try {
      const result = await register({
        email: email.trim(),
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        onboardingType: role!,
        universityAffiliation: role === "university" ? affiliation : undefined,
      });
      if (result.kind === "signedIn") {
        await signIn(result.session);
      } else {
        router.push({ pathname: "/verify-email", params: { email: result.email } });
      }
    } catch (error) {
      setErrors([error instanceof Error ? error.message : "Signup failed. Please try again."]);
    } finally {
      setLoading(false);
    }
  };

  // Sign up with Google/Apple: the account type comes from the choice above.
  const socialSignup = async (provider: SocialProvider) => {
    if (!role) {
      setErrors(["Please select your role before signing up"]);
      return;
    }
    try {
      await startSocialAuth({
        provider,
        mode: "register",
        onboardingType: role,
        universityAffiliation: role === "university" ? affiliation : undefined,
      });
      // The browser hands back to /auth/callback when it is done.
    } catch (e) {
      Alert.alert("Couldn't start sign-up", e instanceof Error ? e.message : "Please try again.");
    }
  };

  return (
    <FormScreen>
      <BrandHeader tagline="Exclusive Deals for University Affiliates" />
      <Card>
        <Title>Sign Up</Title>
        <View style={{ height: 12 }} />

        <Text style={styles.sectionLabel}>I am a:</Text>
        <View style={styles.roleRow} accessibilityRole="radiogroup">
          {ROLES.map((r) => {
            const selected = role === r.value;
            return (
              <Pressable
                key={r.value}
                onPress={() => setRole(r.value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                style={[styles.roleTile, selected && styles.roleTileSelected]}
              >
                <Text style={[styles.roleLabel, selected && styles.roleLabelSelected]}>
                  {r.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {role === "university" && (
          <View style={styles.affiliationWrap}>
            <Text style={styles.smallLabel}>Your affiliation:</Text>
            <View style={styles.chipRow} accessibilityRole="radiogroup">
              {AFFILIATIONS.map((a) => {
                const selected = affiliation === a.value;
                return (
                  <Pressable
                    key={a.value}
                    onPress={() => setAffiliation(a.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    style={[styles.chip, selected && styles.chipSelected]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {a.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        <View style={styles.nameRow}>
          <Field
            placeholder="First Name"
            autoComplete="given-name"
            textContentType="givenName"
            returnKeyType="next"
            value={firstName}
            onChangeText={setFirstName}
            onSubmitEditing={() => lastRef.current?.focus()}
            containerStyle={styles.nameInput}
          />
          <View style={{ width: 12 }} />
          <Field
            ref={lastRef}
            placeholder="Last Name"
            autoComplete="family-name"
            textContentType="familyName"
            returnKeyType="next"
            value={lastName}
            onChangeText={setLastName}
            onSubmitEditing={() => emailRef.current?.focus()}
            containerStyle={styles.nameInput}
          />
        </View>

        <Field
          ref={emailRef}
          placeholder="yourname@email.com"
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
        <Text style={[styles.hint, { marginTop: -6, marginBottom: 12 }]}>
          Use your school email if you have one, it speeds up verification. Not required.
        </Text>

        <PasswordField
          ref={passwordRef}
          placeholder="Set a password"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={() => confirmRef.current?.focus()}
        />

        <PasswordField
          ref={confirmRef}
          placeholder="Repeat the password"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          value={confirm}
          onChangeText={setConfirm}
          onSubmitEditing={handleSignup}
        />

        <PasswordStrength password={password} />
        <Text style={styles.hint}>
          Password should contain: uppercase letters (A–Z), lowercase letters (a–z), numbers (0–9).
        </Text>
        <View style={{ height: 12 }} />

        <Message messages={errors} />

        <Button title="Sign Up" onPress={handleSignup} loading={loading} />

        <View style={styles.loginRow}>
          <Text style={styles.muted}>Already have an account? </Text>
          <TextLink title="Log In" onPress={() => router.back()} />
        </View>

        <View style={styles.orRow}>
          <View style={styles.orLine} />
          <Text style={styles.muted}>Or</Text>
          <View style={styles.orLine} />
        </View>
        <Button title="Continue with Apple" variant="secondary" onPress={() => socialSignup("apple")} style={{ marginBottom: 12 }} />
        <Button title="Continue with Google" variant="secondary" onPress={() => socialSignup("google")} />

        <Text style={styles.terms}>
          By creating an account, you agree to the{" "}
          <Text style={styles.termsLink} onPress={() => Linking.openURL(`${WEB_URL}/tos`)}>
            Terms of Service
          </Text>
          . For more information about UniSova&apos;s privacy practices, see the{" "}
          <Text
            style={styles.termsLink}
            onPress={() => Linking.openURL(`${WEB_URL}/privacy-policy`)}
          >
            Privacy Policy
          </Text>
          .
        </Text>
      </Card>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  orRow: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 18 },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  sectionLabel: { fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginBottom: 8 },
  smallLabel: { fontSize: 12, fontWeight: "600", color: colors.muted },
  roleRow: { flexDirection: "row", gap: 12, marginBottom: 16 },
  roleTile: {
    flex: 1,
    borderWidth: 2,
    borderColor: colors.divider,
    borderRadius: radius.md,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
    backgroundColor: colors.card,
  },
  roleTileSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  roleLabel: { fontSize: 15, fontWeight: "700", color: colors.textSecondary },
  roleLabelSelected: { color: colors.primary },

  affiliationWrap: { marginBottom: 16 },
  chipRow: { flexDirection: "row", gap: 8, marginTop: 6 },
  chip: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingVertical: 8,
    alignItems: "center",
  },
  chipSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.textSecondary },
  chipTextSelected: { color: colors.primary },

  nameRow: { flexDirection: "row" },
  nameInput: { flex: 1 },

  hint: { fontSize: 11, color: colors.muted, marginTop: 6 },

  loginRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
  },
  muted: { color: colors.muted, fontSize: 13 },
  terms: { marginTop: 20, fontSize: 12, lineHeight: 18, color: colors.muted, textAlign: "center" },
  termsLink: { color: colors.primary },
});
