import React from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors, font, space } from '../lib/theme';
import { IconButton } from './neu';

interface ScreenProps {
  title?: string;
  subtitle?: string;
  back?: boolean;
  right?: React.ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  footer?: React.ReactNode;
  children?: React.ReactNode;
  noPadding?: boolean;
}

export function Screen({ title, subtitle, back, right, scroll = true, refreshing, onRefresh, footer, children, noPadding }: ScreenProps) {
  const router = useRouter();
  const header =
    title || back || right ? (
      <View style={styles.header}>
        {back ? <IconButton icon="chevron-back" label="Go back" onPress={() => router.back()} /> : null}
        <View style={{ flex: 1 }}>
          {title ? (
            <Text style={font.title} numberOfLines={2} accessibilityRole="header">
              {title}
            </Text>
          ) : null}
          {subtitle ? <Text style={[font.muted, { marginTop: 2 }]}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
    ) : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[styles.content, noPadding && { paddingHorizontal: 0 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined}
          >
            {header}
            {children}
          </ScrollView>
        ) : (
          <View style={[{ flex: 1 }, styles.content, { paddingBottom: 0 }]}>
            {header}
            {children}
          </View>
        )}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  // Generous padding keeps neumorphic shadows from being clipped at the screen edge.
  content: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: 48 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xl },
  footer: { paddingHorizontal: space.xl, paddingVertical: space.lg, backgroundColor: colors.bg },
});
