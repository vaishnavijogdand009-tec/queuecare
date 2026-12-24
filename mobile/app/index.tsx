import React from 'react';
import { View } from 'react-native';
import { Loading } from '../components/states';
import { colors } from '../lib/theme';

// Brief holding screen while the session is restored. The root layout redirects from here.
export default function Index() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
      <Loading label="Starting QueueCare" />
    </View>
  );
}
