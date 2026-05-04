import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radii, spacing } from '../theme/tokens';

interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Feather.glyphMap;
  testID?: string;
  fullWidth?: boolean;
  style?: ViewStyle;
}

export function Button({ title, onPress, variant = 'primary', loading, disabled, icon, testID, fullWidth, style }: ButtonProps) {
  const isDisabled = disabled || loading;
  const containerStyle = [
    styles.base,
    variant === 'primary' && styles.primary,
    variant === 'secondary' && styles.secondary,
    variant === 'ghost' && styles.ghost,
    variant === 'danger' && styles.danger,
    fullWidth && { alignSelf: 'stretch' as const },
    isDisabled && styles.disabled,
    style,
  ];
  const textStyle = [
    styles.text,
    variant === 'primary' && styles.primaryText,
    variant === 'secondary' && styles.secondaryText,
    variant === 'ghost' && styles.ghostText,
    variant === 'danger' && styles.dangerText,
  ];
  return (
    <TouchableOpacity
      testID={testID}
      activeOpacity={0.85}
      onPress={onPress}
      disabled={isDisabled}
      style={containerStyle}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? '#fff' : colors.text.primary} />
      ) : (
        <View style={styles.row}>
          {icon ? <Feather name={icon} size={18} color={variant === 'primary' ? '#fff' : colors.text.primary} style={{ marginRight: 8 }} /> : null}
          <Text style={textStyle}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: { paddingVertical: 14, paddingHorizontal: 20, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  row: { flexDirection: 'row', alignItems: 'center' },
  primary: { backgroundColor: colors.brand.primary },
  secondary: { backgroundColor: colors.background.secondary, borderWidth: 1, borderColor: colors.border.default },
  ghost: { backgroundColor: 'transparent' },
  danger: { backgroundColor: colors.semantic.error },
  disabled: { opacity: 0.55 },
  text: { fontSize: 15, fontWeight: '600', letterSpacing: 0.2 },
  primaryText: { color: '#FFFFFF' },
  secondaryText: { color: colors.text.primary },
  ghostText: { color: colors.brand.primary },
  dangerText: { color: '#FFFFFF' },
});
