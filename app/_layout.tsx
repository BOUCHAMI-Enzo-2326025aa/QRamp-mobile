import { Stack } from "expo-router";
import { AuthProvider } from "../context/AuthContext";
import "../i18n";

export default function RootLayout() {
  return (
    <AuthProvider>
      <Stack screenOptions={{ headerShown: false }}>
        {/* L'écran de login par défaut */}
        <Stack.Screen name="index" />
        {/* Le groupe d'onglets */}
        <Stack.Screen name="(tabs)" />
      </Stack>
    </AuthProvider>
  );
}
