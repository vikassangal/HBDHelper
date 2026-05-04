import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View, Image, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { colors, radii, spacing } from '../../src/theme/tokens';
import { useAuth } from '../../src/store/authStore';
import { toast } from '../../src/store/toastStore';
import { formatApiError } from '../../src/api/client';

const EMERGENT_AUTH_URL = 'https://auth.emergentagent.com/';

export default function Login() {
  const [email, setEmail] = useState('admin@hdbhelper.com');
  const [password, setPassword] = useState('Admin@123');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const loginEmail = useAuth((s) => s.loginEmail);
  const loginWithGoogleSession = useAuth((s) => s.loginWithGoogleSession);

  const validate = () => {
    const e: typeof errors = {};
    if (!email.includes('@')) e.email = 'Enter a valid email';
    if (password.length < 6) e.password = 'Min 6 characters';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onSubmit = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await loginEmail(email.trim().toLowerCase(), password);
      toast.success('Welcome back!');
    } catch (err) {
      toast.error(formatApiError(err).message);
    } finally { setLoading(false); }
  };

  const onGoogle = async () => {
    setGoogleLoading(true);
    try {
      // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
      // For mobile we open a browser; on web we use window.location.origin.
      const baseRedirect = Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.location.origin
        : (process.env.EXPO_PUBLIC_BACKEND_URL || '');
      const redirect = `${baseRedirect}/auth-callback`;
      const url = `${EMERGENT_AUTH_URL}?redirect=${encodeURIComponent(redirect)}`;

      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined') window.location.href = url;
        return;
      }
      const result = await WebBrowser.openAuthSessionAsync(url, redirect);
      if (result.type === 'success' && result.url) {
        const hash = result.url.split('#')[1] || '';
        const params = new URLSearchParams(hash);
        const sid = params.get('session_id');
        if (sid) {
          await loginWithGoogleSession(sid);
          toast.success('Signed in with Google');
        } else {
          toast.error('Google login: no session_id returned');
        }
      }
    } catch (err) {
      toast.error(formatApiError(err).message);
    } finally { setGoogleLoading(false); }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <View style={styles.logo}><Feather name="grid" size={28} color="#FFFFFF" /></View>
            <Text style={styles.brandTitle}>HDB Helper</Text>
            <Text style={styles.brandSub}>Customer & order management, on the go</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.h1}>Sign in</Text>
            <Text style={styles.subtle}>Use your work email or continue with Google</Text>

            <View style={{ marginTop: spacing.xl }}>
              <Input
                label="Email"
                value={email}
                onChangeText={setEmail}
                placeholder="you@work.com"
                keyboardType="email-address"
                autoCapitalize="none"
                error={errors.email}
                testID="login-email"
              />
              <Input
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                secureTextEntry
                error={errors.password}
                testID="login-password"
              />
              <Button title="Sign in" onPress={onSubmit} loading={loading} testID="login-submit" fullWidth />
            </View>

            <View style={styles.divider}><View style={styles.line} /><Text style={styles.dividerTxt}>or</Text><View style={styles.line} /></View>

            <Button title="Continue with Google" icon="chrome" onPress={onGoogle} loading={googleLoading} variant="secondary" testID="login-google" fullWidth />

            <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl }}>
              <Text style={styles.subtle}>New here? </Text>
              <TouchableOpacity onPress={() => router.push('/(auth)/register')} testID="goto-register">
                <Text style={[styles.subtle, { color: colors.brand.primary, fontWeight: '600' }]}>Create account</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background.secondary },
  content: { flexGrow: 1, padding: spacing.lg, justifyContent: 'center' },
  brand: { alignItems: 'flex-start', marginBottom: spacing.xl },
  logo: { width: 56, height: 56, borderRadius: radii.lg, backgroundColor: colors.brand.primary, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  brandTitle: { fontSize: 28, fontWeight: '700', color: colors.text.primary, letterSpacing: -0.5 },
  brandSub: { fontSize: 14, color: colors.text.secondary, marginTop: 4 },
  card: { backgroundColor: '#FFFFFF', borderRadius: radii.xl, padding: spacing.xl, borderWidth: 1, borderColor: colors.border.default },
  h1: { fontSize: 22, fontWeight: '700', color: colors.text.primary, marginBottom: 4 },
  subtle: { fontSize: 13, color: colors.text.secondary },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: spacing.lg, gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: colors.border.default },
  dividerTxt: { fontSize: 12, color: colors.text.tertiary, textTransform: 'uppercase', letterSpacing: 1 },
});
