import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { tokens, statusColors, statusLabels } from './design';

const BOT_LOGO = require('../assets/brand-logo.png');

export function BrandMark({ size = 44 }) {
  const imageSize = Math.round(size * 0.8);

  return (
    <View style={[styles.brandMark, { width: size, height: size, borderRadius: size / 2 }]}>
      <Image
        source={BOT_LOGO}
        resizeMode="contain"
        style={{ width: imageSize, height: imageSize, borderRadius: imageSize / 2 }}
      />
    </View>
  );
}

export function PrimaryButton({
  title,
  icon,
  onPress,
  disabled = false,
  busy = false,
  variant = 'primary',
  compact = false,
}) {
  const solid = variant === 'primary' || variant === 'danger';
  const danger = variant === 'danger';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        solid ? styles.buttonSolid : styles.buttonGhost,
        danger && styles.buttonDanger,
        (disabled || busy) && styles.disabled,
        pressed && !(disabled || busy) && styles.pressed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={solid ? '#fff' : tokens.color.primary} size="small" />
      ) : (
        <>
          {!!icon && (
            <Feather
              name={icon}
              size={compact ? 15 : 17}
              color={solid ? '#fff' : danger ? tokens.color.danger : tokens.color.primary}
            />
          )}
          <Text
            style={[
              styles.buttonText,
              solid ? styles.buttonTextSolid : styles.buttonTextGhost,
              danger && !solid && { color: tokens.color.danger },
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, onPress, label, danger = false, disabled = false }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.iconButton,
        danger && styles.iconButtonDanger,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <Feather name={icon} size={20} color={danger ? tokens.color.danger : tokens.color.ink} />
    </Pressable>
  );
}

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  multiline = false,
  right,
  autoCapitalize = 'none',
}) {
  return (
    <View style={styles.field}>
      {!!label && <Text style={styles.fieldLabel}>{label}</Text>}
      <View style={[styles.inputShell, multiline && styles.inputShellMultiline]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9aa1af"
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          style={[styles.input, multiline && styles.inputMultiline]}
        />
        {right}
      </View>
    </View>
  );
}

export function Card({ children, tone = 'default', style }) {
  return <View style={[styles.card, tone === 'soft' && styles.softCard, style]}>{children}</View>;
}

export function ScreenTitle({ title, subtitle, action }) {
  return (
    <View style={styles.screenTitle}>
      <View style={styles.flex}>
        <Text style={styles.title}>{title}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {action}
    </View>
  );
}

export function StatRow({ label, value, accent = false }) {
  return (
    <View style={styles.statRow}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, accent && styles.statValueAccent]}>{value}</Text>
    </View>
  );
}

