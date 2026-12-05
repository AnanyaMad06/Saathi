import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { theme } from "@/constants/theme";

export function Screen({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
}) {
  return (
    <View style={styles.screen}>
      {(title || subtitle) && (
        <View style={{ marginBottom: 18 }}>
          {title && <Text style={styles.h1}>{title}</Text>}
          {subtitle && <Text style={styles.sub}>{subtitle}</Text>}
        </View>
      )}
      {children}
    </View>
  );
}

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function BigButton({
  label,
  onPress,
  tone = "primary",
  icon,
  disabled,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  tone?: "primary" | "danger" | "outline";
  icon?: React.ReactNode;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const bg =
    tone === "danger" ? theme.danger : tone === "primary" ? theme.primary : theme.surface;
  const color = tone === "outline" ? theme.primary : "#FFFFFF";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: pressed || disabled ? 0.75 : 1 },
        tone === "outline" && { borderWidth: 2, borderColor: theme.primary },
      ]}
    >
      {icon}
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function Badge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "neutral" | "ok" | "warn" | "danger" | "info";
}) {
  const map = {
    neutral: { bg: "#EEF2F3", fg: theme.muted },
    ok: { bg: theme.okSoft, fg: theme.ok },
    warn: { bg: theme.warnSoft, fg: theme.warn },
    danger: { bg: theme.dangerSoft, fg: theme.danger },
    info: { bg: theme.infoSoft, fg: theme.info },
  };
  const s = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: s.bg }]}>
      <Text style={[styles.badgeText, { color: s.fg }]}>{label}</Text>
    </View>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={theme.primary} />
      <Text style={[styles.sub, { marginTop: 10 }]}>{label}</Text>
    </View>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <View style={styles.errorBox}>
      <Text style={{ color: theme.danger, fontWeight: "600" }}>{message}</Text>
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <View style={styles.center}>
      <Text style={styles.sub}>{text}</Text>
    </View>
  );
}

export function Row({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={{ flexShrink: 1, alignItems: "flex-end" }}>
        {typeof value === "string" ? (
          <Text style={styles.rowValue}>{value}</Text>
        ) : (
          value
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg, padding: 20, paddingBottom: 40 },
  h1: { fontSize: 28, fontWeight: "800", color: theme.text, letterSpacing: -0.5 },
  sub: { fontSize: 16, color: theme.muted, lineHeight: 23 },
  card: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: theme.border,
  },
  button: {
    minHeight: 60,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  buttonText: { fontSize: 19, fontWeight: "700" },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 13, fontWeight: "700" },
  center: { alignItems: "center", justifyContent: "center", padding: 30 },
  errorBox: {
    backgroundColor: theme.dangerSoft,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  rowLabel: { fontSize: 16, color: theme.muted },
  rowValue: { fontSize: 16, fontWeight: "700", color: theme.text, textAlign: "right" },
});
