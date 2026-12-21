import { Stack } from 'expo-router';

import { SPLASH_BG } from '@/features/auth/components/LaunchIntro';

export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: SPLASH_BG } }} />;
}
