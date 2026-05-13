import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import {
  collection,
  getCountFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { db } from "../../src/config/firebase";

export default function HomeScreen() {
  const [recentQRs, setRecentQRs] = useState<any[]>([]);
  const [totalQRs, setTotalQRs] = useState(0);
  const [totalScans, setTotalScans] = useState(0);
  const [userInfo, setUserInfo] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const { t, i18n } = useTranslation();

  useEffect(() => {
    const checkLoginStatus = async () => {
      try {
        const storedUser = await AsyncStorage.getItem("userInfo");

        if (!storedUser) {
          router.replace("/login");
          return;
        }

        try {
          setUserInfo(JSON.parse(storedUser));
        } catch (parseError) {
          console.warn(
            "userInfo invalide, suppression de la session locale",
            parseError,
          );
          await AsyncStorage.removeItem("userInfo");
          router.replace("/login");
        }
      } catch (error) {
        console.error("Erreur de lecture AsyncStorage", error);
        router.replace("/login");
      } finally {
        setIsLoading(false);
      }
    };

    checkLoginStatus();
  }, []);

  // 1. LE COMPTEUR
  useFocusEffect(
    useCallback(() => {
      if (!userInfo) return;

      const fetchCount = async () => {
        try {
          const coll = collection(db, "qrcodes");
          const snapshot = await getCountFromServer(coll);
          setTotalQRs(snapshot.data().count);
        } catch (error) {
          console.error("Erreur compteur:", error);
        }
      };

      const fetchCountScan = async () => {
        try {
          const coll = collection(db, "qrscan");
          const snapshot = await getCountFromServer(coll);
          setTotalScans(snapshot.data().count);
        } catch (error) {
          console.error("Erreur compteur:", error);
        }
      };

      fetchCount();
      fetchCountScan();
    }, [userInfo]), // ✅ On ajoute userInfo dans les dépendances
  );

  // 2. Récupérer les 5 DERNIERS (Temps réel)
  useEffect(() => {
    if (!userInfo) return;

    const q = query(
      collection(db, "qrcodes"),
      orderBy("dateCreation", "desc"),
      limit(5),
    );

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const qrs: any[] = [];
      querySnapshot.forEach((doc) => {
        qrs.push({ id: doc.id, ...doc.data() });
      });
      setRecentQRs(qrs);
    });

    return () => unsubscribe(); // Nettoyage de l'écouteur
  }, [userInfo]); // ✅ On ajoute userInfo dans les dépendances

  const handleLogout = async () => {
    setUserInfo(null);

    if (Platform.OS === "web") {
      await AsyncStorage.multiRemove(["userInfo", "keycloak_access_token"]);
    } else {
      await AsyncStorage.removeItem("userInfo");
      await SecureStore.deleteItemAsync("keycloak_access_token");
    }

    router.replace("/login");
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  // Sécurité supplémentaire: ne pas afficher l'UI si on n'est pas logué
  if (!userInfo) return null;

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.dashboardContainer}
        style={{ width: "100%" }}
      >
        {/* Header avec Bonjour et Déconnexion */}
        <View style={styles.headerRow}>
          <Text style={styles.welcomeText}>
            {t("accueil.bonjour")} {userInfo.name}
          </Text>
        </View>
        <Text style={styles.pageTitle}>{t("accueil.titre")}</Text>

        {/* Les 2 compteurs */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{totalQRs}</Text>
            <Text style={styles.statLabel}>{t("accueil.qrs_crees")}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{totalScans}</Text>
            <Text style={styles.statLabel}>
              {t("accueil.scans_enregistres")}
            </Text>
          </View>
        </View>

        {/* Liste des derniers QR codes */}
        <View style={styles.listContainer}>
          <Text style={styles.sectionTitle}>{t("accueil.derniers_qrs")}</Text>

          {/* On boucle sur notre tableau recentQRs */}
          {recentQRs.map((qr) => (
            <TouchableOpacity
              key={qr.id}
              style={styles.listItem}
              onPress={() => router.push(`/qrcodes/${qr.id}`)} // 👈 La navigation est ici !
            >
              <View style={styles.listInfo}>
                <Text style={styles.qrName}>{qr.nom}</Text>
                {qr.campagne ? (
                  <Text style={styles.qrCampaign}>
                    {t("accueil.campagne")} : {qr.campagne}
                  </Text>
                ) : null}
              </View>
              <Text style={styles.qrDate}>
                {qr.dateCreation
                  ? new Date(qr.dateCreation).toLocaleDateString(i18n.language)
                  : "-"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Bouton Créer */}
        <TouchableOpacity
          style={styles.createButton}
          onPress={() => router.push("/create")}
        >
          <Text style={styles.buttonText}>+ {t("accueil.creer_qr")}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

// 🎨 LE CSS
const styles = StyleSheet.create({
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    alignItems: "center",
    justifyContent: "center",
  },
  text: { fontSize: 16, marginBottom: 20, textAlign: "center" },
  buttonText: { color: "white", fontSize: 16, fontWeight: "bold" },
  error: {
    marginTop: 20,
    color: "red",
    textAlign: "center",
    fontWeight: "bold",
  },

  // Styles Login (Ecran non connecté)
  loginBox: {
    width: "80%",
    maxWidth: 400,
    backgroundColor: "white",
    padding: 20,
    borderRadius: 10,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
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

  // Styles Dashboard
  dashboardContainer: {
    padding: 20,
    maxWidth: 800,
    alignSelf: "center",
    width: "100%",
  },
  pageTitle: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#111",
    paddingBottom: 10,
  },
  welcomeText: { fontSize: 16, color: "#666", flex: 1 },

  createButton: {
    backgroundColor: "#007AFF",
    height: 55,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 30,
  },

  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 30,
    gap: 15,
  },
  statCard: {
    flex: 1,
    backgroundColor: "white",
    padding: 20,
    borderRadius: 10,
    alignItems: "center",
    boxShadow: "0px 2px 8px rgba(0,0,0,0.05)",
  },
  statNumber: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#007AFF",
    marginBottom: 5,
  },
  statLabel: { fontSize: 14, color: "#666", textAlign: "center" },

  listContainer: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 20,
    boxShadow: "0px 2px 8px rgba(0,0,0,0.05)",
    marginBottom: 40,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 15,
    color: "#333",
  },
  listItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  listInfo: { flex: 1 },
  qrName: { fontSize: 16, fontWeight: "600", color: "#222" },
  qrCampaign: { fontSize: 14, color: "#888", marginTop: 2 },
  qrDate: { fontSize: 14, color: "#555", fontWeight: "500" },

  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 30,
    width: "100%",
  },
});
