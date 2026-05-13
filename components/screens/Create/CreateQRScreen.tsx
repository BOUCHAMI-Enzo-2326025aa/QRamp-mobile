import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import * as Print from "expo-print";
import {
  Stack,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import * as Sharing from "expo-sharing";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  Keyboard,
  Modal,
  Platform,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Dropdown } from "react-native-element-dropdown";
import { WebView } from "react-native-webview";
import ColorPicker from "react-native-wheel-color-picker";
import { db } from "../../../src/config/firebase";
import Accordion from "../../qrcodes/accordion";
import { styles } from "./CreateQRScreen.styles";

type ColorFieldProps = {
  label: string;
  value: string;
  onPress: () => void;
};

const ColorField = ({ label, value, onPress }: ColorFieldProps) => (
  <View style={{ flex: 1 }}>
    <Text style={styles.label}>{label}</Text>
    <TouchableOpacity style={styles.colorRowClickable} onPress={onPress}>
      <View style={[styles.colorPreview, { backgroundColor: value }]} />
      <Text style={styles.colorValueText}>{value}</Text>
    </TouchableOpacity>
  </View>
);

export default function CreateQRScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();

  const webviewRef = useRef<WebView>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const draftDocRef = useRef<ReturnType<typeof doc> | null>(null);

  // campagne
  const [modalSelectionVisible, setModalSelectionVisible] = useState(false);
  const [campagnesExistantes, setCampagnesExistantes] = useState<string[]>([]);
  const [loadingCampagnes, setLoadingCampagnes] = useState(true); // Petit spinner

  // 📥 RÉCUPÉRATION DES VRAIES CAMPAGNES DEPUIS FIREBASE
  useFocusEffect(
    useCallback(() => {
      const fetchCampagnes = async () => {
        try {
          setLoadingCampagnes(true);
          // On va chercher dans la collection "campagnes" (si tu l'as nommée autrement, change le nom ici)
          const q = query(collection(db, "campagnes"), orderBy("titre", "asc"));
          const snapshot = await getDocs(q);

          const listeCampagnes: string[] = [];
          snapshot.forEach((doc) => {
            // champ "titre" (ex: { titre: "Soldes d'hiver" })
            listeCampagnes.push(doc.data().titre);
          });

          setCampagnesExistantes(listeCampagnes);
        } catch (error) {
          console.error("Erreur de chargement des campagnes :", error);
        } finally {
          setLoadingCampagnes(false);
        }
      };

      fetchCampagnes();
    }, []),
  );

  const normalizeHexColor = (rawColor: string) => {
    const fallback = "#000000";
    if (!rawColor || typeof rawColor !== "string") return fallback;

    const value = rawColor.trim();
    const withHash = value.startsWith("#") ? value : `#${value}`;

    if (/^#([0-9a-fA-F]{3})$/.test(withHash)) {
      const r = withHash[1];
      const g = withHash[2];
      const b = withHash[3];
      return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
    }

    if (/^#([0-9a-fA-F]{6})$/.test(withHash)) {
      return withHash.toLowerCase();
    }

    return fallback;
  };

  // --- INFOS GÉNÉRALES ---
  const [nom, setNom] = useState("");
  const [description, setDescription] = useState("");
  const [campagne, setCampagne] = useState("");
  const [url, setUrl] = useState("");
  const [dateExpiration, setDateExpiration] = useState("");
  const [type, setType] = useState("Actif");
  // État pour afficher/cacher l'aperçu
  const [previewVisible, setPreviewVisible] = useState(false);

  const ecData = [
    { label: t("create.ec_low"), value: "L" },
    { label: t("create.ec_medium"), value: "M" },
    { label: t("create.ec_high"), value: "Q" },
    { label: t("create.ec_very_high"), value: "H" },
  ];
  const dotsData = [
    { label: t("create.dots_rounded"), value: "rounded" },
    { label: t("create.dots_square"), value: "square" },
    { label: t("create.dots_dots"), value: "dots" },
    { label: t("create.dots_classy"), value: "classy" },
  ];
  const colorData = [
    { label: t("create.fill_solid"), value: "solid" },
    { label: t("create.fill_gradient"), value: "gradient" },
  ];
  const cornerData = [
    { label: t("create.corner_square"), value: "square" },
    { label: t("create.corner_dots"), value: "dots" },
    { label: t("create.corner_extra_rounded"), value: "extra-rounded" },
  ];
  const cornerData2 = [
    { label: t("create.corner_square"), value: "square" },
    { label: t("create.corner_dots"), value: "dots" },
  ];

  // --- CONFIGURATION DU QR CODE (QR Code Styling) ---
  const DEFAULT_QR_CONFIG = {
    size: "240",
    margin: "0",
    ec: "Q",
    renderType: "svg",
    imageUri: "",
    imageSize: "15",
    hideDots: true,
    dotsType: "rounded",
    dotsFillType: "solid",
    dotsColor: "#000000",
    dotsGrad1: "#000000",
    dotsGrad2: "#0088ff",
    dotsGradType: "linear",
    dotsGradRot: "0",
    cornerType: "extra-rounded",
    cornerFillType: "solid",
    cornerColor: "#000000",
    cornerGrad1: "#000000",
    cornerGrad2: "#0088ff",
    cornerGradType: "linear",
    cornerGradRot: "0",
    cornerDotType: "dots",
    cornerDotFillType: "solid",
    cornerDotColor: "#000000",
    cornerDotGrad1: "#000000",
    cornerDotGrad2: "#0088ff",
    cornerDotGradType: "linear",
    cornerDotGradRot: "0",
    bgColor: "#FFFFFF",
  };

  // --- CONFIGURATION DU QR CODE (QR Code Styling) ---
  const [qrConfig, setQrConfig] = useState(DEFAULT_QR_CONFIG);

  //Gestion des champs requis
  const [nomError, setNomError] = useState(false);
  const [urlError, setUrlError] = useState(false);

  // --- ÉTATS POUR LA NOUVELLE CAMPAGNE ---
  const [modalCampagneVisible, setModalCampagneVisible] = useState(false);
  const [newCampagneTitre, setNewCampagneTitre] = useState("");
  const [newCampagneDesc, setNewCampagneDesc] = useState("");
  const [dateDebut, setDateDebut] = useState(new Date());
  const [dateFin, setDateFin] = useState(new Date());
  const [newCampagneDebut, setNewCampagneDebut] = useState("");
  const [newCampagneFin, setNewCampagneFin] = useState("");
  const [titreCampagneError, setTitreCampagneError] = useState(false);

  // Ces booléens contrôlent l'ouverture du calendrier (surtout utile pour Android)
  const [showPickerDebut, setShowPickerDebut] = useState(false);
  const [showPickerFin, setShowPickerFin] = useState(false);

  // --- FONCTIONS DE CHANGEMENT ---
  const onChangeDebut = (event: any, selectedDate?: Date) => {
    // Sur Android, on ferme dès qu'une action est faite (validation ou annulation)
    if (Platform.OS === "android") {
      setShowPickerDebut(false);
    }

    // Si l'utilisateur a choisi une date (et n'a pas fait "Annuler")
    if (selectedDate) {
      setDateDebut(selectedDate);
    }
  };

  const onChangeFin = (event: any, selectedDate?: Date) => {
    if (Platform.OS === "android") setShowPickerFin(false);
    if (selectedDate) setDateFin(selectedDate);
  };

  // 1. États pour la gestion des couleurs
  const [colorPickerVisible, setColorPickerVisible] = useState(false);
  const [activeColorField, setActiveColorField] = useState<string | null>(null);
  const [tempColor, setTempColor] = useState("#000000");
  // Conserve les 5 ou 6 dernières couleurs
  const [colorHistory, setColorHistory] = useState<string[]>([]);
  const STORAGE_KEY = "@color_history";

  // 1. On récupère l'ID s'il y en a un dans l'URL
  const { id, action } = useLocalSearchParams();

  // 2. On charge les données existantes si on est en mode "Modifier"
  useEffect(() => {
    if (id) {
      const fetchQrData = async () => {
        try {
          const docRef = doc(db, "qrcodes", id as string);
          const docSnap = await getDoc(docRef);

          if (docSnap.exists()) {
            const data = docSnap.data();

            // 🚨 Pré-remplissage de tes states (ajuste avec tes vrais noms de variables)
            if (action === "dupliquer") {
              setNom(data.nom + " (Copie)");
            } else {
              setNom(data.nom || "");
            }
            setDescription(data.description || "");
            setUrl(data.url || "");
            // Si tu as un state pour la config du design :
            if (data.rawQrConfig) {
              setQrConfig(data.rawQrConfig);
            }
            setCampagne(data.campagne || "");
            setType(data.type || "Actif");
            setDateExpiration(data.dateExpiration || "");
          }
        } catch (error) {
          console.error("Erreur de récupération :", error);
        }
      };
      fetchQrData();
    } else {
      // 🆕 MODE CRÉATION : Aucun ID dans l'URL, on vide absolument tout !
      setNom("");
      setDescription("");
      setUrl("");
      setCampagne("");
      setType("Actif"); // On force le retour sur "Actif"
      setDateExpiration("");
      setQrConfig(DEFAULT_QR_CONFIG);
    }
  }, [id]);

  // 2. Fonctions pour ouvrir et appliquer
  const openColorPicker = (fieldKey: string) => {
    setActiveColorField(fieldKey);
    // On récupère la couleur actuelle du champ pour que la roue soit bien positionnée
    setTempColor(
      normalizeHexColor(
        (qrConfig[fieldKey as keyof typeof qrConfig] as string) || "#000000",
      ),
    );
    setColorPickerVisible(true);
  };

  // 1. CHARGEMENT : Au montage du composant
  useEffect(() => {
    const loadHistory = async () => {
      try {
        const savedHistory = await AsyncStorage.getItem(STORAGE_KEY);
        if (savedHistory !== null) {
          setColorHistory(JSON.parse(savedHistory));
        }
      } catch (e) {
        console.error("Erreur lors du chargement de l'historique", e);
      }
    };
    loadHistory();
  }, []);
  // 2. SAUVEGARDE : Chaque fois que colorHistory est modifié
  useEffect(() => {
    const saveHistory = async () => {
      try {
        const jsonValue = JSON.stringify(colorHistory);
        await AsyncStorage.setItem(STORAGE_KEY, jsonValue);
      } catch (e) {
        console.error("Erreur lors de la sauvegarde", e);
      }
    };
    saveHistory();
  }, [colorHistory]);

  const applyColor = () => {
    if (!activeColorField) return;
    const safeColor = normalizeHexColor(tempColor);
    setQrConfig((prev) => ({ ...prev, [activeColorField]: safeColor }));
    setColorPickerVisible(false);
    setActiveColorField(null);

    setColorHistory((prevHistory) => {
      const newHistory = [
        tempColor,
        ...prevHistory.filter((c) => c !== tempColor),
      ];
      return newHistory.slice(0, 6);
    });
    closeColorPicker();
  };

  const handleColorChange = (color: string) => {
    setTempColor(normalizeHexColor(color));
  };

  const closeColorPicker = () => {
    setColorPickerVisible(false);
    setActiveColorField(null);
  };

  const statusOptions = [
    { value: "Actif", labelKey: t("status.active") },
    { value: "Inactif", labelKey: t("status.inactive") },
  ];

  // Fonction magique pour mettre à jour une seule option du QR Code
  const updateConfig = (key: string, value: string | boolean) => {
    setQrConfig((prev) => ({ ...prev, [key]: value }));
  };

  // Fonction pour ouvrir la galerie et choisir une image
  const pickImage = async () => {
    // 1. Demander la permission (surtout pour mobile)
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      alert(
        "Désolé, nous avons besoin des permissions de la galerie pour faire cela !",
      );
      return;
    }

    // 2. Ouvrir la galerie
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true, // Permet à l'utilisateur de recadrer son logo en carré
      aspect: [1, 1],
      quality: 0.5, // On réduit un peu la qualité pour ne pas alourdir la base de données
      base64: true, // TRÈS IMPORTANT : On demande le format texte de l'image
    });

    if (!result.canceled && result.assets[0].base64) {
      // 3. On sauvegarde l'image au format lisible par le Web/QR Code
      const imageBase64Uri = `data:image/jpeg;base64,${result.assets[0].base64}`;
      updateConfig("imageUri", imageBase64Uri);
    }
  };

  // --- GESTION DES LIMITES DE L'IMAGE ---
  const MAX_IMAGE_SIZE: Record<string, number> = { L: 7, M: 15, Q: 25, H: 30 };

  // Quand on change la correction d'erreur (EC)
  const handleEcChange = (newEc: string) => {
    updateConfig("ec", newEc);

    // Si la taille de l'image actuelle dépasse la nouvelle limite, on la baisse automatiquement !
    const maxAllowed = MAX_IMAGE_SIZE[newEc];
    if (parseInt(qrConfig.imageSize || "0") > maxAllowed) {
      updateConfig("imageSize", maxAllowed.toString());
    }
  };

  // Quand on tape une taille d'image
  const handleImageSizeChange = (text: string) => {
    if (text === "") {
      updateConfig("imageSize", ""); // Autorise de vider le champ pour effacer
      return;
    }

    const maxAllowed = MAX_IMAGE_SIZE[qrConfig.ec];
    let numVal = parseInt(text);

    // Si on tape un nombre plus grand que la limite, on bloque à la limite
    if (numVal > maxAllowed) {
      updateConfig("imageSize", maxAllowed.toString());
    } else {
      updateConfig("imageSize", text);
    }
  };

  // Fonction pour vérifier le format de l'URL
  const isValidURL = (text: string) => {
    const urlRegex =
      /^(https?:\/\/)?([\da-z\.-]+)\.([a-z\.]{2,6})([\/\w \.-]*)*\/?$/;
    return urlRegex.test(text);
  };

  // Fonction de transformation du state plat vers le JSON complexe attendu
  const generateFinalQRConfig = (dataUrl?: string) => {
    const getGradient = (
      fillType: string,
      gradType: string,
      rot: string,
      color1: string,
      color2: string,
    ) => {
      if (fillType !== "gradient") return null;
      return {
        type: gradType,
        rotation: parseFloat(rot) * (Math.PI / 180) || 0,
        colorStops: [
          { offset: 0, color: color1 },
          { offset: 1, color: color2 },
        ],
      };
    };

    // 1. On l'appelle "draftConfig" pour ne pas confondre avec celle du handleSave
    const draftConfig: any = {
      type: "svg",
      width: parseInt(qrConfig.size) || 240,
      height: parseInt(qrConfig.size) || 240,
      data: dataUrl || url || "https://qramp.fr",
      margin: parseInt(qrConfig.margin) || 0,
      image: qrConfig.imageUri || "",
      qrOptions: { errorCorrectionLevel: qrConfig.ec },
      imageOptions: {
        crossOrigin: "anonymous",
        hideBackgroundDots: qrConfig.hideDots,
        imageSize: parseInt(qrConfig.imageSize) / 100 || 0.3,
        margin: 0,
      },
      backgroundOptions: { color: qrConfig.bgColor },
      dotsOptions: { type: qrConfig.dotsType },
      cornersSquareOptions: { type: qrConfig.cornerType },
      cornersDotOptions: { type: qrConfig.cornerDotType },
    };

    // 2. On modifie "draftConfig"
    if (qrConfig.dotsFillType === "solid") {
      draftConfig.dotsOptions.color = qrConfig.dotsColor;
    } else {
      draftConfig.dotsOptions.gradient = getGradient(
        qrConfig.dotsFillType,
        qrConfig.dotsGradType,
        qrConfig.dotsGradRot,
        qrConfig.dotsGrad1,
        qrConfig.dotsGrad2,
      );
    }

    if (qrConfig.cornerFillType === "solid") {
      draftConfig.cornersSquareOptions.color = qrConfig.cornerColor;
    } else {
      draftConfig.cornersSquareOptions.gradient = getGradient(
        qrConfig.cornerFillType,
        qrConfig.cornerGradType,
        qrConfig.cornerGradRot,
        qrConfig.cornerGrad1,
        qrConfig.cornerGrad2,
      );
    }

    if (qrConfig.cornerDotFillType === "solid") {
      draftConfig.cornersDotOptions.color = qrConfig.cornerDotColor;
    } else {
      draftConfig.cornersDotOptions.gradient = getGradient(
        qrConfig.cornerDotFillType,
        qrConfig.cornerDotGradType,
        qrConfig.cornerDotGradRot,
        qrConfig.cornerDotGrad1,
        qrConfig.cornerDotGrad2,
      );
    }

    // 3. On retourne l'objet nettoyé
    return JSON.parse(JSON.stringify(draftConfig));
  };

  const handleSave = async () => {
    try {
      const userString = await AsyncStorage.getItem("userInfo");
      const userInfo = userString ? JSON.parse(userString) : null;

      if (!nom.trim()) {
        setNomError(true);
        return; // 🛑 Stoppe la fonction, on n'envoie rien à Firebase
      } else if (!url.trim() || !isValidURL(url)) {
        setUrlError(true);
        return; // 🛑 Stoppe la fonction, on n'envoie rien à Firebase
      }

      const isEdit = Boolean(id && action !== "dupliquer");
      if (!isEdit && !draftDocRef.current) {
        draftDocRef.current = doc(collection(db, "qrcodes"));
      }

      const docRef = isEdit
        ? doc(db, "qrcodes", id as string)
        : draftDocRef.current || doc(collection(db, "qrcodes"));

      const token = isEdit ? String(id) : docRef.id;
      const shortUrlBase = "https://scan-7uukry66ma-uc.a.run.app";
      const shortUrl = `${shortUrlBase}/${token}`;

      // 1. On génère la configuration avec l'URL dynamique
      const finalConfig = generateFinalQRConfig(shortUrl);

      if (isEdit) {
        // ✏️ MODE MODIFICATION
        // On crée un objet propre avec uniquement les champs à mettre à jour
        const updateData = {
          nom: nom,
          description: description,
          url: url,
          type: type,
          config: finalConfig, // Ton nouveau design
          rawQrConfig: qrConfig, // Pour recharger le formulaire avec les bonnes valeurs
          campagne: campagne,
          shortUrl: shortUrl,
          token: token,
          dateModification: new Date().toISOString(), // 👈 La date du jour
        };
        await updateDoc(docRef, updateData);
      } else {
        // ➕ MODE CRÉATION
        const qrData = {
          nom: nom,
          description: description,
          campagne: campagne,
          url: url,
          dateExpiration: dateExpiration,
          type: type, // "statique" ou "dynamique"
          config: finalConfig, // Tout le JSON de design !
          rawQrConfig: qrConfig, // Pour recharger le formulaire
          dateCreation: new Date().toISOString(),
          createur:
            `${userInfo?.given_name || ""} ${userInfo?.family_name || ""}`.trim() ||
            "Utilisateur Inconnu",
          createurId: userInfo?.sub || null,
          shortUrl: shortUrl,
          token: token,
        };

        await setDoc(docRef, qrData);
        // Alert.alert("Succès", "QR code créé !");
      }

      // 4. On renvoie l'utilisateur à l'accueil
      router.back();
    } catch (error) {
      console.error("Erreur de sauvegarde :", error);
    }
  };

  // 1. On demande à la WebView/iframe de générer le fichier
  const triggerDownload = (format: string) => {
    // 💡 L'astuce est ici : Si on veut un PDF, on demande un PNG à la librairie du QR Code
    const formatPourLibrairie = format === "pdf" ? "png" : format;

    const jsCode = `
      if (typeof qrCode !== "undefined") {
        qrCode.getRawData("${formatPourLibrairie}").then((blob) => {
          const reader = new FileReader();
          reader.readAsDataURL(blob);
          reader.onloadend = function() {
            const base64data = reader.result;
            // On renvoie à React Native le format FINAL désiré (pdf) avec la donnée image
            window.ReactNativeWebView.postMessage(JSON.stringify({ format: "${format}", data: base64data }));
          }
        });
      }
      true;
    `;

    if (Platform.OS === "web") {
      iframeRef.current?.contentWindow?.postMessage(
        { action: "download", format: format },
        "*",
      );
    } else {
      webviewRef.current?.injectJavaScript(jsCode);
    }
  };

  // 2. On réceptionne le base64 et on sauvegarde (Mobile uniquement)
  const handleWebViewMessage = async (event: {
    nativeEvent: { data: string };
  }) => {
    try {
      // 1. On récupère les données envoyées par la WebView
      const parsedData = JSON.parse(event.nativeEvent.data);
      const format = parsedData.format;
      const data = parsedData.data;

      // Sécurité : on vérifie que l'image a bien été générée
      if (!data || !data.includes(",")) {
        alert("Erreur : L'image n'a pas pu être générée.");
        return;
      }

      // On nettoie le nom (enlève les espaces et caractères spéciaux)
      const nomPropre = (nom || "Campagne").replace(/[^a-zA-Z0-9]/g, "_");
      const nomFichier = `QRCode_${nomPropre}`;

      if (format === "pdf") {
        // 📄 CRÉATION DU PDF (Celui qui fonctionne déjà !)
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
          UTI: "com.adobe.pdf", // Spécifique pour iOS
          dialogTitle: "Enregistrer le PDF",
        });
      } else {
        // 🖼️ GESTION POUR PNG ET SVG

        // On isole uniquement le code Base64 pur
        const base64Code = data.split(",")[1];

        // 🛠️ CHANGEMENT CRUCIAL : On utilise cacheDirectory au lieu de documentDirectory
        // Cela résout 99% des problèmes de permissions de partage sur Android et iOS
        const cheminFichier = `${FileSystem.cacheDirectory}${nomFichier}.${format}`;

        // On crée le fichier physiquement dans le téléphone
        await FileSystem.writeAsStringAsync(cheminFichier, base64Code, {
          encoding: "base64",
        });

        // 🛠️ CHANGEMENT CRUCIAL : Définition stricte des formats pour ne pas froisser l'OS
        const strictMimeType = format === "svg" ? "image/svg+xml" : "image/png";
        const strictUTI = format === "svg" ? "public.svg-image" : "public.png";

        // Lancement du partage
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(cheminFichier, {
            mimeType: strictMimeType,
            UTI: strictUTI,
            dialogTitle: `Enregistrer l'image (${format.toUpperCase()})`,
          });
        } else {
          alert(
            "La fonction de partage n'est pas disponible sur cet appareil.",
          );
        }
      }
    } catch (error) {
      // 🚨 Si le téléphone refuse, il nous affichera exactement pourquoi !
      console.error("Erreur critique de sauvegarde :", error);
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Impossible de partager le fichier";
      alert("Erreur système : " + errorMessage);
    }
  };

  const handleSaveCampagne = async () => {
    // 1. Vérification du champ obligatoire
    if (!newCampagneTitre.trim()) {
      setTitreCampagneError(true);
      return;
    }

    try {
      // 2. Récupérer les infos de l'utilisateur connecté
      const userString = await AsyncStorage.getItem("userInfo");
      const userInfo = userString ? JSON.parse(userString) : null;

      // 3. Préparer le document de la campagne
      const nouvelleCampagneData = {
        titre: newCampagneTitre.trim(),
        description: newCampagneDesc.trim(),
        dateDebut: newCampagneDebut.trim(),
        dateFin: newCampagneFin.trim(),
        dateCreation: new Date().toISOString(),
        createurId: userInfo?.sub || null,
      };

      // 4. Envoi à Firebase dans la collection "campagnes"
      await addDoc(collection(db, "campagnes"), nouvelleCampagneData);

      // 5. On pré-remplit le champ du QR code avec le titre qu'on vient de créer
      setCampagne(newCampagneTitre.trim());

      // 6. Nettoyage du formulaire et fermeture de la modale
      setNewCampagneTitre("");
      setNewCampagneDesc("");
      setNewCampagneDebut("");
      setNewCampagneFin("");
      setTitreCampagneError(false);
      setModalCampagneVisible(false);
    } catch (error) {
      console.error("Erreur lors de la création de la campagne :", error);
      alert("Impossible de créer la campagne. Vérifiez votre connexion.");
    }
  };

  // On récupère la configuration avec les VRAIES valeurs (pour la sauvegarde via handleSave)
  const isEditMode = Boolean(id && action !== "dupliquer");
  if (!isEditMode && !draftDocRef.current) {
    draftDocRef.current = doc(collection(db, "qrcodes"));
  }
  const previewToken = isEditMode ? String(id) : draftDocRef.current?.id || "";
  const previewUrl = previewToken
    ? `https://scan-7uukry66ma-uc.a.run.app/${previewToken}`
    : url || "https://qramp.fr";
  const finalConfig = generateFinalQRConfig(previewUrl);

  // On crée une copie SPÉCIFIQUE pour l'aperçu, où on limite la taille à 240px
  const previewConfig = {
    ...finalConfig,
    width: Math.min(finalConfig.width, 240),
    height: Math.min(finalConfig.height, 240),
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

  // On crée une mini-page web qui va générer le QR Code avec le script officiel
  const qrCodeHtml = `
    <!DOCTYPE html>
    <html lang="fr">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <!-- On importe la vraie librairie depuis le web -->
        <script type="text/javascript" src="https://unpkg.com/qr-code-styling@1.5.0/lib/qr-code-styling.js"></script>
        <style>
            body, html { margin: 0; padding: 0; height: 100%; display: flex; justify-content: center; align-items: center; background-color: transparent; }
            #qr-canvas { width: 100%; height: 100%; display: flex; justify-content: center; align-items: center; }
            /* Force le SVG généré à ne pas déborder */
            svg { max-width: 100%; height: auto; }
        </style>
    </head>
    <body>
        <div id="qr-canvas"></div>
        <script>
            // On injecte ICI la configuration d'aperçu (limitée à 240) !
            const qrCode = new QRCodeStyling(${JSON.stringify(previewConfig)});
            qrCode.append(document.getElementById("qr-canvas"));
            window.addEventListener("message", (event) => {
              if (event.data && event.data.action === "download") {
                if (event.data.format === "pdf") {
                  // Sur navigateur, le plus simple et robuste est de déclencher la fenêtre d'impression
                  window.print();
                } else {
                  // Pour le PNG et SVG, la librairie s'en occupe
                  qrCode.download({ name: "Mon_QRCode", extension: event.data.format });
                }
              }
            });
        </script>
    </body>
    </html>
  `;

  return (
    <>
      <Stack.Screen
        options={{
          title: t("create.title"),
          headerShown: true, // Assure-toi qu'il soit visible
          headerBackVisible: false, // On cache le back par défaut pour utiliser notre propre bouton
        }}
      />
      <View style={{ flex: 1, backgroundColor: "#f5f5f5" }}>
        <ScrollView contentContainerStyle={styles.container}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Text style={styles.backText}>← {t("create.back")}</Text>
          </TouchableOpacity>

          <View style={styles.formBox}>
            <Text style={styles.title}>
              {id
                ? t("qrForm.editTitle", { nom: nom })
                : t("qrForm.createTitle")}
            </Text>

            {/* --- PARTIE 1 : DONNÉES CLASSIQUES --- */}
            <Text style={styles.label}>{t("create.name")} *</Text>
            <TextInput
              style={[
                styles.input,
                nomError && { borderColor: "red", borderWidth: 1 },
              ]}
              testID="input-name"
              value={nom}
              onChangeText={(text) => {
                setNom(text);
                if (text.length > 0) setNomError(false); // Enlève l'erreur quand on tape
              }}
            />
            {/* Le message rouge qui apparaît si nomError est true */}
            {nomError && (
              <Text style={{ color: "red", fontSize: 12, marginBottom: 10 }}>
                Ce champ est obligatoire.
              </Text>
            )}

            <Text style={styles.label}>{t("create.description")}</Text>
            <TextInput
              style={styles.input}
              value={description}
              onChangeText={setDescription}
            />

            <Text style={styles.label}>{t("create.url")} *</Text>
            <TextInput
              style={[
                styles.input,
                urlError ? { borderColor: "red", borderWidth: 1 } : null,
              ]}
              value={url}
              testID="input-url"
              autoCapitalize="none" // Pratique pour les URLs
              keyboardType="url" // Affiche le clavier optimisé pour les URLs sur mobile
              onChangeText={(text) => {
                setUrl(text);
                if (text.length > 0 && isValidURL(text)) setUrlError(false); // Enlève l'erreur quand on tape
              }}
            />
            {urlError && url.length === 0 ? (
              <Text style={{ color: "red", fontSize: 12, marginBottom: 10 }}>
                {t("create.url_required")}
              </Text>
            ) : urlError && !isValidURL(url) ? (
              <Text style={{ color: "red", fontSize: 12, marginBottom: 10 }}>
                {t("create.url_invalid")}
              </Text>
            ) : null}

            <Text style={styles.label}>{t("create.campaign")}</Text>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: 15,
              }}
            >
              {/* 1. LE FAUX INPUT (Bouton qui ouvre la liste) */}
              <TouchableOpacity
                style={[
                  styles.input,
                  { flex: 1, marginBottom: 0, justifyContent: "center" },
                ]}
                onPress={() => setModalSelectionVisible(true)}
              >
                <Text style={{ color: campagne ? "#000" : "#999" }}>
                  {campagne ? campagne : t("create.select_campaign")}
                </Text>
                {/* 🌟 LE BOUTON D'ANNULATION OU LA FLÈCHE */}
                {campagne ? (
                  <TouchableOpacity
                    onPress={() => setCampagne("")} // Ça vide la sélection !
                    style={{ paddingLeft: 10 }} // Petite zone de clic confortable
                  >
                    <Ionicons name="close-circle" size={20} color="#999" />
                  </TouchableOpacity>
                ) : (
                  <Ionicons name="chevron-down" size={20} color="#999" />
                )}
              </TouchableOpacity>

              {/* 2. LE BOUTON AJOUTER (Pour créer une TOUTE NOUVELLE campagne) */}
              <TouchableOpacity
                style={styles.addButton}
                onPress={() => setModalCampagneVisible(true)}
              >
                <Ionicons name="add" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>{t("create.status")}</Text>
            <View style={styles.radioGroup}>
              {statusOptions.map((option) => (
                <TouchableOpacity
                  key={option.value}
                  style={styles.radioButton}
                  onPress={() => setType(option.value)} // 🛡️ SÉCURITÉ : On envoie toujours "Actif" ou "Inactif" en BDD
                >
                  <View
                    style={[
                      styles.radioCircle,
                      type === option.value && styles.radioChecked,
                    ]}
                  />
                  <Text style={styles.radioLabel}>
                    {/* 🌍 TRADUCTION : On affiche le texte traduit uniquement à l'écran */}
                    {t(option.labelKey)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* --- PARTIE 2 : CONFIGURATION QR CODE STYLING --- */}
            <Text style={styles.sectionTitle}>{t("create.styling")}</Text>

            {/* OPTIONS PRINCIPALES */}
            <Accordion title={t("create.main_options")}>
              <Text style={styles.label}>{t("create.qr_size")}</Text>
              <TextInput
                style={styles.input}
                value={qrConfig.size}
                onChangeText={(t) => updateConfig("size", t)}
                keyboardType="numeric"
              />

              <Text style={styles.label}>{t("create.margin")}</Text>
              <TextInput
                style={styles.input}
                value={qrConfig.margin}
                onChangeText={(t) => updateConfig("margin", t)}
                keyboardType="numeric"
              />

              <Text style={styles.label}>{t("create.error_correction")}</Text>

              <Dropdown
                style={styles.dropdown}
                placeholderStyle={styles.placeholderStyle}
                selectedTextStyle={styles.selectedTextStyle}
                data={ecData}
                maxHeight={300}
                labelField="label"
                valueField="value"
                placeholder={t("common.select")}
                value={qrConfig.ec}
                onChange={(item) => {
                  handleEcChange(item.value);
                }}
              />
            </Accordion>

            {/* OPTIONS D'IMAGE */}
            <Accordion title={t("create.image_options")}>
              <Text style={styles.label}>{t("create.center_image")}</Text>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  marginBottom: 15,
                }}
              >
                <TouchableOpacity
                  style={[styles.fakeFileButton, { flex: 1, marginBottom: 0 }]}
                  onPress={pickImage}
                >
                  <Text style={styles.fakeFileText}>
                    {qrConfig.imageUri
                      ? t("create.change_image")
                      : t("create.browse_gallery")}
                  </Text>
                </TouchableOpacity>

                {/* Petit aperçu du logo si une image est sélectionnée */}
                {qrConfig.imageUri ? (
                  <TouchableOpacity
                    onPress={() => updateConfig("imageUri", "")}
                  >
                    <Text
                      style={{ marginLeft: 15, color: "red", fontSize: 24 }}
                    >
                      🗑️
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              <Text style={styles.label}>
                {t("create.image_size", { max: MAX_IMAGE_SIZE[qrConfig.ec] })}
              </Text>
              <TextInput
                style={styles.input}
                value={qrConfig.imageSize}
                onChangeText={handleImageSizeChange}
                keyboardType="numeric"
              />

              <View style={styles.switchRow}>
                <Text style={styles.label}>{t("create.hide_dots")}</Text>
                <Switch
                  value={qrConfig.hideDots}
                  onValueChange={(v) => updateConfig("hideDots", v)}
                />
              </View>
            </Accordion>

            {/* OPTIONS DES POINTS */}
            <Accordion title={t("create.dots_options")}>
              <Text style={styles.label}>{t("create.dots_style")}</Text>
              <View style={styles.pickerContainer}>
                <Dropdown
                  style={styles.dropdown}
                  placeholderStyle={styles.placeholderStyle}
                  selectedTextStyle={styles.selectedTextStyle}
                  data={dotsData}
                  maxHeight={300}
                  labelField="label"
                  valueField="value"
                  placeholder={t("common.select")}
                  value={qrConfig.dotsType}
                  onChange={(item) => updateConfig("dotsType", item.value)}
                />
              </View>

              <Text style={styles.label}>{t("create.fill_type")}</Text>
              <View style={styles.pickerContainer}>
                <Dropdown
                  style={styles.dropdown}
                  placeholderStyle={styles.placeholderStyle}
                  selectedTextStyle={styles.selectedTextStyle}
                  data={colorData}
                  maxHeight={300}
                  labelField="label"
                  valueField="value"
                  placeholder={t("common.select")}
                  value={qrConfig.dotsFillType}
                  onChange={(item) => updateConfig("dotsFillType", item.value)}
                />
              </View>

              {qrConfig.dotsFillType === "solid" ? (
                <View>
                  <Text style={styles.label}>{t("create.solid_color")}</Text>
                  <TouchableOpacity
                    style={styles.colorRowClickable}
                    onPress={() => openColorPicker("dotsColor")}
                  >
                    <View
                      style={[
                        styles.colorPreview,
                        { backgroundColor: qrConfig.dotsColor },
                      ]}
                    />
                    <Text style={styles.colorValueText}>
                      {qrConfig.dotsColor}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View>
                  <Text style={styles.label}>{t("create.gradient_color")}</Text>
                  <View style={styles.colorRowGroup}>
                    <ColorField
                      label={t("create.gradient_color_1")}
                      value={qrConfig.dotsGrad1}
                      onPress={() => openColorPicker("dotsGrad1")}
                    />
                    <ColorField
                      label={t("create.gradient_color_2")}
                      value={qrConfig.dotsGrad2}
                      onPress={() => openColorPicker("dotsGrad2")}
                    />
                  </View>
                </View>
              )}
            </Accordion>

            {/* OPTIONS DE FOND */}
            <Accordion title={t("create.bg_options")}>
              <ColorField
                label={t("create.bg_color")}
                value={qrConfig.bgColor}
                onPress={() => openColorPicker("bgColor")}
              />
            </Accordion>

            {/* OPTIONS DES Angles 1 */}
            <Accordion title={t("create.corner_options_external")}>
              <Text style={styles.label}>{t("create.corner_style")}</Text>
              <View style={styles.pickerContainer}>
                <Dropdown
                  style={styles.dropdown}
                  placeholderStyle={styles.placeholderStyle}
                  selectedTextStyle={styles.selectedTextStyle}
                  data={cornerData}
                  maxHeight={300}
                  labelField="label"
                  valueField="value"
                  placeholder={t("common.select")}
                  value={qrConfig.cornerType}
                  onChange={(item) => updateConfig("cornerType", item.value)}
                />
              </View>

              <Text style={styles.label}>{t("create.fill_type")}</Text>
              <View style={styles.pickerContainer}>
                <Dropdown
                  style={styles.dropdown}
                  placeholderStyle={styles.placeholderStyle}
                  selectedTextStyle={styles.selectedTextStyle}
                  data={colorData}
                  maxHeight={300}
                  labelField="label"
                  valueField="value"
                  placeholder={t("common.select")}
                  value={qrConfig.cornerFillType}
                  onChange={(item) =>
                    updateConfig("cornerFillType", item.value)
                  }
                />
              </View>

              {qrConfig.cornerFillType === "solid" ? (
                <View>
                  <ColorField
                    label={t("create.solid_color")}
                    value={qrConfig.cornerColor}
                    onPress={() => openColorPicker("cornerColor")}
                  />
                </View>
              ) : (
                <View>
                  <Text style={styles.label}>{t("create.gradient_color")}</Text>
                  <View style={styles.colorRowGroup}>
                    <ColorField
                      label={t("create.gradient_color_1")}
                      value={qrConfig.cornerGrad1}
                      onPress={() => openColorPicker("cornerGrad1")}
                    />
                    <ColorField
                      label={t("create.gradient_color_2")}
                      value={qrConfig.cornerGrad2}
                      onPress={() => openColorPicker("cornerGrad2")}
                    />
                  </View>
                </View>
              )}
            </Accordion>

            {/* OPTIONS DES Angles 2 */}
            <Accordion title={t("create.corner_options_internal")}>
              <Text style={styles.label}>{t("create.corner_style")}</Text>
              <View style={styles.pickerContainer}>
                <Dropdown
                  style={styles.dropdown}
                  placeholderStyle={styles.placeholderStyle}
                  selectedTextStyle={styles.selectedTextStyle}
                  data={cornerData2}
                  maxHeight={300}
                  labelField="label"
                  valueField="value"
                  placeholder={t("common.select")}
                  value={qrConfig.cornerDotType}
                  onChange={(item) => updateConfig("cornerDotType", item.value)}
                />
              </View>

              <Text style={styles.label}>{t("create.fill_type")}</Text>
              <View style={styles.pickerContainer}>
                <Dropdown
                  style={styles.dropdown}
                  placeholderStyle={styles.placeholderStyle}
                  selectedTextStyle={styles.selectedTextStyle}
                  data={colorData}
                  maxHeight={300}
                  labelField="label"
                  valueField="value"
                  placeholder={t("common.select")}
                  value={qrConfig.cornerFillType}
                  onChange={(item) =>
                    updateConfig("cornerFillType", item.value)
                  }
                />
              </View>

              {qrConfig.cornerDotFillType === "solid" ? (
                <View>
                  <ColorField
                    label={t("create.solid_color")}
                    value={qrConfig.cornerDotColor}
                    onPress={() => openColorPicker("cornerDotColor")}
                  />
                </View>
              ) : (
                <View>
                  <Text style={styles.label}>{t("create.gradient_color")}</Text>
                  <View style={styles.colorRowGroup}>
                    <ColorField
                      label={t("create.gradient_color_1")}
                      value={qrConfig.cornerDotGrad1}
                      onPress={() => openColorPicker("cornerDotGrad1")}
                    />
                    <ColorField
                      label={t("create.gradient_color_2")}
                      value={qrConfig.cornerDotGrad2}
                      onPress={() => openColorPicker("cornerDotGrad2")}
                    />
                  </View>
                </View>
              )}
            </Accordion>

            <TouchableOpacity
              testID="btn-submit"
              style={styles.submitButton}
              onPress={handleSave}
            >
              <Text style={styles.submitText}>{t("create.save_config")}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
        {/* --- LE BOUTON FLOTTANT D'APERÇU --- */}
        <TouchableOpacity
          style={styles.fabApercu}
          onPress={() => setPreviewVisible(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="eye" size={28} color="#FFFFFF" />
        </TouchableOpacity>

        {/* --- LA MODALE D'APERÇU --- */}
        <Modal
          animationType="slide"
          transparent={true}
          visible={previewVisible}
          onRequestClose={() => setPreviewVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {t("create.live_preview")}
                </Text>
                <TouchableOpacity onPress={() => setPreviewVisible(false)}>
                  <Text style={styles.closeModalText}>✕</Text>
                </TouchableOpacity>
              </View>

              {/* LE VRAI QR CODE GÉNÉRÉ VIA WEBVIEW OU IFRAME */}
              <View
                style={{
                  width: 250,
                  height: 250,
                  backgroundColor: "transparent",
                  marginBottom: 20,
                }}
              >
                {Platform.OS === "web" ? (
                  <iframe
                    ref={iframeRef}
                    srcDoc={qrCodeHtml}
                    style={{
                      width: "100%",
                      height: "100%",
                      border: "none",
                      backgroundColor: "transparent",
                    }}
                    title="Aperçu QR Code"
                  />
                ) : (
                  <WebView
                    ref={webviewRef}
                    originWhitelist={["*"]}
                    source={{ html: qrCodeHtml }}
                    style={{ backgroundColor: "transparent" }}
                    scrollEnabled={false}
                    onMessage={handleWebViewMessage}
                  />
                )}
              </View>

              {/* NOUVEAU : BOUTONS DE TÉLÉCHARGEMENT */}
              <Text style={{ fontWeight: "bold", marginBottom: 10 }}>
                {t("create.download")} :
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "center",
                  gap: 10,
                  marginBottom: 20,
                }}
              >
                <TouchableOpacity
                  style={styles.downloadBtn}
                  onPress={() => triggerDownload("png")}
                >
                  <Text style={styles.downloadBtnText}>PNG</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.downloadBtn}
                  onPress={() => triggerDownload("svg")}
                >
                  <Text style={styles.downloadBtnText}>SVG</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.downloadBtn}
                  onPress={() => triggerDownload("pdf")}
                >
                  <Text style={styles.downloadBtnText}>PDF</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setPreviewVisible(false)}
              >
                <Text style={styles.closeButtonText}>
                  {t("create.close_preview")}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* --- LA MODALE DE SÉLECTION DE COULEUR --- */}
        <Modal
          animationType="fade"
          transparent={true}
          visible={colorPickerVisible}
          onRequestClose={closeColorPicker}
        >
          <View style={styles.colorModalOverlay}>
            <View style={styles.colorModalContent}>
              <Text style={styles.modalTitle}>{t("create.choose_color")}</Text>

              <View style={styles.colorWheelContainer}>
                <ColorPicker
                  key={activeColorField ?? "default-color-field"}
                  color={tempColor}
                  onColorChange={handleColorChange}
                  onColorChangeComplete={handleColorChange}
                  thumbSize={30}
                  sliderSize={30}
                  noSnap={true}
                  row={false}
                  useNativeLayout={true}
                  useNativeDriver={false}
                />
              </View>

              {tempColor === "#000000" && (
                <Text
                  style={{
                    color: "#666",
                    textAlign: "center",
                    fontStyle: "italic",
                    marginBottom: 10,
                    paddingHorizontal: 20,
                  }}
                >
                  {t("create.black_warning")}
                </Text>
              )}

              {/* --- NOUVELLE SECTION : HISTORIQUE DES COULEURS --- */}
              {colorHistory.length > 0 && (
                <View style={styles.historyContainer}>
                  <Text style={styles.historyTitle}>
                    {t("create.recent_colors")}
                  </Text>
                  <View style={styles.historyRow}>
                    {colorHistory.map((color, index) => (
                      <TouchableOpacity
                        key={index}
                        style={[
                          styles.historyColorCircle,
                          { backgroundColor: color },
                          tempColor === color &&
                            styles.historyColorCircleSelected, // Ajoute une bordure si sélectionnée
                        ]}
                        onPress={() => setTempColor(color)} // Applique la couleur de l'historique
                      />
                    ))}
                  </View>
                </View>
              )}
              {/* -------------------------------------------------- */}

              <TextInput
                style={[
                  styles.colorValueText,
                  {
                    textAlign: "center",
                    borderWidth: 1,
                    borderColor: "#ddd",
                    paddingVertical: 5,
                    paddingHorizontal: 15,
                    borderRadius: 8,
                    marginTop: 10,
                    marginBottom: 5,
                  },
                ]}
                value={tempColor.toUpperCase()}
                onChangeText={(text) => {
                  const formatted = text.replace(/[^A-Fa-f0-9#]/g, "");
                  setTempColor(formatted);
                }}
                onEndEditing={(e) => {
                  setTempColor(normalizeHexColor(e.nativeEvent.text));
                }}
                maxLength={7}
              />

              <View style={styles.colorModalButtons}>
                <TouchableOpacity
                  style={styles.colorModalButton}
                  onPress={closeColorPicker}
                >
                  <Text style={styles.colorModalButtonText}>
                    {t("create.cancel")}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.colorModalButton,
                    styles.colorModalButtonPrimary,
                  ]}
                  onPress={applyColor}
                >
                  <Text
                    style={[
                      styles.colorModalButtonText,
                      styles.colorModalButtonTextPrimary,
                    ]}
                  >
                    {t("create.apply")}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* --- MODALE DE CRÉATION DE CAMPAGNE --- */}
        <Modal
          animationType="slide"
          transparent={true}
          visible={modalCampagneVisible}
          onRequestClose={() => setModalCampagneVisible(false)}
        >
          {/* 1. LE FOND GRIS : Devient un TouchableOpacity qui ferme tout */}
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => {
              Keyboard.dismiss(); // Baisse le clavier
              setModalCampagneVisible(false); // Ferme la popup
            }}
          >
            {/* 2. LA BOÎTE BLANCHE : Devient aussi un TouchableOpacity avec une fonction vide */}
            <TouchableOpacity
              style={styles.modalContent}
              activeOpacity={1}
              onPress={() => {}} // 👈 Le fameux "bouclier" qui protège l'intérieur !
            >
              <Text style={styles.modalTitle}>{t("create.new_campaign")}</Text>

              <Text style={styles.modalLabel}>{t("create.title")} *</Text>
              <TextInput
                style={[
                  styles.modalInput,
                  titreCampagneError && { borderColor: "red", borderWidth: 1 },
                ]}
                value={newCampagneTitre}
                onChangeText={(t) => {
                  setNewCampagneTitre(t);
                  if (t.length > 0) setTitreCampagneError(false);
                }}
                placeholder={t("create.title_placeholder")}
              />
              {titreCampagneError && (
                <Text style={styles.errorText}>
                  {t("create.title_required")}
                </Text>
              )}

              <Text style={styles.modalLabel}>{t("create.description")}</Text>
              <TextInput
                style={[styles.modalInput, styles.modalInputMultiline]}
                value={newCampagneDesc}
                onChangeText={setNewCampagneDesc}
                placeholder={t("create.description_placeholder")}
                multiline={true}
              />

              {/* --- DATE DE DÉBUT --- */}
              <Text style={styles.modalLabel}>{t("create.start_date")}</Text>
              <TouchableOpacity
                style={[styles.modalInput, { justifyContent: "center" }]}
                onPress={() => setShowPickerDebut(true)}
              >
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Text style={{ fontSize: 16, color: "#333" }}>
                    {dateDebut.toLocaleDateString(i18n.language)}
                  </Text>
                  <Ionicons name="calendar-outline" size={20} color="#999" />
                </View>
              </TouchableOpacity>

              {showPickerDebut && (
                <View
                  style={
                    Platform.OS === "ios" ? styles.iosPickerContainer : null
                  }
                >
                  {Platform.OS === "ios" && (
                    <TouchableOpacity
                      style={styles.iosCloseButton}
                      onPress={() => setShowPickerDebut(false)}
                    >
                      <Text style={styles.iosCloseButtonText}>
                        {t("create.finish")}
                      </Text>
                    </TouchableOpacity>
                  )}
                  <DateTimePicker
                    value={dateDebut}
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
                onPress={() => setShowPickerFin(true)}
              >
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Text style={{ fontSize: 16, color: "#333" }}>
                    {dateFin.toLocaleDateString(i18n.language)}
                  </Text>
                  <Ionicons name="calendar-outline" size={20} color="#999" />
                </View>
              </TouchableOpacity>

              {showPickerFin && (
                <View
                  style={
                    Platform.OS === "ios" ? styles.iosPickerContainer : null
                  }
                >
                  {Platform.OS === "ios" && (
                    <TouchableOpacity
                      style={styles.iosCloseButton}
                      onPress={() => setShowPickerFin(false)}
                    >
                      <Text style={styles.iosCloseButtonText}>
                        {t("create.finish")}
                      </Text>
                    </TouchableOpacity>
                  )}
                  <DateTimePicker
                    value={dateFin}
                    mode="date"
                    display={Platform.OS === "ios" ? "spinner" : "default"}
                    onChange={onChangeFin}
                    locale={i18n.language}
                  />
                </View>
              )}

              {/* 3. LES BOUTONS D'ACTION (Que j'ai remis !) */}
              <View style={styles.modalActionRow}>
                <TouchableOpacity
                  style={[styles.modalBtn, styles.modalBtnCancel]}
                  onPress={() => setModalCampagneVisible(false)}
                >
                  <Text style={styles.modalBtnCancelText}>
                    {t("create.cancel")}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalBtn, styles.modalBtnSubmit]}
                  onPress={handleSaveCampagne}
                >
                  <Text style={styles.modalBtnSubmitText}>
                    {t("create.create")}
                  </Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
        {/* 3. LA MODAL DE SÉLECTION */}
        <Modal
          visible={modalSelectionVisible}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setModalSelectionVisible(false)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setModalSelectionVisible(false)}
          >
            <View style={styles.selectionModalContent}>
              <Text style={styles.modalTitle}>
                {t("create.select_campaign")}
              </Text>

              {/* --- NOUVEAU CONTENEUR AVEC HAUTEUR MAX --- */}
              <View style={styles.listWrapper}>
                <FlatList
                  data={campagnesExistantes}
                  keyExtractor={(item, index) => index.toString()}
                  nestedScrollEnabled={true} // Important pour le scroll fluide sur Android
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={styles.selectionItem}
                      onPress={() => {
                        setCampagne(item);
                        setModalSelectionVisible(false);
                      }}
                    >
                      <Text style={styles.selectionText}>{item}</Text>
                      {campagne === item && (
                        <Ionicons name="checkmark" size={20} color="#007AFF" />
                      )}
                    </TouchableOpacity>
                  )}
                  ListEmptyComponent={
                    <Text style={styles.emptyText}>
                      {t("create.no_campaigns")}
                    </Text>
                  }
                />
              </View>

              {/* Le bouton fermer reste FIXE en bas */}
              <TouchableOpacity
                style={[styles.closeButton, { marginTop: 15 }]}
                onPress={() => setModalSelectionVisible(false)}
              >
                <Text style={styles.closeButtonText}>{t("create.close")}</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      </View>
    </>
  );
}
