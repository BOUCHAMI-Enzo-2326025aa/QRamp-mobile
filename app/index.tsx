import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "../context/AuthContext";

export default function Index() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#FF6600" />
      </View>
    );
  }

  // Si connecté -> va dans le dossier (tabs) qui ouvrira (tabs)/index.tsx
  if (user) {
    return <Redirect href="/(tabs)" />;
  }

  // Si non connecté -> va sur la page login.tsx
  return <Redirect href="/login" />;
}
