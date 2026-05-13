import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Localization from "expo-localization";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import en from "./i18n/en.json";
import fr from "./i18n/fr.json";

const STORE_LANGUAGE_KEY = "settings.lang";

// Ce plugin personnalisé permet de chercher la langue sauvegardée,
// ou de rabattre sur la langue du téléphone par défaut.
const languageDetectorPlugin = {
  type: "languageDetector" as const,
  async: true,
  init: () => {},
  detect: async function (callback: (lang: string) => void) {
    try {
      // 1. On regarde si l'utilisateur a choisi une langue manuellement
      const language = await AsyncStorage.getItem(STORE_LANGUAGE_KEY);
      if (language) {
        return callback(language);
      } else {
        // 2. Sinon on prend la langue par défaut de l'appareil
        const deviceLang = Localization.getLocales()[0].languageCode;
        return callback(deviceLang || "fr");
      }
    } catch (error) {
      console.log("Erreur lecture langue", error);
      return callback("fr");
    }
  },
  cacheUserLanguage: async function (language: string) {
    try {
      await AsyncStorage.setItem(STORE_LANGUAGE_KEY, language);
    } catch (error) {
      console.log("Erreur sauvegarde langue", error);
    }
  },
};

const resources = {
  fr: { translation: fr },
  en: { translation: en },
};

i18n
  .use(initReactI18next)
  .use(languageDetectorPlugin)
  .init({
    resources,
    fallbackLng: "fr", // Langue de secours si la langue n'est pas gérée
    interpolation: {
      escapeValue: false, // React gère déjà la protection contre les failles XSS
    },
  });

export default i18n;
