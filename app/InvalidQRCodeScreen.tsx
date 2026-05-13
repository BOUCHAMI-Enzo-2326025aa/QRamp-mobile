import React from "react";
import { useTranslation } from "react-i18next";
import { Button, StyleSheet, Text, View } from "react-native";

export default function InvalidQRCodeScreen() {
  const { t, i18n } = useTranslation();

  // Fonction pour basculer manuellement la langue pour tester
  const toggleLanguage = () => {
    const nextLang = i18n.language === "fr" ? "en" : "fr";
    i18n.changeLanguage(nextLang);
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.iconContainer}>
          <Text style={styles.emojiIcon}>❌</Text>
        </View>
        <Text style={styles.title}>{t("qrInvalid.title")}</Text>
        <Text style={styles.description}>{t("qrInvalid.description")}</Text>
      </View>
      {/* Petit bouton de test pour voir la magie opérer */}
      <View style={{ marginTop: 40 }}>
        <Button title={t("common.switchLang")} onPress={toggleLanguage} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // ... (Garde les mêmes styles qu'avant)
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingVertical: 50,
    paddingHorizontal: 30,
    alignItems: "center",
    width: "100%",
    maxWidth: 400,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  iconContainer: { marginBottom: 24 },
  emojiIcon: { fontSize: 70 },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 12,
    textAlign: "center",
  },
  description: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 24,
  },
});
