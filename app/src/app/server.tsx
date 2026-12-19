import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import {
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
import { currentApiBaseUrl, testApiUrl } from '@/lib/api';
import { normalizeApiUrl, saveStoredApiUrl } from '@/lib/api-config';
import { discoverApiUrl } from '@/lib/lan-discovery';
import { useSettings } from '@/lib/settings-context';

type Status = 'idle' | 'invalid' | 'ok' | 'failed' | 'notfound';

const STATUS_KEYS: Record<Exclude<Status, 'idle'>, TKey> = {
  invalid: 'server.invalid',
  ok: 'server.ok',
  failed: 'server.failed',
  notfound: 'server.notFound',
};

export default function ServerScreen() {
  const { t } = useSettings();
  const [url, setUrl] = useState(() => currentApiBaseUrl());
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [status, setStatus] = useState<Status>('idle');

  const discover = async () => {
    if (busy || scanning) return;
    setScanning(true);
    setStatus('idle');
    try {
      const found = await discoverApiUrl();
      if (found) {
        setUrl(found);
        await saveStoredApiUrl(found);
        const ok = await testApiUrl(found);
        setStatus(ok ? 'ok' : 'failed');
      } else {
        setStatus('notfound');
      }
    } catch {
      setStatus('notfound');
    } finally {
      setScanning(false);
    }
  };

  const save = async () => {
    if (busy) return;
    const clean = normalizeApiUrl(url);
    if (!clean) {
      setStatus('invalid');
      return;
    }
    setBusy(true);
    setStatus('idle');
    try {
      await saveStoredApiUrl(clean);
      setUrl(clean);
      const ok = await testApiUrl(clean);
      setStatus(ok ? 'ok' : 'failed');
    } catch {
      setStatus('invalid');
    } finally {
      setBusy(false);
    }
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

        <Text style={styles.title}>{t('server.title')}</Text>
        <Text style={styles.body}>{t('server.help')}</Text>

        <View style={styles.card}>
          <Text style={styles.label}>{t('server.current')}</Text>
          <Text selectable style={styles.current}>
            {currentApiBaseUrl()}
          </Text>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>{t('server.label')}</Text>
          <TextInput
            value={url}
            onChangeText={(text) => {
              setUrl(text);
              if (status !== 'idle') setStatus('idle');
            }}
            placeholder={t('server.placeholder')}
            placeholderTextColor={Colors.muted}
            accessibilityLabel={t('server.label')}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
            onSubmitEditing={() => void save()}
          />
        </View>

        {busy ? <Text style={styles.checking}>{t('server.saving')}</Text> : null}
        {status !== 'idle' ? (
          <Text style={status === 'ok' ? styles.ok : styles.error}>{t(STATUS_KEYS[status])}</Text>
        ) : null}

        <PrimaryButton
          label={t('server.save')}
          icon="link-outline"
          onPress={() => void save()}
          busy={busy}
          disabled={busy}
        />
        <PrimaryButton
          label={t('server.find')}
          icon="wifi-outline"
          variant="secondary"
          onPress={() => void discover()}
          disabled={busy || scanning}
        />
        {scanning ? <Text style={styles.checking}>{t('server.finding')}</Text> : null}
        <Text style={styles.note}>{t('server.keepOpen')}</Text>
      </ScrollView>
      <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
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
  body: {
    fontSize: Type.body,
    lineHeight: Type.bodyLineHeight,
    color: Colors.muted,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  field: {
    gap: Spacing.sm,
  },
  label: {
    fontSize: Type.small,
    fontWeight: '700',
    color: Colors.text,
  },
  current: {
    fontSize: Type.body,
    fontWeight: '600',
    color: Colors.primary,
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
  checking: {
    fontSize: Type.body,
    fontWeight: '600',
    color: Colors.muted,
  },
  ok: {
    fontSize: Type.body,
    fontWeight: '700',
    color: '#1B7F3A',
  },
  error: {
    fontSize: Type.small,
    lineHeight: 22,
    fontWeight: '600',
    color: '#D32F2F',
  },
  note: {
    fontSize: Type.small,
    lineHeight: 22,
    color: Colors.muted,
  },
  disclaimer: {
    fontSize: Type.small,
    color: Colors.muted,
    textAlign: 'center',
    padding: Spacing.lg,
  },
});
