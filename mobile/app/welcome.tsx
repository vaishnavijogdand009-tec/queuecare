import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Screen } from '../components/Screen';
import { NeuButton, NeuView } from '../components/neu';
import { colors, font, radius, space } from '../lib/theme';

export default function Welcome() {
  const router = useRouter();
  return (
    <Screen scroll={false}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <NeuView depth={12} radius={radius.pill} style={{ width: 168, height: 168, alignItems: 'center', justifyContent: 'center' }}>
          <NeuView variant="inset" depth={6} radius={radius.pill} style={{ width: 120, height: 120, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="ticket-outline" size={54} color={colors.primary} />
          </NeuView>
        </NeuView>
        <Text style={[font.title, { fontSize: 36, marginTop: space.xxl * 1.5 }]}>QueueCare</Text>
        <Text style={[font.body, { textAlign: 'center', marginTop: space.md, color: colors.textMuted, maxWidth: 300 }]}>
          Find nearby services, take a token or book a slot, and follow your place in the queue live.
        </Text>
      </View>
      <View style={{ paddingBottom: space.xl, gap: space.lg }}>
        <NeuButton title="Create an account" variant="primary" onPress={() => router.push('/(auth)/register')} />
        <NeuButton title="I already have an account" onPress={() => router.push('/(auth)/login')} />
      </View>
    </Screen>
  );
}
