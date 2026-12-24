import React, { useEffect, useRef } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../lib/auth';
import { routeForNotification } from '../lib/pushRoute';
import { colors } from '../lib/theme';

// Sends people to the right area for their sign-in state and role.
// This only decides which screens are shown. The backend enforces permissions on every request.
function Gate() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const group = segments[0] as string | undefined;
    if (!user) {
      if (group !== '(auth)' && group !== 'welcome') router.replace('/welcome');
      return;
    }
    const target = user.role === 'provider' ? '(provider)' : '(customer)';
    if (group !== target) {
      router.replace(user.role === 'provider' ? '/(provider)/(tabs)/dashboard' : '/(customer)/(tabs)/home');
    }
  }, [user, loading, segments, router]);

  // Opens the right screen when a push notification is tapped, including when it launched the app.
  const lastResponse = Notifications.useLastNotificationResponse();
  const handledId = useRef<string | null>(null);
  useEffect(() => {
    if (loading || !user || !lastResponse) return;
    const id = lastResponse.notification.request.identifier;
    if (handledId.current === id) return;
    handledId.current = id;
    const route = routeForNotification(lastResponse.notification.request.content.data, user.role);
    if (route) router.push(route as never);
  }, [lastResponse, user, loading, router]);

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade' }} />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
