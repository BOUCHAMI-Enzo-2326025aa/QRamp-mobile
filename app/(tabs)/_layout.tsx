import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Tabs, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth } from "../../context/AuthContext";

export default function TabsLayout() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const { user, isLoading } = useAuth();

  // role admin requis pour accéder à l'onglet "Admin"
  const role = (user?.role || "").toLowerCase();
  const canAccessAdmin = role === "admin";

  const handleLogout = async () => {
    const performLogout = async () => {
      try {
        if (Platform.OS === "web") {
          await AsyncStorage.multiRemove(["userInfo", "keycloak_access_token"]);
        } else {
          await AsyncStorage.removeItem("userInfo");
          await SecureStore.deleteItemAsync("keycloak_access_token");
        }
        router.replace("/login");
      } catch (e) {
        console.error("Erreur lors de la deconnexion", e);
      }
    };

    if (Platform.OS === "web") {
      if (window.confirm("Voulez-vous vraiment vous déconnecter ?")) {
        performLogout();
      }
    } else {
      Alert.alert("Déconnexion", "Voulez-vous vraiment vous déconnecter ?", [
        { text: "Annuler", style: "cancel" },
        {
          text: "Oui",
          style: "destructive",
          onPress: performLogout,
        },
      ]);
    }
  };

  // La fonction pour basculer la langue
  const toggleLanguage = () => {
    const nextLang = i18n.language === "fr" ? "en" : "fr";
    i18n.changeLanguage(nextLang);
  };

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#007AFF",
        headerRight: () => (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginRight: 15,
              gap: 20,
            }}
          >
            {/* 1. Bouton de traduction (drapeau) */}
            <TouchableOpacity
              style={styles.langButton}
              onPress={toggleLanguage}
              activeOpacity={0.7} // Rend le bouton légèrement transparent quand on appuie dessus
            >
              <View style={styles.langButtonContent}>
                <Text style={styles.langIcon}>
                  {i18n.language === "fr" ? "🇬🇧" : "🇫🇷"}
                </Text>
              </View>
            </TouchableOpacity>

            {/* 2. Bouton de déconnexion */}
            <TouchableOpacity onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={24} color="red" />
            </TouchableOpacity>
          </View>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          // J'ai ajouté la traduction pour le titre de l'onglet !
          title: i18n.language === "fr" ? "Accueil" : "Home",
          tabBarIcon: ({ focused }) => (
            <Image
              source={require("../../assets/images/iconAMP3.png")}
              style={{ width: 24, height: 24, opacity: focused ? 1 : 0.5 }}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="qrcodes"
        options={{
          title: "QR Codes",
          tabBarIcon: ({ color }) => (
            <Ionicons name="qr-code-outline" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="user"
        options={{
          title: i18n.language === "fr" ? "Administration" : "Admin",
          tabBarIcon: ({ color }) => (
            <Ionicons name="shield-checkmark-outline" size={24} color={color} />
          ),
          href: canAccessAdmin ? "/(tabs)/user" : null,
        }}
      />

      <Tabs.Screen name="explore" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  langButton: {
    backgroundColor: "#FFFFFF", // Fond blanc pur
    paddingVertical: 2, // Espace au-dessus et en-dessous
    paddingHorizontal: 15, // Espace sur les côtés
    borderRadius: 30, // Bords très arrondis (Style "Pilule")
    alignSelf: "center", // Centre le bouton horizontalement

    // Bordure très subtile pour bien le délimiter
    borderWidth: 1,
    borderColor: "#E5E7EB", // Gris très clair

    // Ombre pour iOS
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,

    // Ombre pour Android
    elevation: 2,
  },
  langButtonContent: {
    flexDirection: "row", // Aligne le drapeau et le texte à l'horizontale
    alignItems: "center", // Centre verticalement
    gap: 10, // Espace entre le drapeau et le texte
  },
  langIcon: {
    fontSize: 15,
    lineHeight: 25,
    includeFontPadding: false,
  },
});
