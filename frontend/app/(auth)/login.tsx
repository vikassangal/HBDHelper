import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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

type Mode = 'password' | 'pin';

export default function Login() {
  const [mode, setMode] = useState<Mode>('password');
  const [email, setEmail] = useState('sangalvikas@yahoo.in');
  const [password, setPassword] = useState('123456');
  const [identifier, setIdentifier] = useState('sangalvikas@yahoo.in');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const loginEmail = useAuth((s) => s.loginEmail);
  const loginPin = useAuth((s) => s.loginPin);
  const loginWithGoogleSession = useAuth((s) => s.loginWithGoogleSession);

  const submit = async () => {
    setErrors({});
    setLoading(true);
    try {
      if (mode === 'password') {
        if (!email.includes('@')) { setErrors({ email: 'Enter a valid email' }); return; }
        if (password.length < 6) { setErrors({ password: 'Min 6 characters' }); return; }
        await loginEmail(email.trim().toLowerCase(), password);
      } else {
        if (!identifier.trim()) { setErrors({ identifier: 'Enter email or mobile' }); return; }
        if (pin.length < 4) { setErrors({ pin: 'PIN is 4–6 digits' }); return; }
        await loginPin(identifier.trim(), pin);
      }
      toast.success('Welcome back!');
    } catch (err) {
      toast.error(formatApiError(err).message);
    } finally { setLoading(false); }
  };

  const onGoogle = async () => {
    setGoogleLoading(true);
    try {
      const baseRedirect = Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.location.origin
        : (process.env.EXPO_PUBLIC_BACKEND_URL || '');
      const redirect = `${baseRedirect}/auth-callback`;
      const url = `${EMERGENT_AUTH_URL}?redirect=${encodeURIComponent(redirect)}`;
      if (Platform.OS === 'web') { if (typeof window !== 'undefined') window.location.href = url; return; }
      const result = await WebBrowser.openAuthSessionAsync(url, redirect);
      if (result.type === 'success' && result.url) {
        const hash = result.url.split('#')[1] || '';
        const params = new URLSearchParams(hash);
        const sid = params.get('session_id');
        if (sid) { await loginWithGoogleSession(sid); toast.success('Signed in with Google'); }
        else toast.error('Google login: no session_id returned');
      }
    } catch (err) { toast.error(formatApiError(err).message); }
    finally { setGoogleLoading(false); }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top','bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <View style={styles.logo}><Feather name="grid" size={28} color="#FFFFFF" /></View>
            <Text style={styles.brandTitle}>HDB Helper</Text>
            <Text style={styles.brandSub}>Customer & order management, on the go</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.h1}>Sign in</Text>
            <Text style={styles.subtle}>Choose how you want to sign in</Text>

            <View style={styles.segment} testID="login-mode-switch">
              <TouchableOpacity onPress={() => setMode('password')} style={[styles.segItem, mode === 'password' && styles.segItemActive]} testID="mode-password">
                <Feather name="lock" size={14} color={mode === 'password' ? '#FFF' : colors.text.secondary} />
                <Text style={[styles.segTxt, mode === 'password' && styles.segTxtActive]}>Password</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setMode('pin')} style={[styles.segItem, mode === 'pin' && styles.segItemActive]} testID="mode-pin">
                <Feather name="hash" size={14} color={mode === 'pin' ? '#FFF' : colors.text.secondary} />
                <Text style={[styles.segTxt, mode === 'pin' && styles.segTxtActive]}>PIN</Text>
              </TouchableOpacity>
            </View>

            {mode === 'password' ? (
              <View style={{ marginTop: spacing.lg }}>
                <Input label="Email" value={email} onChangeText={setEmail} placeholder="you@work.com" keyboardType="email-address" autoCapitalize="none" error={errors.email} testID="login-email" />
                <Input label="Password" value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry error={errors.password} testID="login-password" />
              </View>
            ) : (
              <View style={{ marginTop: spacing.lg }}>
                <Input label="Email or Mobile" value={identifier} onChangeText={setIdentifier} placeholder="you@work.com or +65 9123 4567" autoCapitalize="none" error={errors.identifier} testID="login-identifier" />
                <Input label="PIN" value={pin} onChangeText={(v) => setPin(v.replace(/[^0-9]/g, '').slice(0, 6))} placeholder="4–6 digit PIN" secureTextEntry keyboardType="number-pad" maxLength={6} error={errors.pin} testID="login-pin" />
              </View>
            )}

            <Button title="Sign in" onPress={submit} loading={loading} testID="login-submit" fullWidth />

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
  segment: { flexDirection: 'row', backgroundColor: colors.background.tertiary, borderRadius: radii.md, padding: 4, marginTop: spacing.lg },
  segItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: radii.sm, gap: 6 },
  segItemActive: { backgroundColor: colors.brand.primary },
  segTxt: { fontSize: 13, fontWeight: '600', color: colors.text.secondary },
  segTxtActive: { color: '#FFFFFF' },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: spacing.lg, gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: colors.border.default },
  dividerTxt: { fontSize: 12, color: colors.text.tertiary, textTransform: 'uppercase', letterSpacing: 1 },
});
