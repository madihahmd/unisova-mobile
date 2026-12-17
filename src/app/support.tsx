import { Ionicons } from "@expo/vector-icons";
import { router, Stack } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { submitSupportQuery } from "@/api/support";
import { FieldError, FieldLabel } from "@/components/form";
import { Button, Field, Message } from "@/components/ui";
import { colors, radius } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { isValidEmail } from "@/utils/validation";

export default function SupportScreen() {
  const { user, token } = useAuth();
  const blank = () => ({
    name: user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() : "",
    email: user?.email || "",
    subject: "",
    message: "",
  });
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = "Name is required";
    if (!form.email.trim()) e.email = "Email is required";
    else if (!isValidEmail(form.email.trim())) e.email = "Please enter a valid email";
    if (!form.message.trim()) e.message = "Message is required";
    else if (form.message.trim().length < 10) e.message = "Message must be at least 10 characters";
    setErrors(e);
    if (Object.keys(e).length) return;
    setSubmitting(true);
    try {
      await submitSupportQuery(
        {
          name: form.name.trim(),
          email: form.email.trim(),
          subject: form.subject.trim() || undefined,
          message: form.message.trim(),
        },
        token
      );
      setSent(true);
    } catch {
      setErrors({ submit: "Failed to submit your query. Please try again." });
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "Contact Support" }} />
        <View style={styles.okIcon}>
          <Ionicons name="checkmark-circle-outline" size={34} color={colors.success} />
        </View>
        <Text style={styles.okTitle}>Thank You!</Text>
        <Text style={styles.okText}>
          Your message has been submitted successfully. Our support team will get back to you within 24-48 hours.
        </Text>
        <Button
          title="Submit Another Query"
          variant="secondary"
          onPress={() => {
            setForm(blank());
            setSent(false);
          }}
          style={{ alignSelf: "stretch", marginTop: 20 }}
        />
        <Button title="Done" onPress={() => router.back()} style={{ alignSelf: "stretch", marginTop: 10 }} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: "Contact Support" }} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Ionicons name="chatbubbles-outline" size={20} color="#FFFFFF" />
          </View>
          <Text style={styles.heroTitle}>How can we help?</Text>
          <Text style={styles.heroText}>
            Fill out the form below and our support team will get back to you as soon as possible.
          </Text>
        </View>

        <View style={styles.card}>
          <FieldLabel label="Your Name" required />
          <Field value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="Enter your name" containerStyle={styles.noGap} />
          <FieldError message={errors.name} />

          <View style={styles.gap}>
            <FieldLabel label="Email Address" required />
            <Field
              value={form.email}
              onChangeText={(v) => setForm({ ...form, email: v })}
              placeholder="Enter your email"
              keyboardType="email-address"
              autoCapitalize="none"
              containerStyle={styles.noGap}
            />
            <FieldError message={errors.email} />
          </View>

          <View style={styles.gap}>
            <FieldLabel label="Subject" optional />
            <Field value={form.subject} onChangeText={(v) => setForm({ ...form, subject: v })} placeholder="What is this about?" containerStyle={styles.noGap} />
          </View>

          <View style={styles.gap}>
            <FieldLabel label="Message" required />
            <TextInput
              style={styles.textarea}
              multiline
              value={form.message}
              onChangeText={(v) => setForm({ ...form, message: v })}
              placeholder="Describe your issue or question in detail..."
              placeholderTextColor={colors.placeholder}
              textAlignVertical="top"
            />
            <FieldError message={errors.message} />
          </View>

          <View style={styles.note}>
            <Text style={styles.noteText}>
              <Text style={{ fontWeight: "700" }}>Please note:</Text> Our support team will review your query and get back
              to you within 24-48 hours. For urgent matters, please indicate so in your message.
            </Text>
          </View>

          <Message messages={errors.submit} />
          <Button title="Submit Query" onPress={submit} loading={submitting} />
        </View>

        <Text style={styles.footer}>
          You can also reach us at{" "}
          <Text style={styles.link} onPress={() => Linking.openURL("mailto:support@unisova.com")}>
            support@unisova.com
          </Text>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 48 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: colors.background },
  okIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.successSoft, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  okTitle: { fontSize: 22, fontWeight: "700", color: colors.text },
  okText: { fontSize: 14, color: colors.muted, textAlign: "center", marginTop: 8, lineHeight: 20 },
  hero: { backgroundColor: colors.primary, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: 18 },
  heroIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center", marginBottom: 8 },
  heroTitle: { fontSize: 19, fontWeight: "700", color: "#FFFFFF" },
  heroText: { fontSize: 13, color: "rgba(255,255,255,0.85)", marginTop: 4, lineHeight: 18 },
  card: {
    backgroundColor: colors.card,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: colors.divider,
    padding: 18,
  },
  gap: { marginTop: 16 },
  noGap: { marginBottom: 0 },
  textarea: {
    minHeight: 130,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 12,
    fontSize: 15,
    color: colors.text,
  },
  note: { backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: 12, marginVertical: 16 },
  noteText: { fontSize: 13, color: colors.textSecondary, lineHeight: 18 },
  footer: { textAlign: "center", fontSize: 13, color: colors.muted, marginTop: 18 },
  link: { color: colors.primary },
});
