import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../../lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const tab = (title: string, icon: IconName, iconActive: IconName) => ({
  title,
  tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => <Ionicons name={focused ? iconActive : icon} size={24} color={color} />,
});

export default function CustomerTabs() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '700' },
        tabBarStyle: {
          backgroundColor: colors.bg,
          borderTopWidth: 0,
          height: 68,
          paddingTop: 6,
          paddingBottom: 8,
          boxShadow: `0px -6px 14px ${colors.shade}`,
        },
      }}
    >
      <Tabs.Screen name="home" options={tab('Home', 'home-outline', 'home')} />
      <Tabs.Screen name="search" options={tab('Search', 'search-outline', 'search')} />
      <Tabs.Screen name="map" options={tab('Nearby', 'map-outline', 'map')} />
      <Tabs.Screen name="activity" options={tab('Activity', 'ticket-outline', 'ticket')} />
      <Tabs.Screen name="profile" options={tab('Profile', 'person-outline', 'person')} />
    </Tabs>
  );
}
