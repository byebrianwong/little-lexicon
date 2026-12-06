import '../global.css';

import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { useAuthStore } from '@/features/auth/authStore';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { flushReviewQueue } from '@/features/offline/reviewQueue';
import { applyUpdateOnStartup } from '@/lib/updates';
import { syncAudioPack } from '@/lib/audioPack';
import { fontFaces } from '@/theme/fonts';
import { colors } from '@/theme/colors';

// Session, practice, speed round and summary cover the whole screen on a phone.
// On web, Expo Router draws any modal as a centred dialog at most 586 px tall
// (its iOS 26 default). A question and its answer panel need more than that, so
// they scrolled inside the box. On web these open as ordinary full-window pages
// instead. That also means a click outside the dialog can no longer close a
// session before its wrap-up (streak, achievements, summary) runs.
const fullScreen = {
  presentation: Platform.OS === 'web' ? 'card' : 'fullScreenModal',
} as const;

// Hold the splash screen until Newsreader is ready, so the first frame is set
// in the right type rather than flashing the system font. No-op on web.
SplashScreen.preventAutoHideAsync().catch((e) => {
  console.warn('Could not hold the splash screen while fonts load', e);
});

export default function RootLayout() {
  const init = useAuthStore((s) => s.init);
  const hydrateSettings = useSettingsStore((s) => s.hydrate);
  const [fontsLoaded, fontError] = useFonts(fontFaces);
  const fontsSettled = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (fontError) {
      // The app still works in the fallback serif, so carry on and say why.
      console.warn('Newsreader failed to load; using the fallback font', fontError);
    }
    if (fontsSettled) {
      SplashScreen.hideAsync().catch((e) => {
        console.warn('Could not hide the splash screen', e);
      });
    }
  }, [fontsSettled, fontError]);

  useEffect(() => {
    init();
    hydrateSettings();
    // Best-effort: flush any reviews queued while offline.
    flushReviewQueue().catch(() => {});
    // Apply a published OTA update straight away rather than on the next
    // launch. No-op in dev and on web; handles its own failures.
    applyUpdateOnStartup();
    // Download pronunciation clips for offline use, on Wi-Fi, once the first
    // screens and the update check have had a few seconds. No-op on web; logs
    // its own failures.
    const audioPack = setTimeout(() => void syncAudioPack(), 5000);
    return () => clearTimeout(audioPack);
  }, [init, hydrateSettings]);

  if (!fontsSettled) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <View className="flex-1 bg-paper">
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.paper },
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="onboarding" />
              <Stack.Screen name="(app)" />
              <Stack.Screen name="session" options={fullScreen} />
              <Stack.Screen name="practice" options={fullScreen} />
              <Stack.Screen name="speed" options={fullScreen} />
              <Stack.Screen name="summary" options={fullScreen} />
              <Stack.Screen name="word/[id]" options={fullScreen} />
            </Stack>
          </View>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
