import {
  SortModal,
  SortOption,
  SortOptionType,
} from "@/components/modal/SortModal";
import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  updateDoc,
  where,
} from "firebase/firestore";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import { db } from "../../src/config/firebase";

const ITEMS_PER_PAGE = 20; // Nombre d'items à charger à chaque fois

export default function QrCodesScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { t } = useTranslation();

  const [qrCodes, setQrCodes] = useState<any[]>([]); // Tes vraies données
  const [loading, setLoading] = useState(true); // Pour le spinner de chargement

  // ⚙️ Nouveaux états pour la pagination
  const [lastDoc, setLastDoc] = useState<any>(null); // Le "curseur"
  const [loadingMore, setLoadingMore] = useState(false); // Chargement du bouton "Suivant"
  const [hasMore, setHasMore] = useState(true); // Savoir s'il reste des données

  const [qrData, setQrData] = useState<any>(null);
  const [selectedQr, setSelectedQr] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);

  // compteur scans
  const [totalScans, setTotalScans] = useState<Record<string, number>>({});

  // ⚡️ ÉTATS POUR LE TRI
  const [sortModalVisible, setSortModalVisible] = useState(false);
  const [sortOption, setSortOption] = useState<SortOptionType>("DC_desc"); // Tri par défaut

  const [campagnesExistantes, setCampagnesExistantes] = useState<string[]>([]);
  const [campagnesChargees, setCampagnesChargees] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchVisible, setIsSearchVisible] = useState(false);

  // 🎛️ ÉTATS DES FILTRES
  const [modalFilterVisible, setModalFilterVisible] = useState(false);
  // Par défaut, seul "Actif" est coché (on suppose que si le champ "type" est vide, c'est Actif)
  const [activeFilters, setActiveFilters] = useState<string[]>(["Actif"]);

  const qrSortOptions = React.useMemo<SortOption[]>(
    () => [
      { id: "nom_asc", label: t("sort.nom_asc") },
      { id: "nom_desc", label: t("sort.nom_desc") },
      { id: "DC_desc", label: t("sort.dc_desc") },
      { id: "DC_asc", label: t("sort.dc_asc") },
      { id: "scans_desc", label: t("sort.scans_desc") },
      { id: "scans_asc", label: t("sort.scans_asc") },
    ],
    [t],
  );

  // Fonction pour cocher/décocher un filtre
  const toggleFilter = (status: string) => {
    setActiveFilters(
      (prev) =>
        prev.includes(status)
          ? prev.filter((f) => f !== status) // Décoche
          : [...prev, status], // Coche
    );
  };

  // Fonction pour tout cocher/décocher
  const toggleAllFilters = () => {
    if (activeFilters.length === 3) {
      setActiveFilters([]); // Tout décocher
    } else {
      setActiveFilters(["Actif", "Inactif", "Archivé"]); // Tout cocher
    }
  };

  const [selectedCampagnes, setSelectedCampagnes] = useState<string[]>([]);

  // On utilise un useEffect pour initialiser les filtres une fois les campagnes chargées
  useEffect(() => {
    if (campagnesExistantes.length > 0) {
      // Par défaut, on coche tout : les noms des campagnes + l'option vide ""
      setSelectedCampagnes([...campagnesExistantes, "SANS_CAMPAGNE"]);
    }
  }, [campagnesExistantes]);

  // Logique pour cocher/décocher une campagne
  const toggleCampagne = (campagneNom: string) => {
    setSelectedCampagnes((prev) =>
      prev.includes(campagneNom)
        ? prev.filter((c) => c !== campagneNom)
        : [...prev, campagneNom],
    );
  };

  // Logique "Toute Campagne"
  const toggleAllCampagnes = () => {
    if (selectedCampagnes.length === campagnesExistantes.length + 1) {
      setSelectedCampagnes([]); // On décoche tout
    } else {
      setSelectedCampagnes([...campagnesExistantes, "SANS_CAMPAGNE"]); // On coche tout
    }
  };

  // Fonction pour déterminer la couleur
  const getStatusColor = (type: string) => {
    if (type === "Inactif") return "#FF3B30"; // Rouge
    if (type === "Archivé") return "#8E8E93"; // Gris
    return "#34C759"; // Vert par défaut (Actif)
  };

  // Ce state contiendra le HTML du QR Code qu'on veut télécharger à l'instant T
  const [downloadHtml, setDownloadHtml] = useState(
    "<html><body></body></html>",
  );

  // 1. CHARGEMENT AU FOCUS DE L'ÉCRAN
  useEffect(() => {
    // 💡 On utilise 'campagnesChargees' pour ne pas bloquer s'il y a 0 campagnes créées !
    if (campagnesChargees) {
      fetchInitialData();
    }
  }, [activeFilters, selectedCampagnes, campagnesChargees]);

  // 2. CALCUL DES SCANS DÈS QUE LA LISTE CHANGE
  React.useEffect(() => {
    const fetchAllCounts = async () => {
      try {
        const newCounts: Record<string, number> = { ...totalScans }; // On garde les anciens compteurs en mémoire

        const promises = qrCodes.map(async (item) => {
          // Pour ne pas recalculer ceux qu'on a déjà (optimisation Firebase !)
          if (newCounts[item.id] !== undefined) return;

          const q = query(
            collection(db, "qrscan"),
            where("qrcode_id", "==", item.id),
            where("resultat", "==", 1),
          );
          const snapshot = await getCountFromServer(q);
          newCounts[item.id] = snapshot.data().count;
        });

        await Promise.all(promises);
        setTotalScans(newCounts);
      } catch (error) {
        console.error("Erreur compteurs :", error);
      }
    };

    if (qrCodes.length > 0) {
      fetchAllCounts();
    }
  }, [qrCodes]); // 👈 Ce useEffect s'activera TOUT SEUL dès que "qrCodes" est mis à jour

  useFocusEffect(
    useCallback(() => {
      const fetchCampagnes = async () => {
        try {
          const q = query(collection(db, "campagnes"));
          const snapshot = await getDocs(q);

          const listeCampagnes: string[] = [];
          snapshot.forEach((doc) => {
            listeCampagnes.push(doc.data().titre);
          });

          setCampagnesExistantes(listeCampagnes);
          // On initialise les cases cochées même s'il n'y a que "SANS_CAMPAGNE"
          setSelectedCampagnes([...listeCampagnes, "SANS_CAMPAGNE"]);
        } catch (error) {
          console.error("Erreur lors du chargement des campagnes :", error);
        } finally {
          // QUOI QU'IL ARRIVE (erreur ou succès, 0 ou 100 campagnes), on annonce que c'est fini
          setCampagnesChargees(true);
        }
      };

      fetchCampagnes();
    }, []), // Le tableau vide ici est normal pour useCallback
  );

  const handleSearch = (text: string) => {
    setSearchQuery(text);
  };

  // ⚡️ LA LOGIQUE COMBINÉE DE RECHERCHE ET DE TRI
  const qrCodesAAfficher = useMemo(() => {
    // ⚠️ On fait une COPIE du tableau avec [...qrCodes] car .sort() modifie l'original
    let result = [...qrCodes];

    // 1. Filtrage local (Barre de recherche)
    if (searchQuery) {
      const lowerCaseQuery = searchQuery.toLowerCase();
      result = result.filter((item) => {
        const matchName = item.nom?.toLowerCase().includes(lowerCaseQuery);
        const matchCreator = item.createurId
          ?.toLowerCase()
          .includes(lowerCaseQuery);
        const matchCampaign = item.campagne
          ?.toLowerCase()
          .includes(lowerCaseQuery);
        const matchUrl = item.urlCible?.toLowerCase().includes(lowerCaseQuery);

        return matchName || matchCreator || matchCampaign || matchUrl;
      });
    }

    // Petite fonction pour extraire les millisecondes des dates Firebase
    const getMillis = (timestamp: any) => {
      if (!timestamp) return 0;
      return timestamp.toMillis
        ? timestamp.toMillis()
        : new Date(timestamp).getTime();
    };

    // 2. Tri du résultat
    switch (sortOption) {
      case "nom_asc":
        result.sort((a, b) => (a.nom || "").localeCompare(b.nom || ""));
        break;
      case "nom_desc":
        result.sort((a, b) => (b.nom || "").localeCompare(a.nom || ""));
        break;
      case "DC_asc": // DC = Date de connexion (Le plus ancien d'abord)
        result.sort(
          (a, b) => getMillis(a.dateCreation) - getMillis(b.dateCreation),
        );
        break;
      case "DC_desc": // Le plus récent d'abord
        result.sort(
          (a, b) => getMillis(b.dateCreation) - getMillis(a.dateCreation),
        );
        break;
      case "scans_desc": // Les plus scannés en premier !
        result.sort(
          (a, b) => (totalScans[b.id] || 0) - (totalScans[a.id] || 0),
        );
        break;
      case "scans_asc": // Les moins scannés en premier !
        result.sort(
          (a, b) => (totalScans[a.id] || 0) - (totalScans[b.id] || 0),
        );
        break;
    }

    return result;
  }, [qrCodes, sortOption, searchQuery, totalScans]);

  // 1. CHARGEMENT INITIAL (Les 10 premiers)
  const fetchInitialData = async () => {
    setLoading(true);
    try {
      let campsToFetch = selectedCampagnes.map((c) =>
        c === "SANS_CAMPAGNE" ? "" : c,
      );
      if (campsToFetch.length === 0) campsToFetch = ["AUCUN_RESULTAT"];

      const typesToFetch =
        activeFilters.length > 0 ? activeFilters : ["AUCUN_RESULTAT"];

      // 🚨 ON RAJOUTE LA LOGIQUE DE SÉCURITÉ ICI AUSSI
      const toutesCampagnesCochees =
        selectedCampagnes.length === campagnesExistantes.length + 1;
      let q;

      if (toutesCampagnesCochees) {
        q = query(
          collection(db, "qrcodes"),
          where("type", "in", typesToFetch),
          orderBy("dateCreation", "desc"),
          limit(ITEMS_PER_PAGE),
        );
      } else {
        const typeFiltre = activeFilters.length === 1 ? activeFilters[0] : null;

        if (typeFiltre) {
          q = query(
            collection(db, "qrcodes"),
            where("type", "==", typeFiltre),
            where("campagne", "in", campsToFetch),
            orderBy("dateCreation", "desc"),
            limit(ITEMS_PER_PAGE),
          );
        } else {
          q = query(
            collection(db, "qrcodes"),
            where("campagne", "in", campsToFetch),
            orderBy("dateCreation", "desc"),
            limit(ITEMS_PER_PAGE),
          );
        }
      }

      const snapshot = await getDocs(q);

      const qrsData: any[] = [];
      snapshot.forEach((doc) => {
        qrsData.push({ id: doc.id, ...doc.data() });
      });

      setQrCodes(qrsData);

      const lastVisible = snapshot.docs[snapshot.docs.length - 1];
      setLastDoc(lastVisible);
      setHasMore(snapshot.docs.length === ITEMS_PER_PAGE);
    } catch (error) {
      console.error("Erreur de récupération initiale :", error);
    } finally {
      setLoading(false);
    }
  };

  // 2. CHARGEMENT DE LA SUITE (Au clic sur "Suivant")
  const loadMore = async () => {
    // Sécurité : ne rien faire si on charge déjà ou s'il n'y a plus rien
    if (loadingMore || !hasMore || !lastDoc) return;

    setLoadingMore(true);
    try {
      // 1. ON REPREND EXACTEMENT LES MÊMES FILTRES QUE fetchInitialData
      let campsToFetch = selectedCampagnes.map((c) =>
        c === "SANS_CAMPAGNE" ? "" : c,
      );
      if (campsToFetch.length === 0) campsToFetch = ["AUCUN_RESULTAT"];

      const typesToFetch =
        activeFilters.length > 0 ? activeFilters : ["AUCUN_RESULTAT"];
      const toutesCampagnesCochees =
        selectedCampagnes.length === campagnesExistantes.length + 1;

      let q;

      // 2. ON APPLIQUE LA MÊME LOGIQUE DE REQUÊTE, EN AJOUTANT startAfter(lastDoc)
      if (toutesCampagnesCochees) {
        q = query(
          collection(db, "qrcodes"),
          where("type", "in", typesToFetch),
          orderBy("dateCreation", "desc"),
          startAfter(lastDoc), // 👈 Ajout du curseur ici
          limit(ITEMS_PER_PAGE),
        );
      } else {
        const typeFiltre = activeFilters.length === 1 ? activeFilters[0] : null;

        if (typeFiltre) {
          q = query(
            collection(db, "qrcodes"),
            where("type", "==", typeFiltre),
            where("campagne", "in", campsToFetch),
            orderBy("dateCreation", "desc"),
            startAfter(lastDoc), // 👈 Ajout du curseur ici
            limit(ITEMS_PER_PAGE),
          );
        } else {
          q = query(
            collection(db, "qrcodes"),
            where("campagne", "in", campsToFetch),
            orderBy("dateCreation", "desc"),
            startAfter(lastDoc), // 👈 Ajout du curseur ici
            limit(ITEMS_PER_PAGE),
          );
        }
      }

      // 3. EXÉCUTION DE LA REQUÊTE
      const snapshot = await getDocs(q);

      const newQrsData: any[] = [];
      snapshot.forEach((doc) => {
        newQrsData.push({ id: doc.id, ...doc.data() });
      });

      // On AJOUTE les nouveaux QR codes à la liste existante
      setQrCodes((prev) => [...prev, ...newQrsData]);

      const lastVisible = snapshot.docs[snapshot.docs.length - 1];
      setLastDoc(lastVisible);
      setHasMore(snapshot.docs.length === ITEMS_PER_PAGE);
    } catch (error) {
      console.error("Erreur de récupération de la suite :", error);
    } finally {
      setLoadingMore(false);
    }
  };

  const openMenu = (qr: any) => {
    setSelectedQr(qr);
    setModalVisible(true);
  };

  const handleDelete = () => {
    if (!selectedQr) return;

    // ⚡️ La logique pure de suppression (isolée pour servir au Web et au Mobile)
    const executeDeletion = async () => {
      try {
        // 1. Trouver tous les scans associés à ce QR Code
        const q = query(
          collection(db, "qrscan"),
          where("qrcode_id", "==", selectedQr.id),
        );
        const scansSnapshot = await getDocs(q);

        // 2. Préparer la suppression de chaque scan
        // On map() pour créer un tableau de "promesses de suppression"
        const deleteScansPromises = scansSnapshot.docs.map((scanDoc) =>
          deleteDoc(scanDoc.ref),
        );

        // 3. Exécuter toutes les suppressions de scans en même temps
        await Promise.all(deleteScansPromises);

        // 4. Supprimer le QR Code principal
        await deleteDoc(doc(db, "qrcodes", selectedQr.id));

        // 5. Mettre à jour l'interface visuelle
        setQrCodes((prevCodes) =>
          prevCodes.filter((qr) => qr.id !== selectedQr.id),
        );

        // (Optionnel) Mettre à jour les compteurs globaux pour éviter des bugs visuels
        setTotalScans((prevCounts) => {
          const newCounts = { ...prevCounts };
          delete newCounts[selectedQr.id];
          return newCounts;
        });
        setModalVisible(false);
      } catch (error) {
        console.error("Erreur de suppression :", error);
        if (Platform.OS === "web") {
          window.alert("Erreur : Impossible de supprimer ce QR code.");
        } else {
          Alert.alert("Erreur", "Impossible de supprimer ce QR code.");
        }
      }
    };

    // 🌐 COMPORTEMENT WEB
    if (Platform.OS === "web") {
      // window.confirm ouvre la popup native du navigateur (Chrome, Safari, etc.)
      const isConfirmed = window.confirm(
        `Êtes-vous sûr de vouloir supprimer le QR code "${selectedQr.nom}" ? Cette action est irréversible.`,
      );
      if (isConfirmed) {
        executeDeletion();
      }
    }
    // 📱 COMPORTEMENT MOBILE (iOS / Android)
    else {
      Alert.alert(
        "Confirmer la suppression",
        `Êtes-vous sûr de vouloir supprimer le QR code "${selectedQr.nom}" ? Cette action est irréversible.`,
        [
          {
            text: "Annuler",
            style: "cancel",
          },
          {
            text: "Supprimer",
            style: "destructive",
            onPress: executeDeletion,
          },
        ],
      );
    }
  };

  const handleArchived = () => {
    if (!selectedQr) return;

    // ⚡️ La logique pure d'archivage (isolée pour servir au Web et au Mobile)
    const executeArchiving = async () => {
      try {
        // Mise à jour du document dans Firestore
        await updateDoc(doc(db, "qrcodes", selectedQr.id), {
          type: "Archivé",
        });

        // Mise à jour de l'état local (on modifie le QR code ciblé au lieu de le filtrer)
        setQrCodes((prevCodes) =>
          prevCodes.map((qr) =>
            qr.id === selectedQr.id ? { ...qr, type: "Archivé" } : qr,
          ),
        );

        setModalVisible(false);
      } catch (error) {
        console.error("Erreur d'archivage :", error);
        if (Platform.OS === "web") {
          window.alert("Erreur : Impossible d'archiver ce QR code.");
        } else {
          Alert.alert("Erreur", "Impossible d'archiver ce QR code.");
        }
      }
    };

    // 🌐 COMPORTEMENT WEB
    if (Platform.OS === "web") {
      const isConfirmed = window.confirm(
        `Êtes-vous sûr de vouloir archiver le QR code "${selectedQr.nom}" ? Il sera déplacé dans vos archives.`,
      );
      if (isConfirmed) {
        executeArchiving();
      }
    }
    // 📱 COMPORTEMENT MOBILE (iOS / Android)
    else {
      Alert.alert(
        "Confirmer l'archivage",
        `Êtes-vous sûr de vouloir archiver le QR code "${selectedQr.nom}" ? Il sera déplacé dans vos archives.`,
        [
          {
            text: "Annuler",
            style: "cancel",
          },
          {
            text: "Archiver",
            // J'utilise "default" au lieu de "destructive" car l'archivage n'est pas une suppression définitive
            style: "default",
            onPress: executeArchiving,
          },
        ],
      );
    }
  };

  // 2. LE COMPOSANT CARTE (Adapté à tes vrais champs)
  const renderCard = ({ item }: { item: any }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        {/* 🌟 Pastille + Titre alignés */}
        <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
          <View
            style={{
              width: 12,
              height: 12,
              borderRadius: 6,
              backgroundColor: getStatusColor(item.type),
              marginRight: 10,
            }}
          />
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.nom}
          </Text>
        </View>
        <View style={styles.scanBadge}>
          <Ionicons name="eye-outline" size={14} color="#007AFF" />
          <Text style={styles.scanText}>{totalScans[item.id] || 0} scans</Text>
        </View>
      </View>

      <Text style={styles.cardUrl} numberOfLines={1}>
        {item.url}
      </Text>
      {item.campagne ? (
        <Text style={styles.cardDesc} numberOfLines={2}>
          {item.description}
        </Text>
      ) : null}
      {item.campagne ? (
        <Text style={styles.cardDesc} numberOfLines={1}>
          {t("listeqr.campagne")} : {item.campagne}
        </Text>
      ) : null}

      <View style={styles.cardFooter}>
        <TouchableOpacity
          style={styles.statsBtn}
          onPress={() => {
            if (!item?.id) return; // 👈 Le bouclier utilise 'item'

            // Pas besoin de setModalVisible(false) puisqu'on n'est pas dans la modale

            router.push({
              pathname: "/stats/[id]",
              params: { id: String(item.id) }, // 👈 On envoie l'ID de l'item
            });
          }}
        >
          <Ionicons name="stats-chart-outline" size={18} color="white" />
          <Text style={styles.statsBtnText}>{t("listeqr.statistiques")}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.optionsBtn}
          onPress={() => openMenu(item)}
        >
          <Ionicons name="ellipsis-horizontal" size={24} color="#333" />
        </TouchableOpacity>
      </View>
    </View>
  );

  // 3. LE BOUTON SUIVANT (Footer de la liste)
  const renderFooter = () => {
    if (!hasMore) return null; // Si on a tout chargé, on n'affiche plus le bouton
    return (
      <TouchableOpacity
        style={styles.loadMoreBtn}
        onPress={loadMore}
        disabled={loadingMore}
      >
        {loadingMore ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text style={styles.loadMoreText}>...</Text>
        )}
      </TouchableOpacity>
    );
  };

  const webviewRef = useRef<WebView>(null);

  // 1. Déclencheur
  const triggerDownload = (format: string) => {
    const formatPourLibrairie = format === "pdf" ? "png" : format;
    const jsCode = `
      if (typeof qrCode !== "undefined") {
        qrCode.getRawData("${formatPourLibrairie}").then((blob) => {
          const reader = new FileReader();
          reader.readAsDataURL(blob);
          reader.onloadend = function() {
            window.ReactNativeWebView.postMessage(JSON.stringify({ format: "${format}", data: reader.result }));
          }
        });
      }
      true;
    `;
    webviewRef.current?.injectJavaScript(jsCode);
  };

  // 2. Sauvegarde système
  const handleWebViewMessage = async (event: any) => {
    try {
      const { format, data } = JSON.parse(event.nativeEvent.data);
      if (!data || !data.includes(",")) {
        alert("Erreur : L'image n'a pas pu être générée.");
        return;
      }

      // Remplacez "qr.nom" par la variable qui contient le nom du QR code actuel
      const nomPropre = "MonQRCode".replace(/[^a-zA-Z0-9]/g, "_");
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
          alert("Le partage n'est pas disponible.");
        }
      }
    } catch (error) {
      alert(
        "Erreur système : " +
          ((error as Error).message || "Impossible de partager le fichier"),
      );
    }
  };

  // Fonction qui injecte directement la configuration de la base de données dans le code Web
  const getQrCodeHtml = (configBDD: any) => {
    return `
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <script src="https://cdn.jsdelivr.net/npm/qr-code-styling@1.5.0/lib/qr-code-styling.js"></script>
      </head>
      <body style="margin: 0; padding: 0; display: flex; justify-content: center; align-items: center;">
        <div id="qr-code"></div>
        <script>
          // On passe directement la config téléchargée depuis Firebase !
          const config = ${JSON.stringify(configBDD)};
          const qrCode = new QRCodeStyling(config);
          qrCode.append(document.getElementById("qr-code"));
        </script>
      </body>
      </html>
    `;
  };

  // 3. L'AFFICHAGE PRINCIPAL
  return (
    <View style={styles.container}>
      {/* 1. LE HEADER AVEC LE BOUTON RECHERCHE ET FILTRE */}
      <View
        style={[
          styles.header,
          {
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            paddingHorizontal: 15,
            paddingTop: 10,
          },
        ]}
      >
        {isSearchVisible ? (
          // --- MODE RECHERCHE ACTIVE ---
          <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
            <TextInput
              style={{
                flex: 1,
                height: 40,
                backgroundColor: "#e0e0e0",
                borderRadius: 8,
                paddingHorizontal: 15,
                marginRight: 10,
              }}
              placeholder={t("listeqr.rechercher")}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus={true}
            />
            <TouchableOpacity
              onPress={() => {
                setIsSearchVisible(false);
                setSearchQuery(""); // On réinitialise la recherche en fermant
              }}
            >
              <Ionicons name="close-circle" size={28} color="gray" />
            </TouchableOpacity>
          </View>
        ) : (
          // --- MODE NORMAL (Titre + Icônes) ---
          <>
            <Text style={styles.mainTitle}>{t("listeqr.titre")}</Text>

            <View style={{ flexDirection: "row", alignItems: "center" }}>
              {/* BOUTON LOUPE */}
              <TouchableOpacity
                style={{ padding: 5, marginRight: 10 }}
                onPress={() => setIsSearchVisible(true)}
              >
                <Ionicons name="search" size={26} color="#333" />
              </TouchableOpacity>

              {/* Bouton Tri */}
              <TouchableOpacity
                style={{ padding: 5 }}
                onPress={() => setSortModalVisible(true)}
              >
                <Ionicons name="swap-vertical" size={26} color="#333" />
              </TouchableOpacity>

              {/* BOUTON FILTRE */}
              <TouchableOpacity
                style={{ padding: 5 }}
                onPress={() => setModalFilterVisible(true)}
              >
                <Ionicons
                  name="filter"
                  size={26}
                  color={activeFilters.length < 3 ? "#007AFF" : "#333"}
                />
                {activeFilters.length < 3 && activeFilters.length > 0 && (
                  <View
                    style={{
                      position: "absolute",
                      top: 5,
                      right: 5,
                      width: 10,
                      height: 10,
                      backgroundColor: "red",
                      borderRadius: 5,
                    }}
                  />
                )}
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      {/* 2. L'AFFICHAGE DE LA LISTE (Spinner, Vide, ou FlatList) */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
        </View>
      ) : qrCodesAAfficher.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons name="qr-code-outline" size={50} color="#ccc" />
          <Text style={styles.emptyText}>
            {searchQuery
              ? t("accueil.aucun_resultat")
              : t("accueil.aucun_qr_code")}
          </Text>
        </View>
      ) : (
        <FlatList
          // 🚨 On enlève le .filter() en dur ! On donne juste les données brutes que Firebase a déjà filtrées.
          data={qrCodesAAfficher}
          keyExtractor={(item) => item.id}
          renderItem={renderCard}
          contentContainerStyle={{ padding: 15 }}
          ListFooterComponent={renderFooter}
        />
      )}

      {/* MODAL DES ACTIONS */}
      <Modal visible={modalVisible} transparent={true} animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setModalVisible(false)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {t("listeqr.actions_pour")}: {selectedQr?.nom}
            </Text>
            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => {
                if (!selectedQr?.id) return;
                setModalVisible(false); // On ferme le menu
                router.push({
                  pathname: "/qrcodes/[id]",
                  params: { id: String(selectedQr.id) },
                }); // On navigue vers la page
              }}
            >
              <Ionicons name="scan-outline" size={22} color="#333" />
              <Text style={styles.actionText}>{t("listeqr.lire_details")}</Text>
            </TouchableOpacity>
            {selectedQr?.type !== "Archivé" ? (
              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => {
                  if (!selectedQr?.id) return;
                  setModalVisible(false);
                  // 🚨 On envoie l'ID en paramètre dans l'URL
                  router.push({
                    pathname: "/create",
                    params: { id: String(selectedQr.id) },
                  });
                }}
              >
                <Ionicons name="pencil-outline" size={22} color="#007AFF" />
                <Text style={styles.actionText}>{t("listeqr.modifier")}</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => {
                // 1. On injecte la configuration de CE qr code précis dans la WebView
                const htmlPret = getQrCodeHtml(selectedQr.config);
                setDownloadHtml(htmlPret);

                // 2. On affiche le menu (le temps que l'utilisateur choisisse, la WebView aura chargé le design)
                Alert.alert(
                  "Format de l'image",
                  "Sous quel format souhaitez-vous télécharger ce QR Code ?",
                  [
                    { text: "Annuler", style: "cancel" },
                    { text: "PNG", onPress: () => triggerDownload("png") },
                    { text: "SVG", onPress: () => triggerDownload("svg") },
                    { text: "PDF", onPress: () => triggerDownload("pdf") },
                  ],
                );
              }}
            >
              <Ionicons name="download-outline" size={22} color="#34C759" />
              <Text style={styles.actionText}>
                {t("listeqr.telecharger_image")}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => {
                if (!selectedQr?.id) return;
                setModalVisible(false);
                // 🚨 On envoie dupliquer en paramètre dans l'URL
                router.push({
                  pathname: "/create",
                  params: { id: String(selectedQr.id), action: "dupliquer" },
                });
              }}
            >
              <Ionicons name="copy-outline" size={22} color="#FF9500" />
              <Text style={styles.actionText}>{t("listeqr.dupliquer")}</Text>
            </TouchableOpacity>

            {selectedQr?.type !== "Archivé" ? (
              <TouchableOpacity
                style={styles.actionRow}
                onPress={handleArchived}
              >
                <Ionicons name="archive-outline" size={22} color="#8E8E93" />
                <Text style={styles.actionText}>{t("listeqr.archiver")}</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={[styles.actionRow, { borderBottomWidth: 0 }]}
              onPress={handleDelete}
            >
              <Ionicons name="trash-outline" size={22} color="#FF3B30" />
              <Text style={[styles.actionText, { color: "#FF3B30" }]}>
                {t("listeqr.supprimer")}
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
      {/* 🎛️ MODAL DE FILTRAGE */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={modalFilterVisible}
        onRequestClose={() => setModalFilterVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setModalFilterVisible(false)}
        >
          <TouchableOpacity
            style={styles.modalContent}
            activeOpacity={1}
            onPress={() => {}}
          >
            <Text style={styles.modalTitle}>
              {t("listeqr.filtrer_par_statut")}
            </Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setModalFilterVisible(false)}
            >
              <Ionicons name="close" size={24} color="#999" />
            </TouchableOpacity>

            {/* Option: TOUT COCHER */}
            <TouchableOpacity
              style={styles.filterRow}
              onPress={toggleAllFilters}
            >
              <Ionicons
                name={
                  activeFilters.length === 3 ? "checkbox" : "square-outline"
                }
                size={24}
                color={activeFilters.length === 3 ? "#007AFF" : "#999"}
              />
              <Text
                style={[
                  styles.filterText,
                  { marginLeft: 10 },
                  { fontWeight: "bold" },
                ]}
              >
                {t("listeqr.tout_statut")}
              </Text>
            </TouchableOpacity>

            {/* Option: ACTIF */}
            <TouchableOpacity
              style={styles.filterRow}
              onPress={() => toggleFilter("Actif")}
            >
              <Ionicons
                name={
                  activeFilters.includes("Actif")
                    ? "checkbox"
                    : "square-outline"
                }
                size={24}
                color={activeFilters.includes("Actif") ? "#007AFF" : "#999"}
              />
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: "#34C759",
                  marginHorizontal: 10,
                }}
              />
              <Text style={styles.filterText}>{t("listeqr.actif")}</Text>
            </TouchableOpacity>

            {/* Option: INACTIF */}
            <TouchableOpacity
              style={styles.filterRow}
              onPress={() => toggleFilter("Inactif")}
            >
              <Ionicons
                name={
                  activeFilters.includes("Inactif")
                    ? "checkbox"
                    : "square-outline"
                }
                size={24}
                color={activeFilters.includes("Inactif") ? "#007AFF" : "#999"}
              />
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: "#FF3B30",
                  marginHorizontal: 10,
                }}
              />
              <Text style={styles.filterText}>{t("listeqr.inactif")}</Text>
            </TouchableOpacity>

            {/* Option: ARCHIVÉ */}
            <TouchableOpacity
              style={styles.filterRow}
              onPress={() => toggleFilter("Archivé")}
            >
              <Ionicons
                name={
                  activeFilters.includes("Archivé")
                    ? "checkbox"
                    : "square-outline"
                }
                size={24}
                color={activeFilters.includes("Archivé") ? "#007AFF" : "#999"}
              />
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: "#8E8E93",
                  marginHorizontal: 10,
                }}
              />
              <Text style={styles.filterText}>{t("listeqr.archive")}</Text>
            </TouchableOpacity>

            {/* --- SECTION CAMPAGNES --- */}
            <Text
              style={[styles.modalTitle, { fontSize: 16, marginBottom: 10 }]}
            >
              {t("listeqr.filtrer_par_campagne")}
            </Text>

            {/* Option: TOUTE CAMPAGNE (Fixe) */}
            <TouchableOpacity
              style={styles.filterRow}
              onPress={toggleAllCampagnes}
            >
              <Ionicons
                name={
                  selectedCampagnes.length === campagnesExistantes.length + 1
                    ? "checkbox"
                    : "square-outline"
                }
                size={22}
                color="#007AFF"
              />
              <Text
                style={[
                  styles.filterText,
                  { marginLeft: 10, fontWeight: "bold" },
                ]}
              >
                {t("listeqr.toute_campagne")}
              </Text>
            </TouchableOpacity>

            {/* Option: SANS CAMPAGNE (Fixe) */}
            <TouchableOpacity
              style={styles.filterRow}
              onPress={() => toggleCampagne("SANS_CAMPAGNE")}
            >
              <Ionicons
                name={
                  selectedCampagnes.includes("SANS_CAMPAGNE")
                    ? "checkbox"
                    : "square-outline"
                }
                size={22}
                color="#007AFF"
              />
              <Text
                style={[
                  styles.filterText,
                  { marginLeft: 10, fontWeight: "bold" },
                ]}
              >
                {t("listeqr.sans_campagne")}
              </Text>
            </TouchableOpacity>

            {/* --- ZONE DÉFILANTE POUR LES CAMPAGNES DYNAMIQUES --- */}
            <View style={styles.scrollContainer}>
              <FlatList
                data={campagnesExistantes}
                keyExtractor={(item) => item}
                scrollEnabled={true} // ✅ On réactive le scroll
                nestedScrollEnabled={true} // ✅ Important pour Android dans une Modal
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.filterRow}
                    onPress={() => toggleCampagne(item)}
                  >
                    <Ionicons
                      name={
                        selectedCampagnes.includes(item)
                          ? "checkbox"
                          : "square-outline"
                      }
                      size={22}
                      color="#007AFF"
                    />
                    <Text style={[styles.filterText, { marginLeft: 10 }]}>
                      {item}
                    </Text>
                  </TouchableOpacity>
                )}
              />
            </View>

            {/* BOUTON VALIDER (Toujours visible en bas) */}
            <TouchableOpacity
              style={[
                styles.modalBtn,
                styles.modalBtnSubmit,
                { marginTop: 20 },
              ]}
              onPress={() => {
                setModalFilterVisible(false);
                fetchInitialData();
              }}
            >
              <Text style={styles.modalBtnSubmitText}>
                {t("listeqr.appliquer_filtres")}
              </Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
      <SortModal
        visible={sortModalVisible}
        onClose={() => setSortModalVisible(false)}
        currentSort={sortOption}
        onSelectSort={(newSort) => setSortOption(newSort)}
        options={qrSortOptions} // 👈 On lui passe la liste des QR Codes !
      />
      {/* BOUTON FLOTTANT D'AJOUT */}
      <TouchableOpacity
        style={styles.fab}
        // 🚨 Remplace "/create" par le vrai chemin de ta page de création
        onPress={() => router.push("/create")}
      >
        <Ionicons name="add" size={32} color="white" />
      </TouchableOpacity>

      {/* WebView fantôme à la fin du composant */}
      <View style={{ height: 0, width: 0, overflow: "hidden", opacity: 0 }}>
        <WebView
          ref={webviewRef}
          originWhitelist={["*"]}
          source={{ html: downloadHtml }}
          onMessage={handleWebViewMessage}
        />
      </View>
    </View>
  );
}

