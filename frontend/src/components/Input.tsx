import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { colors, radii, spacing } from '../theme/tokens';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  hint?: string;
}

export function Input({ label, error, hint, style, onFocus, onBlur, ...rest }: InputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        {...rest}
        placeholderTextColor={colors.text.tertiary}
        onFocus={(e) => { setFocused(true); onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); onBlur?.(e); }}
        style={[
          styles.field,
          focused && styles.fieldFocused,
          error ? styles.fieldError : null,
          style,
        ]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.lg },
  label: {
    fontSize: 12, fontWeight: '600', color: colors.text.secondary,
    marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5,
  },
  field: {
    backgroundColor: colors.background.secondary,
    borderWidth: 1, borderColor: colors.border.default,
    borderRadius: radii.md,
    paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 15, color: colors.text.primary,
  },
  fieldFocused: { borderColor: colors.brand.primary, backgroundColor: '#FFFFFF' },
  fieldError: { borderColor: colors.semantic.error },
  error: { color: colors.semantic.error, fontSize: 12, marginTop: 6 },
  hint: { color: colors.text.tertiary, fontSize: 12, marginTop: 6 },
});
