import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../../lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const tab = (title: string, icon: IconName, iconActive: IconName) => ({
  title,
  tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => <Ionicons name={focused ? iconActive : icon} size={24} color={color} />,
});

export default function ProviderTabs() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarStyle: { backgroundColor: colors.bg, borderTopWidth: 0, height: 68, paddingTop: 6, paddingBottom: 8, boxShadow: `0px -6px 14px ${colors.shade}` },
      }}
    >
      <Tabs.Screen name="dashboard" options={tab('Dashboard', 'grid-outline', 'grid')} />
      <Tabs.Screen name="queue" options={tab('Queue', 'people-outline', 'people')} />
      <Tabs.Screen name="services" options={tab('Services', 'list-outline', 'list')} />
      <Tabs.Screen name="appointments" options={tab('Slots', 'calendar-outline', 'calendar')} />
      <Tabs.Screen name="settings" options={tab('Settings', 'settings-outline', 'settings')} />
    </Tabs>
  );
}
