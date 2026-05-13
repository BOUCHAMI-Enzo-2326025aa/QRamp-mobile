import { QrInfo, ScanData } from "@/src/types";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  Timestamp,
  where,
} from "firebase/firestore";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { BarChart, LineChart, PieChart } from "react-native-chart-kit";
import { SafeAreaView } from "react-native-safe-area-context";
import { captureRef } from "react-native-view-shot";
import { WebView } from "react-native-webview";
import { db } from "../../src/config/firebase";

const screenWidth = Dimensions.get("window").width;

export default function StatisticsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { t, i18n } = useTranslation();

  const [qrData, setQrData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [totalScans, setTotalScans] = useState(0);
  const [scans, setScans] = useState<ScanData[]>([]);

  // 1. Les états pour les dates
  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState(new Date());
  const [datesInitialized, setDatesInitialized] = useState(false);
  // 🎛️ ÉTATS DES FILTRES
  const [modalFilterVisible, setModalFilterVisible] = useState(false);

  // 2. Les états pour contrôler l'affichage des modales (iOS/Android)
  const [showPicker, setShowPicker] = useState<"start" | "end" | null>(null);

  // --- FONCTIONS DE CHANGEMENT ---
  const onChangeDebut = (event: any, selectedDate?: Date) => {
    if (Platform.OS === "android") {
      setShowPicker(null);
    }

    if (event?.type === "dismissed") return;
    if (selectedDate) setStartDate(selectedDate);
  };

  const onChangeFin = (event: any, selectedDate?: Date) => {
    if (Platform.OS === "android") {
      setShowPicker(null);
    }

    if (event?.type === "dismissed") return;
    if (selectedDate) setEndDate(selectedDate);
  };

  const toDateSafe = (value: any): Date | null => {
    if (!value) return null;
    if (typeof value?.toDate === "function") {
      const d = value.toDate();
      return isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  };

  // 📸 Références pour la capture PDF
  const qrViewRef = useRef<View>(null);
  const lineChartRef = useRef<View>(null);
  const barChartRef = useRef<View>(null);
  const devicePieRef = useRef<View>(null);
  const browserPieRef = useRef<View>(null);
  const countryPieRef = useRef<View>(null);

  //Affichage du QR Code dans la carte d'identité
  const webviewRef = useRef<WebView>(null);
  const iframeRef = useRef<any>(null);

  useEffect(() => {
    setDatesInitialized(false);
  }, [id]);

  // 1. Récupération des infos de base du QR Code
  useEffect(() => {
    const fetchStats = async () => {
      try {
        // 1. Récupération des infos du QR Code
        const docRef = doc(db, "qrcodes", id as string);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) setQrData(docSnap.data());

        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);

        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);

        // 2. Récupération de tous les SCANS
        const q = query(
          collection(db, "qrscan"),
          where("qrcode_id", "==", id),
          where("resultat", "==", 1),
          where("date", ">=", Timestamp.fromDate(start)),
          where("date", "<=", Timestamp.fromDate(end)),
        );
        const scansSnap = await getDocs(q);
        setScans(
          scansSnap.docs.map(
            (doc) => ({ id: doc.id, ...doc.data() }) as ScanData,
          ),
        );

        const qrInfo = docSnap.exists() ? docSnap.data() : null;
        if (qrInfo) setQrData(qrInfo);

        if (!datesInitialized) {
          const now = new Date();
          const creationDate = toDateSafe(qrInfo?.dateCreation);

          const firstScanQ = query(
            collection(db, "qrscan"),
            where("qrcode_id", "==", id),
            where("resultat", "==", 1),
            orderBy("date", "asc"),
            limit(1),
          );

          const firstScanSnap = await getDocs(firstScanQ);
          const firstScanDate = firstScanSnap.empty
            ? null
            : toDateSafe(firstScanSnap.docs[0].data().date);

          setStartDate(firstScanDate ?? creationDate ?? now);
          setEndDate(now);
          setDatesInitialized(true);
          return;
        }

        // -- NOS COMPTEURS --
        setTotalScans(scansSnap.size);

        // 🚨 NOUVEAU : On crée juste un tableau pour stocker les dates
        const scanDates: Date[] = [];

        let countIOS = 0,
          countAndroid = 0,
          countDesktop = 0;
        let countChrome = 0,
          countSafari = 0,
          countFirefox = 0,
          countEdge = 0,
          countOtherBrowser = 0;
        const countryCounts: Record<string, number> = {};

        // 3. Analyse de chaque scan avec logs de débogage
        scansSnap.forEach((scanDoc) => {
          const data = scanDoc.data();

          // A. Traitement de la DATE (Graphique 1)
          if (data.date) {
            const dateObj = data.date.toDate
              ? data.date.toDate()
              : new Date(data.date);
            scanDates.push(dateObj); // On stocke juste la date pour la traiter après !
          }

          // B. Traitement du USER-AGENT (Graphiques 2 et 4)
          //let rawUa = "";
          //const deviceType= getDeviceLabel(data.type_appareil);
          const appareil = data.type_appareil;
          const ua = String(appareil).toLowerCase();

          // 1. NOUVEAU SYSTÈME (Données propres)
          if (appareil === "Android") {
            countAndroid++;
          } else if (appareil === "iOS") {
            countIOS++;
          } else if (appareil === "Desktop") {
            countDesktop++;
          }

          // 2. SÉCURITÉ POUR LES ANCIENS SCANS (Optionnel mais recommandé)
          // Si tu as des vieux scans en base de données qui ont encore le long texte
          else if (appareil) {
            if (ua.includes("android")) countAndroid++;
            else if (ua.includes("iphone") || ua.includes("ipad")) countIOS++;
            else countDesktop++;
          }

          // Navigateur

          const navigateur = data.navigateur;
          const nav = String(navigateur).toLowerCase();

          if (navigateur === "Chrome") {
            countChrome++;
          } else if (navigateur === "Safari") {
            countSafari++;
          } else if (navigateur === "Firefox") {
            countFirefox++;
          } else if (navigateur === "Edge") {
            countEdge++;
          }
          // 2. SÉCURITÉ POUR LES ANCIENS SCANS
          // Si tu as des vieux scans en base de données qui ont encore le long texte
          else if (ua.includes("edg") || ua.includes("edgios")) {
            // 🚨 Edge DOIT être en premier, car son User-Agent contient aussi le mot "chrome"
            countEdge++;
          } else if (ua.includes("chrome") || ua.includes("crios")) {
            countChrome++;
          } else if (ua.includes("firefox") || ua.includes("fxios")) {
            countFirefox++;
          } else if (
            ua.includes("safari") &&
            !ua.includes("chrome") &&
            !ua.includes("crios")
          ) {
            countSafari++;
          } else {
            countOtherBrowser++;
          }

          // C. Traitement de la LOCALISATION (Graphique 3)
          const pays = data.localisation || "Inconnu";
          countryCounts[pays] = (countryCounts[pays] || 0) + 1;
        });

        // 4. FORMATAGE FINAL POUR LES GRAPHIQUES
        if (scanDates.length > 0) {
          // 1. Trouver le plus vieux scan
          let minTime = Math.min(...scanDates.map((d) => d.getTime()));
          let maxTime = end.getTime();

          if (maxTime <= minTime) {
            maxTime = minTime + 3600000;
          }

          // -- NOUVEAU : CALCUL DES MOYENNES PAR HEURE SUR 24H --
          const hoursCount = new Array(24).fill(0);

          // On regroupe tous les scans par heure (0 à 23)
          scanDates.forEach((d) => {
            hoursCount[d.getHours()]++;
          });

          // On calcule le nombre de jours d'activité (minimum 1 jour pour éviter la division par 0)
          const daysActive = Math.max(
            1,
            Math.ceil((maxTime - minTime) / (1000 * 60 * 60 * 24)),
          );

          // On divise le total de chaque heure par le nombre de jours
          const averagesPerHour = hoursCount.map((count) =>
            Number((count / daysActive).toFixed(1)),
          );

          // Astuce UI : Pour ne pas surcharger l'axe X avec 24 textes, on n'affiche que certaines heures
          const barLabels = new Array(24).fill("");
          [0, 3, 6, 9, 12, 15, 18, 21].forEach((h) => (barLabels[h] = `${h}h`));

          setHourlyBarData({
            labels: barLabels,
            datasets: [
              {
                data: averagesPerHour,
              },
            ],
          });

          // Astuce : Si le tout premier scan vient d'être fait (écart < 1 heure),
          // on force le graphique à afficher une fenêtre d'1 heure minimum pour que ce soit joli
          if (maxTime - minTime < 3600000) {
            minTime = maxTime - 3600000;
          }

          const numPhases = 6;
          const phaseDuration = (maxTime - minTime) / numPhases;
          const buckets = new Array(numPhases).fill(0);
          const labels: string[] = [];

          // 2. Classer chaque scan dans la bonne phase temporelle
          scanDates.forEach((d) => {
            const diff = d.getTime() - minTime;
            let index = Math.floor(diff / phaseDuration);
            if (index >= numPhases) index = numPhases - 1; // Sécurité pour les scans à l'instant T
            if (index < 0) index = 0;
            buckets[index]++;
          });

          // 3. Créer des labels intelligents (Heures, Jours, ou Mois) selon l'âge du QR Code
          const totalDays = (maxTime - minTime) / (1000 * 60 * 60 * 24);

          for (let i = 0; i < numPhases; i++) {
            // On prend la fin de la phase pour l'affichage
            const phaseEnd = new Date(minTime + (i + 1) * phaseDuration);

            let label = "";
            if (totalDays <= 2) {
              // Moins de 48h : On affiche l'heure (ex: "14h30")
              label = phaseEnd.toLocaleTimeString(i18n.language, {
                hour: "2-digit",
                minute: "2-digit",
              });
            } else if (totalDays <= 30) {
              // Moins d'un mois : On affiche Jour/Mois (ex: "12/04")
              label = phaseEnd.toLocaleDateString(i18n.language, {
                day: "2-digit",
                month: "2-digit",
              });
            } else {
              // Plus d'un mois : On affiche Jour Mois (ex: "12 avr.")
              label = phaseEnd.toLocaleDateString(i18n.language, {
                day: "2-digit",
                month: "short",
              });
            }
            labels.push(label);
          }

          setLineChartData({
            labels: labels,
            datasets: [
              {
                data: buckets,
                color: (opacity = 1) => `rgba(0, 122, 255, ${opacity})`,
                strokeWidth: 3,
              },
            ],
          });
        } else {
          setLineChartData(null); // Aucun scan
        }

        setDeviceData([
          {
            name: "iOS",
            population: countIOS,
            color: "#007AFF",
            legendFontColor: "#7F7F7F",
          },
          {
            name: "Android",
            population: countAndroid,
            color: "#34C759",
            legendFontColor: "#7F7F7F",
          },
          {
            name: t("stats.desktop"),
            population: countDesktop,
            color: "#5856D6",
            legendFontColor: "#7F7F7F",
          },
        ]);

        setBrowserData([
          {
            name: "Chrome",
            population: countChrome,
            color: "#FFCC00",
            legendFontColor: "#7F7F7F",
          },
          {
            name: "Safari",
            population: countSafari,
            color: "#5AC8FA",
            legendFontColor: "#7F7F7F",
          },
          {
            name: "Firefox",
            population: countFirefox,
            color: "#FF3B30",
            legendFontColor: "#7F7F7F",
          },
          {
            name: "Edge",
            population: countEdge,
            color: "#007AFF",
            legendFontColor: "#7F7F7F",
          },
          {
            name: t("stats.autre"),
            population: countOtherBrowser,
            color: "#8E8E93",
            legendFontColor: "#7F7F7F",
          },
        ]);

        const countryChartArray = Object.keys(countryCounts).map(
          (pays, index) => {
            const colors = [
              "#FF2D55",
              "#FF9500",
              "#AF52DE",
              "#4CD964",
              "#8E8E93",
            ];
            return {
              name: pays,
              population: countryCounts[pays],
              color: colors[index % colors.length],
              legendFontColor: "#7F7F7F",
            };
          },
        );
        setCountryData(countryChartArray);
      } catch (error) {
        console.error("Erreur de chargement :", error);
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchStats();
  }, [id, startDate, endDate, datesInitialized]);

  const formatDate = (isoString?: string | null) => {
    // 1. On traduit le retour par défaut (pensez à ajouter la clé dans vos fichiers JSON)
    if (!isoString) return i18n.t("common.unknownDate", "Date inconnue");

    const dateObj = new Date(isoString);

    // 2. Sécurité : on vérifie que la date est mathématiquement valide
    if (isNaN(dateObj.getTime())) {
      return i18n.t("common.invalidDate", "Date invalide");
    }

    // 3. Formatage avec la langue active (et un fallback "fr" au cas où)
    return dateObj.toLocaleDateString(i18n.language || "fr", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  };

  // ==========================================
  // 📊 DONNÉES POUR LES GRAPHIQUES
  // ==========================================

  // Les infos du QR Code
  // const [totalScans, setTotalScans] = useState(0);

  // Les données des 4 graphiques
  const [lineChartData, setLineChartData] = useState<any>(null);
  const [deviceData, setDeviceData] = useState<any[]>([]);
  const [browserData, setBrowserData] = useState<any[]>([]);
  const [countryData, setCountryData] = useState<any[]>([]);
  const [hourlyBarData, setHourlyBarData] = useState<any>(null);

  // Configuration globale du design des graphes
  const chartConfig = {
    backgroundGradientFrom: "#ffffff",
    backgroundGradientTo: "#ffffff",
    color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
    labelColor: (opacity = 1) => `rgba(100, 100, 100, ${opacity})`,
    strokeWidth: 2,
    useShadowColorFromDataset: false,
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      // Si on ne peut pas revenir en arrière (ex: après un refresh),
      // on redirige vers l'accueil ou la liste des QR
      router.replace("/(tabs)/qrcodes");
    }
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

  const generateHtml = () => {
    if (!qrData || !qrData.config) return "";

    const shortUrl =
      qrData.shortUrl ||
      (id ? `https://scan-7uukry66ma-uc.a.run.app/${id}` : undefined);
    const options = {
      ...qrData.config,
      data: shortUrl || qrData.url,
      width: 200,
      height: 196,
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

  const exportCSV = async (scansData: ScanData[], qrInfo: QrInfo) => {
    console.log("Données reçues pour export :", scansData);
    // 🛡️ Sécurité : Si scansData n'est pas un tableau, on l'initialise à vide
    const data = Array.isArray(scansData) ? scansData : [];

    if (data.length === 0) {
      console.warn("Aucune donnée à exporter");
      return;
    }

    const header = "Date,Heure,Appareil,Localisation,Navigateur\n";
    const rows = scansData

      .map((scan) => {
        // TypeScript sait maintenant que scan.date existe !
        const date = new Date(scan.date.seconds * 1000);
        return `${date.toLocaleDateString()},${date.toLocaleTimeString()},"${scan.type_appareil}",${scan.localisation},"${scan.navigateur}"`;
      })
      .join("\n");

    const csvContent = header + rows;

    // 2. Sauvegarde temporaire du fichier
    const fileName = `Stats_${qrInfo.nom.replace(/\s/g, "_")}.csv`;
    const fileUri = FileSystem.documentDirectory + fileName;

    await FileSystem.writeAsStringAsync(fileUri, csvContent, {
      encoding: FileSystem.EncodingType.UTF8,
    });

    // 3. Partage (Ouvre le menu pour enregistrer ou envoyer par mail)
    await Sharing.shareAsync(fileUri);
  };

  const exportPDF = async () => {
    try {
      // 1. Capture des composants en images Base64
      // On utilise un petit délai ou un try/catch pour éviter les plantages si un ref est vide
      const captureOptions = {
        format: "png" as const,
        quality: 0.8,
        result: "base64" as const,
      };

      const qrImage = qrViewRef.current
        ? await captureRef(qrViewRef, captureOptions)
        : null;
      const lineChartImg = lineChartRef.current
        ? await captureRef(lineChartRef, captureOptions)
        : null;
      const barChartImg = barChartRef.current
        ? await captureRef(barChartRef, captureOptions)
        : null;
      const devicePieImg = devicePieRef.current
        ? await captureRef(devicePieRef, captureOptions)
        : null;
      const browserPieImg = browserPieRef.current
        ? await captureRef(browserPieRef, captureOptions)
        : null;
      const countryPieImg = countryPieRef.current
        ? await captureRef(countryPieRef, captureOptions)
        : null;

      // 2. Formatage des données texte
      const dateCreation = formatDate(qrData?.dateCreation);
      const qrName = qrData?.nom || "Nom du QR Code non défini";
      const qrUrl = qrData?.url || "Lien non défini";
      const qrDescription = qrData.description;
      const qrCampagne = qrData.campagne;

      // 3. Création du HTML avec les images injectées
      const htmlContent = `
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #333; padding: 20px; background-color: #F2F2F7; }
            .header { text-align: center; margin-bottom: 30px; padding-bottom: 15px; border-bottom: 2px solid #007AFF; }
            .title { font-size: 28px; font-weight: bold; margin: 0; color: #111; }
            .subtitle { color: #666; font-size: 16px; margin-top: 5px; }
            
            .summary-grid { display: flex; justify-content: space-around; margin-bottom: 30px; background: #fff; padding: 20px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); }
            .summary-item { text-align: center; }
            .summary-value { font-size: 24px; font-weight: bold; color: #007AFF; }
            .summary-label { font-size: 12px; text-transform: uppercase; color: #8E8E93; letter-spacing: 1px; margin-top: 4px; }

            /* LA CARTE D'IDENTITÉ CENTRÉE */
            .identity-section { 
              display: flex; 
              flex-direction: column; /* Aligne les éléments de haut en bas */
              align-items: center; /* Centre horizontalement */
              background: #fff; 
              border: 1px solid #E5E5EA; /* Bordure subtile demandée */
              border-radius: 16px; 
              padding: 40px 20px; 
              margin-bottom: 30px; 
              box-shadow: 0 4px 12px rgba(0,0,0,0.05); 
              page-break-inside: avoid; 
            }
            .qr-image-container { 
              width: 300px; /* TAILLE AGRANDIE */
              height: 300px; 
              margin-bottom: 25px; 
              display: flex; 
              align-items: center; 
              justify-content: center;
              border: 2px dashed #D1D1D6; /* Bordure pointillée autour du QR */
              padding: 15px;
              border-radius: 12px;
              background-color: #FAFAFA;
            }
            .qr-image { width: 100%; height: 100%; object-fit: contain; }
            .text-container { text-align: center; width: 100%; }
            .qr-name { font-size: 24px; font-weight: bold; margin: 0 0 12px 0; color: #111; }
            .qr-detail { font-size: 15px; margin: 0 0 8px 0; color: #555; }
            .qr-link { color: #007AFF; text-decoration: none; word-break: break-all; }
            
            /* STYLES POUR LES GRAPHIQUES */
            .section { background: #fff; border-radius: 12px; padding: 20px; margin-bottom: 25px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); text-align: center; border: 1px solid #E5E5EA; }
            .section h3 { margin-top: 0; color: #333; font-size: 18px; margin-bottom: 15px; text-align: left; border-left: 4px solid #007AFF; padding-left: 10px; }
            .captured-img { max-width: 100%; height: auto; border-radius: 8px; }
            .page-container {
              display: flex;
              flex-direction: column;
              justify-content: center; /* Centre verticalement */
              align-items: center;     /* Centre horizontalement */
              min-height: 95vh;        /* Utilise presque toute la hauteur de la page visible */
              page-break-before: always; /* Force chaque nouveau container à démarrer sur une nouvelle page */
              padding: 20px;
              box-sizing: border-box;
            }
  
            /* Grille pour mettre les camemberts côte à côte si on veut gagner de la place */
            .grid-2 { display: flex; justify-content: space-between; width: 100%;max-width: 100%; }
            .grid-2 .section { width: 100%; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 class="title">${t("stats.reportTitle")}</h1>
            <p class="subtitle">${t("stats.campaign")} : ${qrCampagne}</p>
          </div>

          <div class="summary-grid">
            <div class="summary-item">
              <div class="summary-value">${totalScans}</div>
              <div class="summary-label">${t("stats.totalScans")}</div>
            </div>
            <div class="summary-item">
              <div class="summary-value">${dateCreation}</div>
              <div class="summary-label">${t("stats.createdOn")}</div>
            </div>
          </div>

          <div class="identity-section">
            <div class="qr-image-container">
              ${qrImage ? `<img src="data:image/png;base64,${qrImage}" class="qr-image" />` : '<div style="color:#999;">Génération...</div>'}
            </div>
            <div class="text-container">
              <h2 class="qr-name">${qrName}</h2>
              <p class="qr-detail"><strong>${t("stats.url")} :</strong> <span class="qr-link">${qrUrl}</span></p>
              ${qrDescription ? `<p class="qr-detail"><strong>${t("stats.description")} :</strong> ${qrDescription}</p>` : ""}
              ${qrCampagne ? `<p class="qr-detail"><strong>${t("stats.campaign")} :</strong> ${qrCampagne}</p>` : ""}
              ${startDate && endDate ? `<p class="qr-detail"><strong>${t("stats.period")} :</strong> ${formatDate(startDate.toISOString())} ${t("stats.to")} ${formatDate(endDate.toISOString())}</p>` : ""}
            </div>
          </div>

          ${
            lineChartImg
              ? `
          <div class="page-container">
            <div class="section">
              <h3>${t("stats.lineChartTitle")}</h3>
              <img src="data:image/png;base64,${lineChartImg}" class="captured-img" />
            </div>
          </div>`
              : ""
          }
          ${
            barChartImg
              ? `
          <div class="page-container">
            <div class="section">
              <h3>${t("stats.hourlyChartTitle")}</h3>
              <img src="data:image/png;base64,${barChartImg}" class="captured-img" />
            </div>
            </div>`
              : ""
          }

          <div class="grid-2">
            ${
              devicePieImg
                ? `
            <div class="section">
              <h3>${t("stats.deviceChartTitle")}</h3>
              <img src="data:image/png;base64,${devicePieImg}" class="captured-img" />
            </div>`
                : ""
            }
            
            ${
              browserPieImg
                ? `
            <div class="section">
              <h3>${t("stats.browserChartTitle")}</h3>
              <img src="data:image/png;base64,${browserPieImg}" class="captured-img" />
            </div>`
                : ""
            }
          </div>

          ${
            countryPieImg
              ? `
          <div class="section">
            <h3>${t("stats.countryChartTitle")}</h3>
            <img src="data:image/png;base64,${countryPieImg}" class="captured-img" />
          </div>`
              : ""
          }

          <p style="text-align: center; color: #CCC; font-size: 10px; margin-top: 40px;">
            ${t("stats.generatedOn")} ${new Date().toLocaleString(i18n.language)} ${t("stats.byQramp")}
          </p>
        </body>
      </html>
    `;

      // 4. Génération et Partage du PDF
      const { uri } = await Print.printToFileAsync({ html: htmlContent });
      await Sharing.shareAsync(uri, {
        mimeType: "application/pdf",
        dialogTitle: "Exporter les statistiques",
        UTI: "com.adobe.pdf",
      });
    } catch (error) {
      console.error("Erreur génération PDF avec images:", error);
      Alert.alert(
        "Erreur",
        "Impossible de générer le rapport PDF avec les graphiques.",
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.mainTitle}>{t("stats.title")}</Text>

        {/* Bouton Filtre */}
        <TouchableOpacity
          style={styles.filterButton}
          onPress={() => setModalFilterVisible(true)}
        >
          <Ionicons name="filter" size={24} color={"#333"} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* CARTE D'IDENTITÉ DU QR CODE */}
        <View style={styles.card}>
          {/* 1. On force la vue en colonne et on centre le tout */}
          <View
            style={[
              styles.identityHeader,
              { flexDirection: "column", alignItems: "center", paddingTop: 10 },
            ]}
          >
            <View
              style={[
                styles.qrPlaceholder,
                {
                  backgroundColor: "white",
                  padding: 10,
                  overflow: "hidden",
                  marginRight: 0, // 🛠️ FIX : On annule la marge droite qui existait pour l'ancien design
                  marginBottom: 15, // On ajoute un espace sous le QR code
                },
              ]}
              ref={qrViewRef}
              collapsable={false}
            >
              {qrData.url && qrData.config ? (
                <View
                  style={{
                    width: 200,
                    height: 200,
                    backgroundColor: "transparent",
                  }}
                >
                  {Platform.OS === "web" ? (
                    <iframe
                      srcDoc={generateHtml()}
                      style={{
                        width: "100%",
                        height: "100%",
                        border: "none",
                        backgroundColor: "transparent",
                      }}
                      title={t("stats.qrPreview")}
                    />
                  ) : (
                    <WebView
                      ref={webviewRef}
                      onMessage={handleWebViewMessage}
                      originWhitelist={["*"]}
                      source={{
                        html: generateHtml(),
                        baseUrl: "",
                      }}
                      style={{
                        backgroundColor: "transparent",
                        width: "100%",
                        height: "100%",
                      }}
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
                    {t("stats.qrGenerating")}...
                  </Text>
                </View>
              )}
            </View>

            {/* 2. On centre les éléments textuels */}
            <View
              style={[
                styles.identityText,
                { alignItems: "center", width: "100%" },
              ]}
            >
              <Text
                style={[
                  styles.qrName,
                  { textAlign: "center", marginBottom: 5 },
                ]}
              >
                {qrData?.nom || "QR Code"}
              </Text>

              <Text
                style={[
                  styles.qrLink,
                  { textAlign: "center", marginBottom: 5 },
                ]}
                numberOfLines={1}
              >
                {qrData?.url}
              </Text>

              <Text
                style={[styles.qrPlaceholderText, { textAlign: "center" }]}
                numberOfLines={1}
              >
                {qrData?.campagne ? (
                  <>
                    <Text style={styles.qrPlaceholderText}>
                      {t("stats.campaign")} :
                    </Text>{" "}
                    {qrData?.campagne || t("stats.noCampaign")}
                  </>
                ) : null}
              </Text>
              <Text
                style={[styles.qrPlaceholderText, { textAlign: "center" }]}
                numberOfLines={2}
              >
                {startDate && endDate ? (
                  <>
                    <Text style={styles.qrPlaceholderText}>
                      {t("stats.period")}{" "}
                      {startDate.toLocaleDateString(i18n.language)} {"\n"}
                      {t("stats.to")}{" "}
                      {endDate.toLocaleDateString(i18n.language)}
                    </Text>
                  </>
                ) : null}
              </Text>
            </View>
          </View>

          <View style={styles.statsHighlights}>
            <View style={styles.highlightBox}>
              <Text style={styles.highlightValue}>{totalScans || 0}</Text>
              <Text style={styles.highlightLabel}>{t("stats.totalScans")}</Text>
            </View>
            <View style={styles.highlightBox}>
              <Text style={styles.highlightValue}>
                {formatDate(qrData?.dateCreation)}
              </Text>
              <Text style={styles.highlightLabel}>{t("stats.createdOn")}</Text>
            </View>
          </View>
        </View>

        {/* GRAPHE 1 : ÉVOLUTION */}
        <View style={styles.card} collapsable={false} ref={lineChartRef}>
          <Text style={styles.cardTitle}>{t("stats.lineChartTitle")}</Text>
          {lineChartData && totalScans > 0 ? (
            <LineChart
              data={lineChartData}
              width={screenWidth - 60} // Largeur de l'écran moins le padding des cartes
              height={220}
              chartConfig={chartConfig}
              bezier // Fait une jolie courbe arrondie
              style={styles.chartStyle}
            />
          ) : (
            <Text style={{ textAlign: "center", color: "#999", padding: 20 }}>
              Aucune donnée de scan.
            </Text>
          )}
        </View>

        {/* GRAPHE 2 : ACTIVITÉ MOYENNE SUR 24H */}
        <View style={styles.card} collapsable={false} ref={barChartRef}>
          <Text style={styles.cardTitle}>{t("stats.hourlyChartTitle")}</Text>
          {hourlyBarData && totalScans > 0 ? (
            <BarChart
              data={hourlyBarData}
              width={screenWidth - 60}
              height={220}
              yAxisLabel=""
              yAxisSuffix=""
              chartConfig={{
                backgroundGradientFrom: "#ffffff",
                backgroundGradientTo: "#ffffff",
                color: (opacity = 1) => `rgba(0, 122, 255, ${opacity})`, // Bleu Apple
                labelColor: (opacity = 1) => `rgba(100, 100, 100, ${opacity})`,
                barPercentage: 0.3, // Règle la largeur des barres pour en rentrer 24
                fillShadowGradient: "#007AFF", // Couleur pleine de la barre
                fillShadowGradientOpacity: 1,
                decimalPlaces: 1, // Affiche 1 décimale (ex: 6.5)
              }}
              style={styles.chartStyle}
              showValuesOnTopOfBars={false} // Mettre à true si vous voulez le chiffre au dessus de chaque barre (ça risque d'être chargé)
            />
          ) : (
            <Text style={{ textAlign: "center", color: "#999", padding: 20 }}>
              {t("stats.noHourlyData")}
            </Text>
          )}
        </View>

        {/* GRAPHE 3 : APPAREILS */}
        <View style={styles.card} collapsable={false} ref={devicePieRef}>
          <Text style={styles.cardTitle}>{t("stats.deviceChartTitle")}</Text>
          {deviceData.length > 0 && totalScans > 0 ? (
            <PieChart
              data={deviceData}
              width={screenWidth - 60}
              height={200}
              chartConfig={chartConfig}
              accessor={"population"}
              backgroundColor={"transparent"}
              paddingLeft={"0"}
              center={[10, 0]}
              absolute // Affiche les vraies valeurs au lieu de pourcentages si on veut
            />
          ) : (
            <Text style={{ textAlign: "center", color: "#999", padding: 20 }}>
              {t("stats.noDeviceData")}
            </Text>
          )}
        </View>

        {/* GRAPHE 4 : PAYS */}
        <View style={styles.card} collapsable={false} ref={countryPieRef}>
          <Text style={styles.cardTitle}>{t("stats.countryChartTitle")}</Text>
          {countryData.length > 0 && totalScans > 0 ? (
            <PieChart
              data={countryData}
              width={screenWidth - 60}
              height={200}
              chartConfig={chartConfig}
              accessor={"population"}
              backgroundColor={"transparent"}
              paddingLeft={"0"}
              center={[10, 0]}
            />
          ) : (
            <Text style={{ textAlign: "center", color: "#999", padding: 20 }}>
              {t("stats.noCountryData")}
            </Text>
          )}
        </View>

        {/* GRAPHE 5 : NAVIGATEURS */}
        <View style={styles.card} collapsable={false} ref={browserPieRef}>
          <Text style={styles.cardTitle}>{t("stats.browserChartTitle")}</Text>
          {browserData.length > 0 && totalScans > 0 ? (
            <PieChart
              data={browserData}
              width={screenWidth - 60}
              height={200}
              chartConfig={chartConfig}
              accessor={"population"}
              backgroundColor={"transparent"}
              paddingLeft={"0"}
              center={[10, 0]}
            />
          ) : (
            <Text style={{ textAlign: "center", color: "#999", padding: 20 }}>
              {t("stats.noBrowserData")}
            </Text>
          )}
        </View>
        {/* BOUTON DE TÉLÉCHARGEMENT */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-around",
            marginBottom: 20,
          }}
        >
          {/* Bouton CSV */}
          <TouchableOpacity
            style={[styles.actionRow, { borderBottomWidth: 0 }]}
            onPress={() =>
              scans.length > 0
                ? exportCSV(scans, qrData)
                : Alert.alert("Vide", "Aucune donnée")
            }
          >
            <Ionicons name="document-text-outline" size={22} color="#34C759" />
            <Text style={[styles.actionText, { marginLeft: 8 }]}>CSV</Text>
          </TouchableOpacity>

          {/* Bouton PDF */}
          <TouchableOpacity
            style={[styles.actionRow, { borderBottomWidth: 0 }]}
            onPress={exportPDF}
          >
            <Ionicons name="file-tray-full-outline" size={22} color="#FF3B30" />
            <Text style={[styles.actionText, { marginLeft: 8 }]}>PDF</Text>
          </TouchableOpacity>
          {/* MODALE DE FILTRE */}
          <Modal
            visible={modalFilterVisible}
            animationType="slide"
            transparent={true}
            onRequestClose={() => setModalFilterVisible(false)} // Gère le bouton retour physique sur Android
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                {/* En-tête de la modale */}
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Filtrer la période</Text>
                  <TouchableOpacity
                    onPress={() => setModalFilterVisible(false)}
                  >
                    <Ionicons name="close" size={28} color="#333" />
                  </TouchableOpacity>
                </View>

                {/* 📅 C'est ici que tu peux intégrer les boutons Date de début / Date de fin de tout à l'heure ! */}
                <Text style={styles.modalSubtitle}>
                  Sélectionnez vos dates :
                </Text>

                {/* --- DATE DE DÉBUT --- */}
                <Text style={styles.modalLabel}>{t("create.start_date")}</Text>
                <TouchableOpacity
                  style={[styles.modalInput, { justifyContent: "center" }]}
                  onPress={() => setShowPicker("start")}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ fontSize: 16, color: "#333" }}>
                      {startDate.toLocaleDateString(i18n.language)}
                    </Text>
                    <Ionicons name="calendar-outline" size={20} color="#999" />
                  </View>
                </TouchableOpacity>

                {showPicker === "start" && (
                  <View
                    style={
                      Platform.OS === "ios" ? styles.iosPickerContainer : null
                    }
                  >
                    {Platform.OS === "ios" && (
                      <TouchableOpacity
                        style={styles.iosCloseButton}
                        onPress={() => setShowPicker(null)}
                      >
                        <Text style={styles.iosCloseButtonText}>Terminer</Text>
                      </TouchableOpacity>
                    )}
                    <DateTimePicker
                      value={startDate}
                      mode="date"
                      display={Platform.OS === "ios" ? "spinner" : "default"}
                      onChange={onChangeDebut}
                      locale={i18n.language}
                    />
                  </View>
                )}

                {/* --- DATE DE FIN --- */}
                <Text style={styles.modalLabel}>{t("create.end_date")}</Text>
                <TouchableOpacity
                  style={[styles.modalInput, { justifyContent: "center" }]}
                  onPress={() => setShowPicker("end")}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ fontSize: 16, color: "#333" }}>
                      {endDate.toLocaleDateString(i18n.language)}
                    </Text>
                    <Ionicons name="calendar-outline" size={20} color="#999" />
                  </View>
                </TouchableOpacity>

                {showPicker === "end" && (
                  <View
                    style={
                      Platform.OS === "ios" ? styles.iosPickerContainer : null
                    }
                  >
                    {Platform.OS === "ios" && (
                      <TouchableOpacity
                        style={styles.iosCloseButton}
                        onPress={() => setShowPicker(null)}
                      >
                        <Text style={styles.iosCloseButtonText}>
                          {t("create.finish")}
                        </Text>
                      </TouchableOpacity>
                    )}
                    <DateTimePicker
                      value={endDate}
                      mode="date"
                      display={Platform.OS === "ios" ? "spinner" : "default"}
                      onChange={onChangeFin}
                      locale={i18n.language}
                    />
                  </View>
                )}

                {/* Boutons d'action en bas */}
                <View style={styles.modalFooter}>
                  <TouchableOpacity
                    style={styles.modalButtonClear}
                    onPress={() => {
                      // clearFilters(); // Ta fonction pour vider les dates
                      setModalFilterVisible(false);
                    }}
                  >
                    <Text style={styles.modalButtonClearText}>
                      Réinitialiser
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.modalButtonApply}
                    onPress={() => setModalFilterVisible(false)} // Ferme la modale (Firebase se mettra à jour via le useEffect)
                  >
                    <Text style={styles.modalButtonApplyText}>Appliquer</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F2F2F7" },
  centerContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#F2F2F7",
  },
  backButton: { marginRight: 15, padding: 5 },
  mainTitle: { fontSize: 24, fontWeight: "bold", color: "#333", flex: 1 },
  container: { flex: 1, paddingHorizontal: 15 },

  card: {
    backgroundColor: "white",
    borderRadius: 15,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 15,
  },

  identityHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  qrIconContainer: {
    width: 60,
    height: 60,
    backgroundColor: "#E5F1FF",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  identityText: { flex: 1 },
  qrName: { fontSize: 20, fontWeight: "bold", color: "#333" },
  qrLink: { fontSize: 14, color: "#007AFF", marginTop: 5 },

  statsHighlights: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    paddingTop: 15,
  },
  highlightBox: { alignItems: "center", flex: 1 },
  highlightValue: { fontSize: 22, fontWeight: "bold", color: "#333" },
  highlightLabel: {
    fontSize: 12,
    color: "#8E8E93",
    marginTop: 4,
    textTransform: "uppercase",
  },

  chartStyle: {
    marginVertical: 8,
    borderRadius: 16,
    alignSelf: "center",
  },
  qrPlaceholder: {
    width: 200,
    height: 200,
    alignSelf: "center",
    backgroundColor: "transparent",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 20,
    borderColor: "#E5E5E5",
    borderStyle: "dashed",
  },
  qrPlaceholderText: { color: "#999", marginTop: 10 },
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
  // --- Styles de la Modale ---
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.4)", // Fond sombre semi-transparent
    justifyContent: "flex-end", // Aligne la modale en bas de l'écran
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 40, // Espace supplémentaire pour les iPhones (Home bar)
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#111827",
  },
  modalSubtitle: {
    fontSize: 16,
    color: "#4B5563",
    marginBottom: 10,
  },
  modalFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 15,
    marginTop: 30,
  },
  modalButtonClear: {
    flex: 1,
    padding: 15,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
  },
  modalButtonClearText: {
    color: "#4B5563",
    fontWeight: "bold",
    fontSize: 16,
  },
  modalButtonApply: {
    flex: 1,
    padding: 15,
    borderRadius: 10,
    backgroundColor: "#007AFF", // Bleu iOS par défaut
    alignItems: "center",
  },
  modalButtonApplyText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
  filterButton: {
    padding: 5,
    width: 40,
    alignItems: "flex-end",
  },
  filterBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 10,
    height: 10,
    backgroundColor: "#EF4444", // Rouge
    borderRadius: 5,
    borderWidth: 1,
    borderColor: "#fff", // Petit liseré blanc pour détacher la pastille
  },
  dateButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    padding: 10,
    borderRadius: 8,
    gap: 8,
  },
  dateText: { fontSize: 14, color: "#374151" },
  separator: { color: "#6B7280", fontWeight: "500" },
  iosPickerContainer: {
    backgroundColor: "#eee",
    borderRadius: 15,
    marginTop: 10,
  },
  iosCloseButton: {
    alignItems: "flex-end",
    padding: 10,
    backgroundColor: "#f8f8f8",
    borderTopLeftRadius: 15,
    borderTopRightRadius: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#ddd",
  },
  iosCloseButtonText: {
    color: "#007AFF",
    fontWeight: "600",
    fontSize: 16,
  },
  modalLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#4A4A4A",
    marginTop: 15,
    marginBottom: 8,
  },
  modalInput: {
    width: "100%",
    minHeight: 50,
    backgroundColor: "#F9F9FB",
    borderWidth: 1,
    borderColor: "#E5E5EA",
    borderRadius: 12, // Bords bien arrondis façon iOS
    paddingHorizontal: 15,
    fontSize: 16,
    color: "#333",
  },
});
