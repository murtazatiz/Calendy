import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_600SemiBold } from "@expo-google-fonts/dm-sans/600SemiBold";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { Newsreader_500Medium } from "@expo-google-fonts/newsreader/500Medium";
import { Newsreader_500Medium_Italic } from "@expo-google-fonts/newsreader/500Medium_Italic";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SessionProvider, useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    Newsreader_500Medium,
    Newsreader_500Medium_Italic,
  });
  return (
    <SessionProvider>
      <Navigator fontsLoaded={fontsLoaded} />
    </SessionProvider>
  );
}

/** Each screen is only reachable in the right state; Expo Router redirects otherwise. */
function Navigator({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { state } = useSession();
  const { c } = useTheme();
  const ready = fontsLoaded && state.status !== "loading";

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.page } }}>
        <Stack.Protected guard={state.status === "signed-out"}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={state.status === "needs-profile"}>
          <Stack.Screen name="welcome" />
        </Stack.Protected>
        <Stack.Protected guard={state.status === "offline"}>
          <Stack.Screen name="offline" />
        </Stack.Protected>
        <Stack.Protected guard={state.status === "ready"}>
          <Stack.Screen name="index" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
