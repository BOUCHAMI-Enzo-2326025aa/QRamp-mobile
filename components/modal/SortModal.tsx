import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";

// Définition de TOUS les types de tris possibles pour toute l'application
export type SortOptionType =
  | "nom_asc"
  | "nom_desc"
  | "prenom_asc"
  | "prenom_desc"
  | "date_desc"
  | "date_asc"
  | "DC_asc"
  | "DC_desc"
  | "scans_asc" 
  | "scans_desc";

// On définit à quoi ressemble une option
export interface SortOption {
  id: SortOptionType;
  label: string;
}

interface SortModalProps {
  visible: boolean;
  onClose: () => void;
  currentSort: SortOptionType;
  onSelectSort: (sort: SortOptionType) => void;
  options: SortOption[]; // 👈 NOUVELLE PROP : La page parent fournira sa propre liste
}

export const SortModal = ({
  visible,
  onClose,
  currentSort,
  onSelectSort,
  options, // 👈 On récupère les options ici
}: SortModalProps) => {
  return (
    <Modal transparent={true} visible={visible} animationType="fade">
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <View style={styles.container}>
          <Text style={styles.title}>Trier par</Text>

          {/* 👇 On boucle sur les options fournies par le parent */}
          {options.map((option) => (
            <TouchableOpacity
              key={option.id}
              style={styles.optionRow}
              onPress={() => {
                onSelectSort(option.id);
                onClose();
              }}
            >
              <Text
                style={[
                  styles.optionText,
                  currentSort === option.id && styles.selectedText,
                ]}
              >
                {option.label}
              </Text>
              {currentSort === option.id && (
                <Ionicons name="checkmark" size={24} color="#007AFF" />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  container: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 40,
  },
  title: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 15,
    color: "#333",
    textAlign: "center",
  },
  optionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  optionText: { fontSize: 16, color: "#333" },
  selectedText: { color: "#007AFF", fontWeight: "600" },
});