export function Badge({ value, label: labelOverride }) {
  const key = String(value || 'default').toLowerCase();
  const [backgroundColor, color] = statusColors[key] || statusColors.default;
  const label = labelOverride || statusLabels[key] || value || statusLabels.pending;
  return (
    <View style={[styles.badge, { backgroundColor }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({ title = 'Chưa có dữ liệu', message, icon = 'inbox' }) {
  return (
    <Card style={styles.centerCard}>
      <Feather name={icon} size={26} color={tokens.color.muted} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {!!message && <Text style={styles.emptyMessage}>{message}</Text>}
    </Card>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <Card style={styles.errorCard}>
      <Feather name="alert-circle" size={22} color={tokens.color.danger} />
      <Text style={styles.errorText}>{message}</Text>
      {!!onRetry && <PrimaryButton title="Thử lại" icon="refresh-cw" onPress={onRetry} compact variant="ghost" />}
    </Card>
  );
}

export function LoadingState({ label = 'Đang tải dữ liệu...' }) {
  return (
    <Card style={styles.loadingCard}>
      <ActivityIndicator color={tokens.color.primary} />
      <Text style={styles.loadingText}>{label}</Text>
    </Card>
  );
}

export function MessageBanner({ type = 'info', message, onClose }) {
  if (!message) return null;
  const danger = type === 'error';
  const success = type === 'success';
  return (
    <View
      style={[
        styles.banner,
        danger && styles.bannerDanger,
        success && styles.bannerSuccess,
      ]}
    >
      <Feather
        name={danger ? 'alert-circle' : success ? 'check-circle' : 'info'}
        size={18}
        color={danger ? tokens.color.danger : success ? tokens.color.success : tokens.color.primary}
      />
      <Text style={styles.bannerText}>{message}</Text>
      {!!onClose && <IconButton icon="x" label="Đóng thông báo" onPress={onClose} />}
    </View>
  );
}

export function ChipGroup({ options, value, onChange }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            style={({ pressed }) => [
              styles.chip,
              active && styles.chipActive,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function DataBlock({ title, children }) {
  return (
    <View style={styles.dataBlock}>
      {!!title && <Text style={styles.dataBlockTitle}>{title}</Text>}
      {children}
    </View>
  );
}

export const sharedStyles = styles;

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  brandMark: {
    borderWidth: 2,
    borderColor: '#fff',
    backgroundColor: tokens.color.panel,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    minHeight: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: tokens.space.sm,
    paddingHorizontal: tokens.space.lg,
    paddingVertical: tokens.space.md,
  },
  buttonCompact: {
    minHeight: 38,
    paddingHorizontal: tokens.space.md,
    paddingVertical: tokens.space.sm,
  },
  buttonSolid: {
    backgroundColor: tokens.color.primary,
  },
  buttonDanger: {
    backgroundColor: tokens.color.danger,
  },
  buttonGhost: {
    backgroundColor: tokens.color.primarySoft,
    borderWidth: 1,
    borderColor: '#ffd0d8',
  },
  buttonText: {
    fontSize: tokens.font.body,
    fontWeight: '600',
  },
  buttonTextSolid: {
    color: '#fff',
  },
  buttonTextGhost: {
    color: tokens.color.primary,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.color.subtle,
    borderWidth: 1,
    borderColor: tokens.color.border,
  },
  iconButtonDanger: {
    backgroundColor: tokens.color.dangerSoft,
    borderColor: '#fecaca',
  },
  field: {
    gap: tokens.space.sm,
    marginBottom: tokens.space.md,
  },
  fieldLabel: {
    color: tokens.color.ink,
    fontSize: tokens.font.small,
    fontWeight: '600',
  },
  inputShell: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ffd6dc',
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: tokens.space.md,
  },
  inputShellMultiline: {
    minHeight: 96,
    alignItems: 'flex-start',
    paddingTop: tokens.space.sm,
  },
  input: {
    flex: 1,
    color: tokens.color.ink,
    fontSize: tokens.font.body,
    paddingVertical: tokens.space.sm,
  },
  inputMultiline: {
    minHeight: 86,
  },
  card: {
    borderRadius: tokens.radius.lg,
    backgroundColor: tokens.color.panel,
    borderWidth: 1,
    borderColor: tokens.color.border,
    padding: tokens.space.lg,
    marginBottom: tokens.space.md,
    ...tokens.shadow.card,
  },
  softCard: {
    backgroundColor: tokens.color.subtle,
    shadowOpacity: 0,
    elevation: 0,
  },
  screenTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.md,
    marginBottom: tokens.space.lg,
  },
  title: {
    color: tokens.color.ink,
    fontSize: tokens.font.title,
    fontWeight: '600',
  },
  subtitle: {
    color: tokens.color.muted,
    marginTop: tokens.space.xs,
    fontSize: tokens.font.body,
    lineHeight: 20,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: tokens.space.md,
    paddingVertical: tokens.space.sm,
    borderBottomWidth: 1,
    borderBottomColor: tokens.color.line,
  },
  statLabel: {
    flex: 1,
    color: tokens.color.muted,
    fontSize: tokens.font.body,
  },
  statValue: {
    flex: 1.2,
    color: tokens.color.ink,
    textAlign: 'right',
    fontSize: tokens.font.body,
    fontWeight: '600',
  },
  statValueAccent: {
    color: tokens.color.primary,
  },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: tokens.space.md,
    paddingVertical: tokens.space.xs,
  },
  badgeText: {
    fontSize: tokens.font.small,
    fontWeight: '600',
  },
  centerCard: {
    alignItems: 'center',
    gap: tokens.space.sm,
  },
  emptyTitle: {
    color: tokens.color.ink,
    fontSize: tokens.font.h3,
    fontWeight: '600',
  },
  emptyMessage: {
    color: tokens.color.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  errorCard: {
    gap: tokens.space.sm,
  },
  errorText: {
    color: tokens.color.danger,
    fontSize: tokens.font.body,
    lineHeight: 20,
  },
  loadingCard: {
    alignItems: 'center',
    gap: tokens.space.sm,
  },
  loadingText: {
    color: tokens.color.muted,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    borderColor: '#ffd0d8',
    backgroundColor: tokens.color.primarySoft,
    padding: tokens.space.md,
    marginBottom: tokens.space.md,
  },
  bannerDanger: {
    backgroundColor: tokens.color.dangerSoft,
    borderColor: '#fecaca',
  },
  bannerSuccess: {
    backgroundColor: tokens.color.successSoft,
    borderColor: '#b7f3d5',
  },
  bannerText: {
    flex: 1,
    color: tokens.color.ink,
    lineHeight: 20,
  },
  chipRow: {
    gap: tokens.space.sm,
    paddingBottom: tokens.space.sm,
  },
  chip: {
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: '#fff',
    paddingHorizontal: tokens.space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: tokens.color.primary,
    borderColor: tokens.color.primary,
  },
  chipText: {
    color: tokens.color.text,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#fff',
  },
  dataBlock: {
    gap: tokens.space.sm,
  },
  dataBlockTitle: {
    color: tokens.color.ink,
    fontWeight: '600',
    fontSize: tokens.font.h3,
    marginBottom: tokens.space.xs,
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.86,
  },
});
