import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import { doc, getDoc } from "firebase/firestore";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { db } from "../../../src/config/firebase";
import { useTranslation } from "react-i18next";

export default function QrCodeDetailScreen() {
  const { id } = useLocalSearchParams(); // Récupère l'ID passé dans l'URL
  const router = useRouter();
  const { i18n } = useTranslation();

  const [qrData, setQrData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [selectedQr, setSelectedQr] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const openMenu = (qr: any) => {
    setSelectedQr(qr);
    setModalVisible(true);
  };

  // 1. Les Refs pour parler à la vue (Web et Mobile)
  const webviewRef = useRef<WebView>(null);
  const iframeRef = useRef<any>(null);

  // 2. Le Menu qui se déclenche au clic sur le bouton
  const handleDownload = () => {
    if (!qrData) return;

    Alert.alert(
      "Format du fichier",
      "Sous quel format souhaitez-vous télécharger ce QR Code ?",
      [
        { text: "Annuler", style: "cancel" },
        { text: "Image (PNG)", onPress: () => triggerDownload("png") },
        { text: "Vectoriel (SVG)", onPress: () => triggerDownload("svg") },
        { text: "Document (PDF)", onPress: () => triggerDownload("pdf") },
      ],
    );
  };
  const triggerDownload = (format: string) => {
    const formatPourLibrairie = format === "pdf" ? "png" : format;

    const jsCode = `
      try {
        if (window.qrCode) {
          window.qrCode.getRawData("${formatPourLibrairie}").then((blob) => {
            const reader = new FileReader();
            reader.readAsDataURL(blob);
            reader.onloadend = function() {
              window.ReactNativeWebView.postMessage(JSON.stringify({ format: "${format}", data: reader.result }));
            }
          }).catch(err => {
            window.ReactNativeWebView.postMessage(JSON.stringify({ error: err.message }));
          });
        } else {
          window.ReactNativeWebView.postMessage(JSON.stringify({ error: "Le QR Code n'est pas encore prêt." }));
        }
      } catch (e) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ error: e.message }));
      }
      true;
    `;
    webviewRef.current?.injectJavaScript(jsCode);
  };

  // 1. Récupération des données depuis Firebase
  useEffect(() => {
    const fetchQrDetails = async () => {
      try {
        const docRef = doc(db, "qrcodes", id as string);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          setQrData(docSnap.data());
        } else {
          Alert.alert("Erreur", "Ce QR code n'existe plus.");
          router.back();
        }
      } catch (error) {
        console.error("Erreur de chargement des détails :", error);
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchQrDetails();
  }, [id]);

  // Fonction utilitaire pour formater les dates ISO en format français lisible
  const formatDate = (isoString: string) => {
    if (!isoString) return "Non définie";
    const date = new Date(isoString);
    return date.toLocaleDateString(i18n.language, {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const handleWebViewMessage = async (event: any) => {
    try {
      const parsedData = JSON.parse(event.nativeEvent.data);

      if (parsedData.error) {
        Alert.alert("Erreur de génération", parsedData.error);
        return;
      }

      const { format, data } = parsedData;

      if (!data || !data.includes(",")) {
        Alert.alert("Erreur", "L'image n'a pas pu être générée.");
        return;
      }

      const nomPropre = (qrData?.nom || "Campagne").replace(
        /[^a-zA-Z0-9]/g,
        "_",
      );
      const nomFichier = `QRCode_${nomPropre}`;

      if (format === "pdf") {
        const htmlContent = `
          <html>
            <body style="display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0;">
              <img src="${data}" style="width: 300px; height: 300px;" />
            </body>
          </html>
        `;
        const { uri } = await Print.printToFileAsync({ html: htmlContent });
        await Sharing.shareAsync(uri, {
          mimeType: "application/pdf",
          UTI: "com.adobe.pdf",
        });
      } else {
        const base64Code = data.split(",")[1];
        const cheminFichier = `${FileSystem.cacheDirectory}${nomFichier}.${format}`;

        await FileSystem.writeAsStringAsync(cheminFichier, base64Code, {
          encoding: "base64",
        });

        const strictMimeType = format === "svg" ? "image/svg+xml" : "image/png";
        const strictUTI = format === "svg" ? "public.svg-image" : "public.png";

        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(cheminFichier, {
            mimeType: strictMimeType,
            UTI: strictUTI,
          });
        } else {
          Alert.alert("Erreur", "La fonction de partage n'est pas disponible.");
        }
      }
    } catch (error) {
      console.error("Erreur critique de sauvegarde :", error);
      Alert.alert("Erreur", "Impossible de finaliser le téléchargement.");
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      // Si on ne peut pas revenir en arrière (ex: après un refresh),
      // on redirige vers l'accueil ou la liste des QR
      router.replace("/qrcodes");
    }
  };

  const generateHtml = () => {
    if (!qrData || !qrData.config) return "";

    const shortUrl =
      qrData.shortUrl ||
      (id ? `https://scan-7uukry66ma-uc.a.run.app/${id}` : undefined);
    const options = {
      ...qrData.config,
      data: shortUrl || qrData.url,
      width: 280,
      height: 276,
      backgroundColor: "transparent",
      alignSelf: "center",
      justifyContent: "center",
      alignItems: "center",
    };

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <script src="https://unpkg.com/qr-code-styling@1.5.0/lib/qr-code-styling.js"></script>
        <style>
          body { margin: 0; display: flex; justify-content: center; align-items: center; height: 100%; width: 100%; }
        </style>
      </head>
      <body>
        <div id="qr-code"></div>
        <script>
          // Variable globale pour que React Native la trouve
          window.qrCode = new QRCodeStyling(${JSON.stringify(options)});
          window.qrCode.append(document.getElementById("qr-code"));
        </script>
      </body>
      </html>
    `;
  };

  if (!qrData) return null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F2F2F7" }}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ padding: 20 }}
      >
        {/* BOUTON RETOUR ET TITRE */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.mainTitle}>{qrData.nom}</Text>
        </View>

        {/* ZONE DU QR CODE */}
        <View style={styles.qrPlaceholder}>
          {qrData.url && qrData.config ? (
            <View
              style={{
                width: 280,
                height: 280,
                backgroundColor: "transparent",
              }}
            >
              {Platform.OS === "web" ? (
                // 🌐 AFFICHAGE WEB (Juste pour la prévisualisation)
                <iframe
                  srcDoc={generateHtml()}
                  style={{
                    width: "100%",
                    height: "100%",
                    border: "none",
                    backgroundColor: "transparent",
                  }}
                  title="Aperçu QR Code"
                />
              ) : (
                // 📱 AFFICHAGE MOBILE (Avec logique de téléchargement)
                <WebView
                  ref={webviewRef}
                  onMessage={handleWebViewMessage}
                  originWhitelist={["*"]}
                  source={{
                    html: generateHtml(),
                    baseUrl: "https://localhost",
                  }}
                  style={{ backgroundColor: "transparent" }}
                  scrollEnabled={false}
                  showsHorizontalScrollIndicator={false}
                  showsVerticalScrollIndicator={false}
                />
              )}
            </View>
          ) : (
            <View style={{ alignItems: "center" }}>
              <Ionicons name="qr-code" size={120} color="#ccc" />
              <Text style={styles.qrPlaceholderText}>
                Génération en cours...
              </Text>
            </View>
          )}
        </View>
        {/* BOUTON DE TÉLÉCHARGEMENT */}
        <TouchableOpacity style={styles.actionRow} onPress={handleDownload}>
          <Ionicons name="download-outline" size={22} color="#34C759" />
          <Text style={styles.actionText}>Télécharger l'image</Text>
        </TouchableOpacity>

        {/* Bouton de modification */}
        {qrData?.type !== "Archivé" ? (
          <TouchableOpacity
            style={styles.actionRow}
            onPress={() => {
              // 🛡️ On vérifie qrData (le state que tu as chargé au début du fichier)
              // On utilise aussi "id" qui vient de useLocalSearchParams()
              if (!id) return;

              // Pas besoin de setModalVisible(false) si tu n'es pas dans une modale ici

              router.push({
                pathname: "/create",
                params: { id: String(id) }, // "id" est déjà l'ID du QR code actuel
              });
            }}
          >
            <Ionicons name="pencil-outline" size={22} color="#007AFF" />
            <Text style={styles.actionText}>Modifier</Text>
          </TouchableOpacity>
        ) : null}

        {/* ZONE DES INFORMATIONS */}
        <View style={styles.infoCard}>
          <Text style={styles.sectionTitle}>Informations générales</Text>

          <View style={styles.infoRow}>
            <Ionicons
              name="link-outline"
              size={20}
              color="#666"
              style={styles.infoIcon}
            />
            <View style={styles.infoTextContainer}>
              <Text style={styles.infoLabel}>URL Cible</Text>
              <Text style={styles.infoValue} selectable>
                {qrData.url}
              </Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <Ionicons
              name="link-outline"
              size={20}
              color="#666"
              style={styles.infoIcon}
            />
            <View style={styles.infoTextContainer}>
              <Text style={styles.infoLabel}>URL Dynamique</Text>
              <Text style={styles.infoValue} selectable>
                {qrData.shortUrl ||
                  (id ? `https://scan-7uukry66ma-uc.a.run.app/${id}` : "")}
              </Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <Ionicons
              name="document-text-outline"
              size={20}
              color="#666"
              style={styles.infoIcon}
            />
            <View style={styles.infoTextContainer}>
              <Text style={styles.infoLabel}>Description</Text>
              <Text style={styles.infoValue}>
                {qrData.description || "Aucune description"}
              </Text>
            </View>
          </View>

          {/* Affichage conditionnel de la campagne */}
          {qrData.campagne && (
            <View style={styles.infoRow}>
              <Ionicons
                name="megaphone-outline"
                size={20}
                color="#666"
                style={styles.infoIcon}
              />
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoLabel}>Campagne</Text>
                <Text style={styles.infoValue}>{qrData.campagne}</Text>
              </View>
            </View>
          )}
        </View>

        {/* ZONE DES DATES */}
        <View style={styles.infoCard}>
          <Text style={styles.sectionTitle}>Dates & Cycle de vie</Text>

          <View style={styles.infoRow}>
            <Ionicons
              name="calendar-outline"
              size={20}
              color="#666"
              style={styles.infoIcon}
            />
            <View style={styles.infoTextContainer}>
              <Text style={styles.infoLabel}>Date de création</Text>
              <Text style={styles.infoValue}>
                {formatDate(qrData.dateCreation)}
              </Text>
            </View>
          </View>

          {/* Affichage conditionnel de l'expiration */}
          {qrData.dateExpiration && (
            <View style={styles.infoRow}>
              <Ionicons
                name="timer-outline"
                size={20}
                color="#FF3B30"
                style={styles.infoIcon}
              />
              <View style={styles.infoTextContainer}>
                <Text style={[styles.infoLabel, { color: "#FF3B30" }]}>
                  Date d'expiration
                </Text>
                <Text style={[styles.infoValue, { color: "#FF3B30" }]}>
                  {formatDate(qrData.dateExpiration)}
                </Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F2F2F7" },
  centerContainer: { flex: 1, justifyContent: "center", alignItems: "center" },

  header: { flexDirection: "row", alignItems: "center", marginBottom: 20 },
  backButton: { marginRight: 15, padding: 5 },
  mainTitle: { fontSize: 24, fontWeight: "bold", color: "#333", flex: 1 },

  qrCard: {
    backgroundColor: "white",
    borderRadius: 15,
    padding: 20,
    alignItems: "center",
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  qrPlaceholder: {
    width: 280,
    height: 280,
    alignSelf: "center",
    backgroundColor: "#F9F9F9",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
    borderColor: "#E5E5E5",
    borderStyle: "dashed",
  },
  qrPlaceholderText: { color: "#999", marginTop: 10 },

  downloadBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#007AFF",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    width: "100%",
    justifyContent: "center",
  },
  downloadBtnText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
    marginLeft: 10,
  },

  infoCard: {
    backgroundColor: "white",
    borderRadius: 15,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    paddingBottom: 10,
  },
  infoRow: { flexDirection: "row", marginBottom: 15, alignItems: "flex-start" },
  infoIcon: { marginRight: 15, marginTop: 2 },
  infoTextContainer: { flex: 1 },
  infoLabel: {
    fontSize: 12,
    color: "#8E8E93",
    marginBottom: 2,
    textTransform: "uppercase",
    fontWeight: "600",
  },
  infoValue: { fontSize: 16, color: "#333" },
  actionRow: {
    alignSelf: "center",
    justifyContent: "center",
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  actionText: {
    fontSize: 16,
    marginLeft: 15,
    color: "#333",
    fontWeight: "500",
  },
});