// 🎨 Nouveaux styles ajoutés à la fin
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F2F2F7" },
  centerContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyText: { marginTop: 10, fontSize: 16, color: "#666" },

  card: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 5,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    flex: 1,
    marginRight: 10,
  },
  scanBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E5F1FF",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  scanText: {
    color: "#007AFF",
    fontWeight: "bold",
    marginLeft: 4,
    fontSize: 12,
  },
  cardUrl: { color: "#007AFF", fontSize: 14, marginBottom: 5 },
  cardDesc: { color: "#666", fontSize: 13, marginBottom: 15 },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    paddingTop: 10,
  },

  statsBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#007AFF",
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 8,
  },
  statsBtnText: { color: "white", fontWeight: "600", marginLeft: 6 },
  optionsBtn: { padding: 5 },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 20,
  },
  modalContent: { backgroundColor: "white", borderRadius: 15, padding: 20 },
  modalTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#8E8E93",
    marginBottom: 15,
    textAlign: "center",
  },
  actionRow: {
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
  loadMoreBtn: {
    backgroundColor: "#1f667c", // Vert pour bien le distinguer
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    marginBottom: 20,
  },
  loadMoreText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 16,
  },
  fab: {
    position: "absolute", // Le rend indépendant du scroll
    bottom: 30, // Distance du bas
    right: 20, // Distance de la droite
    backgroundColor: "#007AFF",
    width: 50,
    height: 50,
    borderRadius: 25, // Arrondi parfait (la moitié de la taille)
    justifyContent: "center",
    alignItems: "center",
    // Petite ombre pour l'effet flottant
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5, // Ombre sur Android
  },
  // --- HEADER & TITRE ---
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 30, // Espace l'en-tête de la liste
  },
  mainTitle: {
    fontSize: 24, // Un beau grand titre façon iOS
    fontWeight: "bold",
    color: "#1C1C1E",
  },

  // --- LIGNES DE FILTRAGE (Modal) ---
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14, // Zone de clic confortable pour les gros doigts
    borderBottomWidth: 1, // Petite ligne de séparation (optionnelle)
    borderBottomColor: "#F2F2F7",
  },
  filterText: {
    fontSize: 16,
    color: "#333",
    fontWeight: "500",
  },

  // --- BOUTONS DE LA MODAL ---
  // Note: Si tu as déjà créé 'modalBtn' pour la création de campagne,
  // tu n'as pas besoin de le recopier, c'est le même !
  modalBtn: {
    width: "100%", // Prend toute la largeur de la modal
    minHeight: 50, // Hauteur minimum légale pour le mobile (48px-50px)
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  modalBtnSubmit: {
    backgroundColor: "#007AFF", // Le fameux bleu natif
  },
  modalBtnSubmitText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  closeButton: {
    position: "absolute",
    top: 15, // Espace depuis le haut
    right: 15, // Espace depuis la droite
    zIndex: 1, // S'assure que le bouton reste cliquable au-dessus du reste
  },
  scrollContainer: {
    maxHeight: 200, // 💡 Ajuste cette valeur selon la place que tu veux laisser
    marginTop: 5,
    borderWidth: 1,
    borderColor: "#f0f0f0", // Un petit contour pour montrer que c'est une zone à part
    borderRadius: 8,
    backgroundColor: "#f9f9f9", // Un fond légèrement différent pour la lisibilité
  },
});
