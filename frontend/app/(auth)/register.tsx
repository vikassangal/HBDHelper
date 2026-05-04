import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { Header } from '../../src/components/Header';
import { colors, spacing } from '../../src/theme/tokens';
import { useAuth } from '../../src/store/authStore';
import { toast } from '../../src/store/toastStore';
import { formatApiError } from '../../src/api/client';

export default function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const reg = useAuth((s) => s.register);

  const validate = () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = 'Enter your name';
    if (!email.includes('@')) e.email = 'Enter a valid email';
    if (password.length < 6) e.password = 'Min 6 characters';
    setErrors(e); return Object.keys(e).length === 0;
  };

  const submit = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await reg(email.trim().toLowerCase(), password, name.trim());
      toast.success('Account created');
    } catch (e) { toast.error(formatApiError(e).message); }
    finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background.primary }} edges={['top', 'bottom']}>
      <Header title="Create account" showBack />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
          <Input label="Full name" value={name} onChangeText={setName} placeholder="Jane Doe" error={errors.name} testID="reg-name" />
          <Input label="Email" value={email} onChangeText={setEmail} placeholder="you@work.com" keyboardType="email-address" autoCapitalize="none" error={errors.email} testID="reg-email" />
          <Input label="Password" value={password} onChangeText={setPassword} placeholder="At least 6 chars" secureTextEntry error={errors.password} testID="reg-password" />
          <Button title="Create account" onPress={submit} loading={loading} fullWidth testID="reg-submit" />
          <TouchableOpacity onPress={() => router.replace('/(auth)/login')} style={{ alignSelf: 'center', marginTop: spacing.lg }} testID="goto-login">
            <Text style={{ color: colors.brand.primary, fontWeight: '600' }}>Have an account? Sign in</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
