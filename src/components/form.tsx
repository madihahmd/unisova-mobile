import Ionicons from "@expo/vector-icons/Ionicons";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  AsYouType,
  type CountryCode,
  getCountries,
  getCountryCallingCode,
  validatePhoneNumberLength,
} from "libphonenumber-js";
import React, { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, radius } from "@/constants/theme";

export type Option = { value: string; label: string };

// ---- Labels ---------------------------------------------------------------

export function FieldLabel({
  label,
  required,
  optional,
  hint,
}: {
  label: string;
  required?: boolean;
  optional?: boolean;
  hint?: string;
}) {
  return (
    <View style={styles.labelWrap}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}>*</Text> : null}
        {optional ? <Text style={styles.optional}> (Optional)</Text> : null}
      </Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <Text style={styles.fieldError}>{message}</Text>;
}

export function SectionTitle({
  icon,
  title,
  subtitle,
}: {
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={styles.sectionTitleWrap}>
      <View style={styles.sectionTitleRow}>
        {icon ? <Ionicons name={icon} size={20} color={colors.primary} /> : null}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {subtitle ? <Text style={styles.hint}>{subtitle}</Text> : null}
    </View>
  );
}

// ---- Select (opens a full-screen list) -------------------------------------

export function Select({
  value,
  options,
  onChange,
  placeholder = "Select",
  disabled,
  searchable,
  title,
  displayText,
}: {
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  searchable?: boolean;
  title?: string;
  /** Overrides the text shown in the closed field. */
  displayText?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  return (
    <>
      <Pressable
        onPress={() => !disabled && setOpen(true)}
        style={[styles.selectButton, disabled && styles.selectDisabled]}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
      >
        <Text
          numberOfLines={1}
          style={[styles.selectText, !selected && !displayText && { color: colors.placeholder }]}
        >
          {displayText ?? selected?.label ?? placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.placeholder} />
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title ?? placeholder}</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityLabel="Close">
              <Ionicons name="close" size={26} color={colors.text} />
            </Pressable>
          </View>
          {searchable ? (
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search"
              placeholderTextColor={colors.placeholder}
              style={styles.search}
              autoCorrect={false}
            />
          ) : null}
          <FlatList
            data={filtered}
            keyExtractor={(o) => o.value}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const active = item.value === value;
              return (
                <Pressable
                  onPress={() => {
                    onChange(item.value);
                    setOpen(false);
                    setQuery("");
                  }}
                  style={[styles.option, active && styles.optionActive]}
                >
                  <Text style={[styles.optionText, active && styles.optionTextActive]}>
                    {item.label}
                  </Text>
                  {active ? <Ionicons name="checkmark" size={20} color={colors.primary} /> : null}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </Modal>
    </>
  );
}

// ---- Chips ------------------------------------------------------------------

export function ChipGroup({
  options,
  value,
  onChange,
  multiple = false,
}: {
  options: readonly Option[] | readonly string[];
  value: string | string[];
  onChange: (value: any) => void;
  multiple?: boolean;
}) {
  const list: Option[] = options.map((o) =>
    typeof o === "string" ? { value: o, label: o } : (o as Option)
  );
  const selected = Array.isArray(value) ? value : value ? [value] : [];

  const toggle = (v: string) => {
    if (multiple) {
      onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
    } else {
      // Tapping the selected chip again clears an optional single choice.
      onChange(selected.includes(v) ? "" : v);
    }
  };

  return (
    <View style={styles.chipWrap}>
      {list.map((o) => {
        const active = selected.includes(o.value);
        return (
          <Pressable
            key={o.value}
            onPress={() => toggle(o.value)}
            accessibilityRole={multiple ? "checkbox" : "radio"}
            accessibilityState={{ checked: active }}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---- Toggle row -----------------------------------------------------------

export function ToggleRow({
  title,
  description,
  value,
  onChange,
}: {
  title: string;
  description?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={styles.toggleTitle}>{title}</Text>
        {description ? <Text style={styles.hint}>{description}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: colors.divider }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

// ---- Date -----------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, "0");
export const toISODate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromISODate = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
};
const displayDate = (s: string) =>
  fromISODate(s).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });

/** Date stored as yyyy-mm-dd. */
export function DateField({
  value,
  onChange,
  placeholder = "Select a date",
  minimumDate,
  maximumDate,
  initialDate,
  hasError,
}: {
  value: string;
  onChange: (iso: string) => void;
  placeholder?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  initialDate?: Date;
  hasError?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(value ? fromISODate(value) : initialDate ?? new Date());

  const button = (
    <Pressable
      onPress={() => {
        setDraft(value ? fromISODate(value) : initialDate ?? new Date());
        setOpen(true);
      }}
      style={[styles.selectButton, hasError && styles.errorBorder]}
      accessibilityRole="button"
    >
      <Text style={[styles.selectText, !value && { color: colors.placeholder }]}>
        {value ? displayDate(value) : placeholder}
      </Text>
      <Ionicons name="calendar-outline" size={18} color={colors.placeholder} />
    </Pressable>
  );

  // Android shows its own dialog.
  if (Platform.OS === "android") {
    return (
      <>
        {button}
        {open ? (
          <DateTimePicker
            mode="date"
            value={draft}
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onChange={(event, date) => {
              setOpen(false);
              if (event.type === "set" && date) onChange(toISODate(date));
            }}
          />
        ) : null}
      </>
    );
  }

  // iOS: spinner in a bottom sheet with Done.
  return (
    <>
      {button}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setOpen(false)} />
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Pressable onPress={() => setOpen(false)} hitSlop={10}>
              <Text style={styles.sheetCancel}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                onChange(toISODate(draft));
                setOpen(false);
              }}
              hitSlop={10}
            >
              <Text style={styles.sheetDone}>Done</Text>
            </Pressable>
          </View>
          <DateTimePicker
            mode="date"
            display="spinner"
            value={draft}
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onChange={(_, date) => date && setDraft(date)}
          />
        </View>
      </Modal>
    </>
  );
}

// ---- Phone ----------------------------------------------------------------

const flag = (cc: string) =>
  cc.toUpperCase().replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));

let regionNames: { of: (code: string) => string | undefined } | null = null;
try {
  regionNames = new (Intl as any).DisplayNames(["en"], { type: "region" });
} catch {
  regionNames = null;
}
const countryName = (cc: string) => regionNames?.of(cc) ?? cc;

const COUNTRY_OPTIONS: Option[] = getCountries()
  .map((cc) => ({ value: cc, label: `${flag(cc)}  ${countryName(cc)} (+${getCountryCallingCode(cc)})` }))
  .sort((a, b) => a.label.slice(4).localeCompare(b.label.slice(4)));

/**
 * International phone input. `value` is the full number in E.164 form
 * (e.g. +16175551234).
 */
export function PhoneField({
  value,
  onChange,
  country,
  onCountryChange,
  hasError,
}: {
  value: string;
  onChange: (e164: string) => void;
  country: CountryCode;
  onCountryChange: (c: CountryCode) => void;
  hasError?: boolean;
}) {
  const code = `+${getCountryCallingCode(country)}`;
  // Show the national part, formatted as the user types.
  const national = value.startsWith(code) ? value.slice(code.length) : "";
  const formatted = new AsYouType(country).input(national);

  return (
    <View style={styles.phoneRow}>
      <View style={styles.countryBox}>
        <Select
          value={country}
          options={COUNTRY_OPTIONS}
          onChange={(c) => {
            onCountryChange(c as CountryCode);
            onChange(national ? `+${getCountryCallingCode(c as CountryCode)}${national}` : "");
          }}
          searchable
          title="Country"
          displayText={`${flag(country)} ${code}`}
        />
      </View>
      <TextInput
        style={[styles.phoneInput, hasError && styles.errorBorder]}
        value={formatted}
        onChangeText={(text) => {
          const digits = text.replace(/\D/g, "");
          const next = digits ? `${code}${digits}` : "";
          if (next && validatePhoneNumberLength(next) === "TOO_LONG") return;
          onChange(next);
        }}
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        autoComplete="tel"
        placeholder="Phone number"
        placeholderTextColor={colors.placeholder}
      />
    </View>
  );
}

// ---- Styles ---------------------------------------------------------------

const styles = StyleSheet.create({
  labelWrap: { marginBottom: 8 },
  label: { fontSize: 14, fontWeight: "600", color: colors.textSecondary },
  required: { color: colors.error },
  optional: { fontSize: 12, fontWeight: "400", color: colors.placeholder },
  hint: { fontSize: 12, color: colors.muted, marginTop: 2, lineHeight: 17 },
  fieldError: { fontSize: 12, color: colors.error, marginTop: 4 },

  sectionTitleWrap: { marginBottom: 16 },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: colors.text },

  selectButton: {
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.card,
  },
  selectDisabled: { backgroundColor: colors.background, opacity: 0.6 },
  selectText: { fontSize: 15, color: colors.text, flex: 1, marginRight: 8 },
  errorBorder: { borderColor: colors.error },

  modal: { flex: 1, backgroundColor: colors.card },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  modalTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  search: {
    margin: 16,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.background,
    paddingHorizontal: 14,
    fontSize: 15,
    color: colors.text,
  },
  option: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  optionActive: { backgroundColor: colors.primarySoft },
  optionText: { fontSize: 15, color: colors.text, flex: 1, marginRight: 8 },
  optionTextActive: { color: colors.primary, fontWeight: "600" },

  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: "#F3F4F6",
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: "500", color: colors.textSecondary },
  chipTextActive: { color: "#FFFFFF" },

  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: "#F9FAFB",
    borderRadius: radius.md,
    padding: 14,
  },
  toggleTitle: { fontSize: 14, fontWeight: "600", color: colors.text },

  sheetBackdrop: { flex: 1, backgroundColor: "rgba(1,12,43,0.4)" },
  sheet: { backgroundColor: colors.card, paddingBottom: 24 },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  sheetCancel: { fontSize: 16, color: colors.muted },
  sheetDone: { fontSize: 16, color: colors.primary, fontWeight: "700" },

  phoneRow: { flexDirection: "row", gap: 8 },
  countryBox: { width: 120 },
  phoneInput: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.card,
  },
});
