import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GoogleLogo } from '@/components/google-logo';
import { PrimaryButton } from '@/components/primary-button';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import type { TKey } from '@/i18n/translations';
import { useAuth } from '@/lib/auth-context';
import { authErrorKey } from '@/lib/auth-errors';
import { signInWithGoogle } from '@/lib/google-auth';
import { useSettings } from '@/lib/settings-context';
import {
  signInWithUsername,
  signUpWithUsername,
} from '@/lib/username-auth';

type Mode = 'signin' | 'signup';

export default function SignInScreen() {
  const { t, language, setGuestMode } = useSettings();
  const { session, configured } = useAuth();
  const { google } = useLocalSearchParams<{ google?: string }>();

  const [mode, setMode] = useState<Mode>('signin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<TKey | null>(google === 'failed' ? 'auth.googleFailed' : null);

  useEffect(() => {
    if (session) router.replace('/home');
  }, [session]);

  const toggleMode = (newMode: Mode) => {
    setMode(newMode);
    setError(null);
  };

  const handleSubmit = async () => {
    if (busy) return;
    setError(null);

    if (!configured) {
      setError('auth.notConfigured');
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setError('auth.passwordsDoNotMatch');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signin') {
        await signInWithUsername(username, password);
      } else {
        await signUpWithUsername(username, password, language);
      }
      await setGuestMode(false);
      router.replace('/home');
    } catch (err: unknown) {
      const stage = mode === 'signin' ? 'username_signin' : 'username_signup';
      setError(authErrorKey(err, stage));
    } finally {
      setBusy(false);
    }
  };

  const continueWithGoogle = async () => {
    if (googleBusy || busy) return;
    setError(null);
    if (!configured) {
      setError('auth.notConfigured');
      return;
    }
    setGoogleBusy(true);
    try {
      const result = await signInWithGoogle();
      if (result.ok) {
        await setGuestMode(false);
        router.replace('/home');
        return;
      }
      if (result.reason === 'cancelled') setError('auth.googleCancelled');
      else if (result.reason === 'unavailable') setError('auth.googleNeedsBuild');
      else if (result.reason === 'not_configured') setError('auth.notConfigured');
      else setError('auth.googleFailed');
    } finally {
      setGoogleBusy(false);
    }
  };

  const openPhone = () => {
    if (busy || googleBusy) return;
    setError(null);
    if (!configured) {
      setError('auth.notConfigured');
      return;
    }
    router.push('/phone');
  };

  const continueAsGuest = async () => {
    await setGuestMode(true);
    router.replace('/home');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {/* Brand Header */}
          <View style={styles.brand}>
            <View style={styles.mark}>
              <Ionicons name="shield-checkmark" size={34} color={Colors.background} />
            </View>
            <Text style={styles.appName}>{t('app.name')}</Text>
            <Text style={styles.title}>
              {mode === 'signin' ? t('auth.welcomeBack') : t('auth.createAccount')}
            </Text>
            <Text style={styles.subtitle}>
              {mode === 'signin'
                ? t('auth.signInSubtitle')
                : t('auth.createAccountSubtitle')}
            </Text>
          </View>

          {/* Mode Selector Tabs */}
          <View style={styles.tabContainer}>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === 'signin' }}
              onPress={() => toggleMode('signin')}
              style={[styles.tab, mode === 'signin' && styles.tabActive]}
            >
              <Text style={[styles.tabLabel, mode === 'signin' && styles.tabLabelActive]}>
                {t('auth.signIn')}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === 'signup' }}
              onPress={() => toggleMode('signup')}
              style={[styles.tab, mode === 'signup' && styles.tabActive]}
            >
              <Text style={[styles.tabLabel, mode === 'signup' && styles.tabLabelActive]}>
                {t('auth.createAccount')}
              </Text>
            </Pressable>
          </View>

          {/* Form Fields */}
          <View style={styles.form}>
            {/* Username Input */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{t('auth.username')}</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="person-outline"
                  size={20}
                  color={Colors.muted}
                  style={styles.inputIcon}
                />
                <TextInput
                  accessibilityLabel={t('auth.username')}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder={t('auth.usernamePlaceholder')}
                  placeholderTextColor={Colors.muted}
                  style={styles.input}
                  value={username}
                  onChangeText={setUsername}
                />
              </View>
            </View>

            {/* Password Input */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{t('auth.password')}</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="lock-closed-outline"
                  size={20}
                  color={Colors.muted}
                  style={styles.inputIcon}
                />
                <TextInput
                  accessibilityLabel={t('auth.password')}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder={t('auth.passwordPlaceholder')}
                  placeholderTextColor={Colors.muted}
                  secureTextEntry={!showPassword}
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Toggle password visibility"
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeButton}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={Colors.muted}
                  />
                </Pressable>
              </View>
            </View>

            {/* Confirm Password Input (Sign Up Mode Only) */}
            {mode === 'signup' && (
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{t('auth.confirmPassword')}</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="lock-closed-outline"
                    size={20}
                    color={Colors.muted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    accessibilityLabel={t('auth.confirmPassword')}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder={t('auth.confirmPasswordPlaceholder')}
                    placeholderTextColor={Colors.muted}
                    secureTextEntry={!showConfirmPassword}
                    style={styles.input}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Toggle confirm password visibility"
                    onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                    style={styles.eyeButton}
                  >
                    <Ionicons
                      name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={Colors.muted}
                    />
                  </Pressable>
                </View>
              </View>
            )}

            {/* Form Error Notice */}
            {error ? (
              <Text style={styles.error} accessibilityRole="alert">
                {t(error)}
              </Text>
            ) : null}

            {/* Primary Submit Button */}
            <PrimaryButton
              busy={busy}
              disabled={busy || !username.trim() || !password || (mode === 'signup' && !confirmPassword)}
              icon={mode === 'signin' ? 'log-in-outline' : 'person-add-outline'}
              label={mode === 'signin' ? t('auth.signIn') : t('auth.createAccount')}
              onPress={() => void handleSubmit()}
            />

            {/* Mode Switch Prompt */}
            <View style={styles.switchPromptContainer}>
              <Text style={styles.promptText}>
                {mode === 'signin' ? t('auth.noAccountPrompt') : t('auth.hasAccountPrompt')}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => toggleMode(mode === 'signin' ? 'signup' : 'signin')}
              >
                <Text style={styles.promptLink}>
                  {mode === 'signin' ? t('auth.createAccount') : t('auth.signIn')}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Alternative Auth Methods */}
          <View style={styles.actions}>
            <View style={styles.divider}>
              <View style={styles.rule} />
              <Text style={styles.orText}>{t('auth.or')}</Text>
              <View style={styles.rule} />
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('auth.google')}
              accessibilityState={{ disabled: googleBusy || busy }}
              disabled={googleBusy || busy}
              onPress={() => void continueWithGoogle()}
              style={({ pressed }) => [
                styles.googleButton,
                googleBusy && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              {googleBusy ? (
                <ActivityIndicator color={Colors.muted} />
              ) : (
                <View style={styles.googleContent}>
                  <GoogleLogo size={22} />
                  <Text style={styles.googleLabel}>{t('auth.google')}</Text>
                </View>
              )}
            </Pressable>

            <PrimaryButton
              disabled={googleBusy || busy}
              icon="call-outline"
              label={t('auth.phone')}
              onPress={openPhone}
              variant="secondary"
            />

            {!configured ? <Text style={styles.hint}>{t('auth.notConfigured')}</Text> : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('auth.guest')}
              onPress={() => void continueAsGuest()}
              style={({ pressed }) => [styles.guestButton, pressed && styles.pressed]}
            >
              <Text style={styles.guestLabel}>{t('auth.guest')}</Text>
            </Pressable>
            <Text style={styles.hint}>{t('auth.guestNote')}</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Admin Login"
            onPress={() => router.push('/login?mode=admin')}
            style={({ pressed }) => [styles.adminButton, pressed && styles.pressed]}
          >
            <Text style={styles.adminLabel}>Admin Login</Text>
          </Pressable>

          <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    padding: Spacing.xl,
    gap: Spacing.xl,
    flexGrow: 1,
    justifyContent: 'center',
  },
  brand: {
    gap: Spacing.sm,
    alignItems: 'center',
  },
  mark: {
    width: 64,
    height: 64,
    borderRadius: Radius.lg,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  appName: {
    fontSize: Type.heading,
    fontWeight: '700',
    color: Colors.primary,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: Type.small,
    lineHeight: 24,
    color: Colors.muted,
    textAlign: 'center',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.xs,
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.sm,
    minHeight: Type.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
  },
  tabActive: {
    backgroundColor: Colors.background,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabLabel: {
    fontSize: Type.small,
    fontWeight: '600',
    color: Colors.muted,
  },
  tabLabelActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  form: {
    gap: Spacing.lg,
  },
  fieldGroup: {
    gap: Spacing.xs,
  },
  label: {
    fontSize: Type.small,
    fontWeight: '600',
    color: Colors.text,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#E3E6ED',
    minHeight: Type.touchTarget,
    paddingHorizontal: Spacing.md,
  },
  inputIcon: {
    marginRight: Spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: Type.body,
    color: Colors.text,
    minHeight: Type.touchTarget,
  },
  eyeButton: {
    padding: Spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  switchPromptContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  promptText: {
    fontSize: Type.small,
    color: Colors.muted,
  },
  promptLink: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.primary,
  },
  actions: {
    gap: Spacing.md,
  },
  googleButton: {
    minHeight: Type.primaryButtonHeight,
    borderRadius: Radius.lg,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DADCE0',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  googleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  googleLabel: {
    fontSize: Type.body,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  rule: {
    flex: 1,
    height: 1,
    backgroundColor: '#E3E6ED',
  },
  orText: {
    fontSize: Type.small,
    color: Colors.muted,
  },
  guestButton: {
    minHeight: Type.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
  },
  guestLabel: {
    fontSize: Type.body,
    fontWeight: '700',
    color: Colors.primary,
  },
  adminButton: {
    minHeight: Type.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
  },
  adminLabel: {
    fontSize: Type.small,
    fontWeight: '600',
    color: Colors.muted,
  },
  hint: {
    fontSize: Type.small,
    lineHeight: 22,
    color: Colors.muted,
    textAlign: 'center',
  },
  error: {
    fontSize: Type.small,
    lineHeight: 22,
    color: '#D32F2F',
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.85,
  },
  disclaimer: {
    fontSize: Type.small,
    color: Colors.muted,
    textAlign: 'center',
  },
});
