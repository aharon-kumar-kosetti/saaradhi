import { Ionicons } from '@expo/vector-icons';
import { Component, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/primary-button';
import { Colors, Spacing, Type } from '@/constants/tokens';
import { useSettings } from '@/lib/settings-context';

interface Props {
  children: ReactNode;
  title: string;
  body: string;
  retryLabel: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
}

/**
 * Catches render errors so a broken screen shows a friendly retry instead of a blank app.
 * Only the error name is logged: messages can include notice text.
 */
class Boundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    if (__DEV__) console.warn('[error-boundary]', error?.name ?? 'Error');
  }

  private reset = () => {
    try {
      this.props.onReset?.();
    } catch {
      // Never let recovery cleanup throw a second render error.
    }
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <Ionicons name="alert-circle-outline" size={48} color={Colors.muted} />
          <Text style={styles.title}>{this.props.title}</Text>
          <Text style={styles.body}>{this.props.body}</Text>
          <PrimaryButton label={this.props.retryLabel} icon="refresh-outline" onPress={this.reset} />
        </View>
      </SafeAreaView>
    );
  }
}

export function ErrorBoundary({
  children,
  onReset,
}: {
  children: ReactNode;
  onReset?: () => void;
}) {
  const { t } = useSettings();
  return (
    <Boundary
      title={t('crash.title')}
      body={t('crash.body')}
      retryLabel={t('crash.retry')}
      onReset={onReset}
    >
      {children}
    </Boundary>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    flex: 1,
    padding: Spacing.xl,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  title: {
    fontSize: Type.heading,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
  },
  body: {
    fontSize: Type.body,
    lineHeight: Type.bodyLineHeight,
    color: Colors.muted,
    textAlign: 'center',
  },
});
