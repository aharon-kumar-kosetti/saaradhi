import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/primary-button';
import { Colors, Radius, Spacing, Type } from '@/constants/tokens';
import type { TKey } from '@/i18n/translations';
import { ApiError } from '@/lib/api';
import { fetchLinkedElderly } from '@/lib/auth';
import { useAuth } from '@/lib/api-auth-context';
import { useSettings } from '@/lib/settings-context';
import type { LinkedElderly, Role } from '@/types/auth';

const ROLE_KEYS: Record<Role, TKey> = {
  elderly_user: 'account.role.elderly_user',
  family_helper: 'account.role.family_helper',
  admin: 'account.role.admin',
};

const CAP_KEYS: Record<Role, TKey> = {
  elderly_user: 'account.cap.elderly_user',
  family_helper: 'account.cap.family_helper',
  admin: 'account.cap.admin',
};

function errorKey(error: unknown): TKey {
  if (error instanceof ApiError) {
    if (error.code === 'invalid_credentials') return 'account.errInvalid';
    if (error.code === 'rate_limited') return 'account.errRate';
    if (error.code === 'auth_not_configured') return 'account.errNotReady';
    if (error.code === 'offline') return 'account.errOffline';
  }
  return 'account.errGeneric';
}

export default function LoginScreen() {
  const { t } = useSettings();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const isAdminMode = mode === 'admin';
  const { user, loading, signIn, signOut } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TKey | null>(null);
  const [elderly, setElderly] = useState<LinkedElderly[] | null>(null);

  // A family helper (and admin) gets the linked elderly summary from a role-guarded endpoint.
  const loadElderly = useCallback(() => {
    if (!user || user.role === 'elderly_user') {
      setElderly(null);
      return;
    }
    fetchLinkedElderly()
      .then((result) => setElderly(result.elderly))
      .catch(() => setElderly(null));
  }, [user]);

  useEffect(() => {
    loadElderly();
  }, [loadElderly]);

  const onSignIn = async () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const signedIn = await signIn(email.trim(), password);
      setPassword('');
      if (isAdminMode) {
        if (signedIn.role !== 'admin') {
          await signOut();
          Alert.alert('Access denied', 'Admin role is required to access the Admin Dashboard.');
          return;
        }
        router.replace('/admin/review');
        return;
      }
      router.replace('/home');
    } catch (caught) {
      setError(errorKey(caught));
    } finally {
      setBusy(false);
    }
  };

  const onSignOut = async () => {
    await signOut();
    setElderly(null);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={() => router.back()}
          style={styles.back}
        >
          <Ionicons name="arrow-back" size={22} color={Colors.primary} />
          <Text style={styles.backLabel}>{t('common.back')}</Text>
        </Pressable>

        <Text style={styles.title}>{t('account.title')}</Text>

        {loading ? (
          <ActivityIndicator color={Colors.primary} />
        ) : user ? (
          <>
            <View style={styles.card}>
              <Text style={styles.name}>{user.name}</Text>
              <Text style={styles.rowValue}>
                {t('account.role')}: {t(ROLE_KEYS[user.role])}
              </Text>
              <Text style={styles.rowValue}>{user.email}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t('account.canTitle')}</Text>
              <Text style={styles.cardBody}>{t(CAP_KEYS[user.role])}</Text>
            </View>

            {user.role !== 'elderly_user' ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{t('account.linkedTitle')}</Text>
                {elderly === null ? (
                  <Text style={styles.rowValue}>{t('account.errGeneric')}</Text>
                ) : elderly.length === 0 ? (
                  <Text style={styles.cardBody}>{t('account.noLinked')}</Text>
                ) : (
                  elderly.map((person) => (
                    <View key={person.id} style={styles.elderlyRow}>
                      <Text style={styles.name}>{person.name}</Text>
                      <Text style={styles.cardTitle}>{t('account.recent')}</Text>
                      {person.recent_activity.length === 0 ? (
                        <Text style={styles.cardBody}>{t('account.noActivity')}</Text>
                      ) : (
                        person.recent_activity.slice(0, 5).map((item, index) => (
                          <Text key={`${item.at}-${index}`} style={styles.cardBody}>
                            {new Date(item.at).toLocaleString()} · {item.action}
                          </Text>
                        ))
                      )}
                    </View>
                  ))
                )}
              </View>
            ) : null}

            {user.role === 'admin' ? (
              <>
                <PrimaryButton
                  label="Admin Review Queue"
                  icon="shield-checkmark-outline"
                  onPress={() => router.push('/admin/review')}
                />
                <PrimaryButton
                  label={t('account.audit')}
                  icon="document-text-outline"
                  variant="secondary"
                  onPress={() => router.push('/audit')}
                />
              </>
            ) : null}

            <PrimaryButton label={t('account.signOut')} icon="log-out-outline" variant="secondary" onPress={onSignOut} />
          </>
        ) : (
          <>
            <Text style={styles.rowValue}>{t('account.signedOut')}</Text>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>{t('account.email')}</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                placeholder={t('account.email')}
                placeholderTextColor={Colors.muted}
                accessibilityLabel={t('account.email')}
                style={styles.input}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>{t('account.password')}</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                placeholder={t('account.password')}
                placeholderTextColor={Colors.muted}
                accessibilityLabel={t('account.password')}
                style={styles.input}
              />
            </View>

            {error ? <Text style={styles.errorText}>{t(error)}</Text> : null}

            <PrimaryButton
              label={busy ? t('account.signingIn') : t('account.signIn')}
              icon="log-in-outline"
              onPress={() => {
                void onSignIn();
              }}
            />

            <Text style={styles.note}>{t('account.privacy')}</Text>
          </>
        )}

        <Text style={styles.note}>{t('disclaimer')}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: Type.touchTarget,
    alignSelf: 'flex-start',
  },
  backLabel: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.primary,
  },
  title: {
    fontSize: Type.heading,
    fontWeight: '700',
    color: Colors.text,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  cardTitle: {
    fontSize: Type.body,
    fontWeight: '700',
    color: Colors.text,
  },
  cardBody: {
    fontSize: Type.body,
    lineHeight: 26,
    color: Colors.text,
  },
  name: {
    fontSize: Type.body,
    fontWeight: '700',
    color: Colors.text,
  },
  rowValue: {
    fontSize: Type.small,
    color: Colors.muted,
  },
  elderlyRow: {
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
  },
  field: {
    gap: Spacing.xs,
  },
  fieldLabel: {
    fontSize: Type.small,
    fontWeight: '600',
    color: Colors.text,
  },
  input: {
    minHeight: Type.primaryButtonHeight,
    borderWidth: 1,
    borderColor: '#C9CFDA',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    fontSize: Type.body,
    color: Colors.text,
    backgroundColor: Colors.background,
  },
  errorText: {
    fontSize: Type.body,
    color: '#D32F2F',
  },
  note: {
    fontSize: Type.small,
    lineHeight: 22,
    color: Colors.muted,
  },
});
