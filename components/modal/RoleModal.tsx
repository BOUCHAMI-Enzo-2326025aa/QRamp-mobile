import { UserData } from "@/src/types";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface RoleModalProps {
  visible: boolean;
  user: UserData | null;
  onClose: () => void;
  onSave: (userId: string, newRole: string) => void;
}

export const RoleModal = ({
  visible,
  user,
  onClose,
  onSave,
}: RoleModalProps) => {
  const [selectedRole, setSelectedRole] = useState<string>("");

  // Pré-sélectionne le rôle de l'utilisateur dès que la pop-up s'ouvre
  useEffect(() => {
    if (user) {
      setSelectedRole(user.role);
    }
  }, [user]);

  if (!user) return null;

  return (
    <Modal transparent={true} visible={visible} animationType="fade">
      <View style={modalStyles.overlay}>
        <View style={modalStyles.container}>
          <Text style={modalStyles.title}>Modifier le rôle</Text>
          <Text style={modalStyles.subtitle}>
            Agent : {user.prenom} {user.nom}
          </Text>

          {/* BOUTONS RADIOS */}
          <View style={modalStyles.radioGroup}>
            {["Administrateur", "Consultant"].map((role) => (
              <TouchableOpacity
                key={role}
                style={modalStyles.radioOption}
                onPress={() => setSelectedRole(role)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={
                    selectedRole === role
                      ? "radio-button-on"
                      : "radio-button-off"
                  }
                  size={24}
                  color={selectedRole === role ? "#007AFF" : "#666"}
                />
                <Text style={modalStyles.radioText}>{role}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* BOUTONS D'ACTION */}
          <View style={modalStyles.actionButtons}>
            <TouchableOpacity style={modalStyles.cancelBtn} onPress={onClose}>
              <Text style={modalStyles.cancelBtnText}>Annuler</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={modalStyles.saveBtn}
              onPress={() => onSave(user.id!, selectedRole)}
            >
              <Text style={modalStyles.saveBtnText}>Enregistrer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)", // Fond semi-transparent assombri
    justifyContent: "center",
    alignItems: "center",
  },
  container: {
    backgroundColor: "#fff",
    width: "80%",
    padding: 20,
    borderRadius: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  title: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 14,
    color: "#666",
    marginBottom: 20,
  },
  radioGroup: {
    marginBottom: 25,
  },
  radioOption: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
  },
  radioText: {
    fontSize: 16,
    marginLeft: 10,
    color: "#333",
  },
  actionButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 15, // Espace entre les boutons
  },
  cancelBtn: {
    paddingVertical: 8,
    paddingHorizontal: 15,
  },
  cancelBtnText: {
    color: "#FF3B30", // Rouge standard iOS pour annuler/supprimer
    fontSize: 16,
    fontWeight: "500",
  },
  saveBtn: {
    backgroundColor: "#007AFF",
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 8,
  },
  saveBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});
