import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  exchangeCodeAsync,
  makeRedirectUri,
  useAuthRequest,
  useAutoDiscovery,
} from "expo-auth-session";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { jwtDecode } from "jwt-decode";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth } from "../context/AuthContext";
import { db } from "../src/config/firebase";

if (Platform.OS === "web") {
  WebBrowser.maybeCompleteAuthSession();
}

const syncUserWithFirestore = async (userInfo: any) => {
  if (!userInfo || !userInfo.sub) return;
  try {
    const userRef = doc(db, "user", userInfo.sub);
    const userSnap = await getDoc(userRef);
    const now = new Date().toISOString();

    if (!userSnap.exists()) {
      await setDoc(userRef, {
        nom: userInfo.family_name || "",
        prenom: userInfo.given_name || "",
        email: userInfo.email || "",
        role: "consultant",
        matricule: null,
        derniere_connexion: now,
        created_at: now,
        updated_at: now,
      });
    } else {
      await updateDoc(userRef, {
        derniere_connexion: now,
        updated_at: now,
      });
    }
  } catch (error) {
    console.error("❌ Erreur Firestore :", error);
  }
};

const KEYCLOAK_URLs = ["http://172.20.10.3:8080", "http://192.168.137.1:8080"];

// ------------------------------------------------------------------
// 1. COMPOSANT ENFANT : Gère l'authentification une fois l'URL connue
// ------------------------------------------------------------------
function KeycloakAuthForm({ activeUrl }: { activeUrl: string }) {
  const router = useRouter();
  const [errorMsg, setErrorMsg] = useState("");
  const { refreshAuth } = useAuth();

  // TypeScript est satisfait : activeUrl est strictement une string
  const discovery = useAutoDiscovery(`${activeUrl}/realms/qramp-realm`);

  const redirectUri = makeRedirectUri({
    scheme: "pocqrmampmobile",
    path: "login",
  });

  const [request, response, promptAsync] = useAuthRequest(
    {
      clientId: "qramp-mobile-app",
      redirectUri,
      scopes: ["openid", "profile", "email", "roles"],
      usePKCE: true,
    },
    discovery,
  );

  useEffect(() => {
    const fetchToken = async () => {
      if (response?.type === "success" && discovery) {
        try {
          const { code } = response.params;
          const tokenResult = await exchangeCodeAsync(
            {
              clientId: "qramp-mobile-app",
              code: code,
              extraParams: request?.codeVerifier
                ? { code_verifier: request.codeVerifier }
                : undefined,
              redirectUri,
            },
            discovery,
          );

          const decodedToken: any = jwtDecode(tokenResult.accessToken);
          const userGroups = decodedToken.groups || [];

          if (
            userGroups.includes("grp_qramp") ||
            userGroups.includes("/grp_qramp")
          ) {
            if (Platform.OS === "web") {
              await AsyncStorage.setItem(
                "keycloak_access_token",
                tokenResult.accessToken,
              );
            } else {
              await SecureStore.setItemAsync(
                "keycloak_access_token",
                tokenResult.accessToken,
              );
            }

            const fallbackName = (
              (decodedToken.given_name || "") +
              " " +
              (decodedToken.family_name || "")
            ).trim();

            await AsyncStorage.setItem(
              "userInfo",
              JSON.stringify({
                ...decodedToken,
                name:
                  decodedToken.name ||
                  fallbackName ||
                  decodedToken.preferred_username ||
                  decodedToken.email ||
                  "Utilisateur",
              }),
            );

            await syncUserWithFirestore(decodedToken);
            await refreshAuth();
            router.replace("/(tabs)");
          } else {
            setErrorMsg(
              'Accès refusé : Vous n\'êtes pas dans le groupe "grp_qramp". Contactez votre administrateur.',
            );
          }
        } catch (error) {
          console.error("❌ Erreur d'échange de token:", error);
          setErrorMsg("Erreur d'authentification réseau.");
        }
      }
    };
    fetchToken();
  }, [response, discovery, request]);

  const handleLoginPress = async () => {
    setErrorMsg("");
    try {
      const result = await promptAsync();

      if (Platform.OS === "web" && result?.type !== "success") {
        console.warn("Résultat de l'Auth Web:", result);
        if (result?.type === "dismiss" || result?.type === "locked") {
          setErrorMsg(
            "Le navigateur a bloqué la fenêtre de connexion. Veuillez autoriser les popups pour ce site, ou désactiver AdBlock.",
          );
        }
      }
    } catch (e) {
      console.error("Erreur lancement popup:", e);
      setErrorMsg("Impossible d'ouvrir la page de connexion.");
    }
  };

  return (
    <>
      <TouchableOpacity
        style={[styles.loginButton, !request && styles.loginButtonDisabled]}
        disabled={!request}
        onPress={handleLoginPress}
      >
        <Text style={styles.buttonText}>Connexion Keycloak</Text>
      </TouchableOpacity>

      <Text style={styles.debugText}>Connecté via : {activeUrl}</Text>

      {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}
    </>
  );
}

// ------------------------------------------------------------------
// 2. COMPOSANT PARENT : Cherche l'URL et affiche le loader
// ------------------------------------------------------------------
export default function LoginScreen() {
  const [activeKeycloakUrl, setActiveKeycloakUrl] = useState<string | null>(
    null,
  );
  const [isSearchingUrl, setIsSearchingUrl] = useState(true);
  const [networkError, setNetworkError] = useState("");

  useEffect(() => {
    const findWorkingUrl = async () => {
      try {
        const workingUrl = await Promise.any(
          KEYCLOAK_URLs.map(async (url) => {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 2000);

            const response = await fetch(
              `${url}/realms/qramp-realm/.well-known/openid-configuration`,
              {
                signal: controller.signal,
              },
            );

            clearTimeout(timeoutId);

            if (response.ok) return url;
            throw new Error("Serveur injoignable");
          }),
        );

        console.log("✅ Serveur Keycloak trouvé :", workingUrl);
        setActiveKeycloakUrl(workingUrl);
      } catch (error) {
        console.error(
          "❌ Aucun serveur Keycloak n'est accessible sur ce réseau.",
        );
        setNetworkError(
          "Aucun serveur Keycloak détecté. Vérifiez votre connexion Wi-Fi.",
        );
      } finally {
        setIsSearchingUrl(false);
      }
    };

    findWorkingUrl();
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.loginBox}>
        <Text style={styles.loginTitle}>Portail QRamp</Text>

        {isSearchingUrl ? (
          <View style={{ alignItems: "center", marginBottom: 20 }}>
            <ActivityIndicator size="small" color="#FF6600" />
            <Text style={{ marginTop: 10, color: "#666" }}>
              Recherche du serveur...
            </Text>
          </View>
        ) : networkError ? (
          <Text style={styles.error}>{networkError}</Text>
        ) : (
          // Le composant enfant n'est appelé que si activeKeycloakUrl est défini
          <KeycloakAuthForm activeUrl={activeKeycloakUrl!} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
  },
  error: {
    marginTop: 20,
    color: "red",
    textAlign: "center",
    fontWeight: "bold",
  },
  loginBox: {
    width: "80%",
    maxWidth: 400,
    backgroundColor: "white",
    padding: 20,
    borderRadius: 10,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  loginTitle: {
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 20,
    color: "#333",
  },
  loginButton: {
    backgroundColor: "#FF6600",
    paddingHorizontal: 20,
    height: 50,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
  },
  loginButtonDisabled: {
    backgroundColor: "#ccc",
  },
  debugText: {
    marginTop: 15,
    fontSize: 12,
    color: "#888",
  },
});
