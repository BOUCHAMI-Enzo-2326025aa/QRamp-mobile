import { RoleModal } from "@/components/modal/RoleModal";
import {
  SortModal,
  SortOption,
  SortOptionType,
} from "@/components/modal/SortModal";
import { UserData } from "@/src/types";
import { Ionicons } from "@expo/vector-icons";
import { Redirect } from "expo-router";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  updateDoc,
} from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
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
import { useAuth } from "../../context/AuthContext";
import { db } from "../../src/config/firebase";

export default function AdministrationScreen() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const { t, i18n } = useTranslation();

  const { user, isLoading: isAuthLoading } = useAuth();
  const role = (user?.role || "").toLowerCase();
  const canAccessAdmin = role === "admin";

  const [selectedUser, setSelectedUser] = useState<any>(null);

  // 🎛️ ÉTATS DES FILTRES
  const [modalFilterVisible, setModalFilterVisible] = useState(false);
  // Par défaut
  const [activeFilters, setActiveFilters] = useState<string[]>([
    "admin",
    "consultant",
  ]);

  // Fonction pour cocher/décocher un filtre
  const toggleFilter = (role: string) => {
    setActiveFilters(
      (prev) =>
        prev.includes(role)
          ? prev.filter((f) => f !== role) // Décoche
          : [...prev, role], // Coche
    );
  };

  // ⚡️ ÉTATS POUR LE TRI
  const [sortModalVisible, setSortModalVisible] = useState(false);
  const [sortOption, setSortOption] = useState<SortOptionType>("nom_asc"); // Tri par défaut
  const userSortOptions = React.useMemo<SortOption[]>(
    () => [
      { id: "nom_asc", label: "Nom (A - Z)" },
      { id: "nom_desc", label: "Nom (Z - A)" },
      { id: "prenom_asc", label: "Prénom (A - Z)" },
      { id: "prenom_desc", label: "Prénom (Z - A)" },
      { id: "date_desc", label: "Connexion (Plus récente)" },
      { id: "date_asc", label: "Connexion (Plus ancienne)" },
    ],
    [t],
  );

  // recherche
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchVisible, setIsSearchVisible] = useState(false);

  // ⚡️ SÉPARATION DES ÉTATS DES MODALES
  const [menuVisible, setMenuVisible] = useState(false);
  const [roleModalVisible, setRoleModalVisible] = useState(false);

  // Récupération des utilisateurs depuis Firebase
  useEffect(() => {
    if (!canAccessAdmin) {
      setLoading(false);
      return;
    }
    const fetchUsers = async () => {
      try {
        const querySnapshot = await getDocs(collection(db, "user"));
        const usersList: UserData[] = [];

        querySnapshot.forEach((doc) => {
          usersList.push({ id: doc.id, ...doc.data() } as UserData);
        });

        setUsers(usersList);
      } catch (error) {
        console.error(
          "Erreur lors de la récupération des utilisateurs :",
          error,
        );
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, [canAccessAdmin]);

  // ⚡️ LA LOGIQUE DE TRI ET FILTRE
  const sortedUsers = useMemo(() => {
    // 1. D'abord, on filtre les utilisateurs selon les rôles cochés
    let result = users.filter((user) => activeFilters.includes(user.role));

    // Petite fonction pour extraire les millisecondes de Firebase de façon sécurisée
    const getMillis = (timestamp: any) => {
      if (!timestamp) return 0;
      return timestamp.toMillis
        ? timestamp.toMillis()
        : new Date(timestamp).getTime();
    };

    // 2. Ensuite, on trie le résultat filtré
    switch (sortOption) {
      case "nom_asc":
        result.sort((a, b) => a.nom.localeCompare(b.nom));
        break;
      case "nom_desc":
        result.sort((a, b) => b.nom.localeCompare(a.nom));
        break;
      case "prenom_asc":
        result.sort((a, b) => a.prenom.localeCompare(b.prenom));
        break;
      case "prenom_desc":
        result.sort((a, b) => b.prenom.localeCompare(a.prenom));
        break;
      case "date_desc":
        result.sort(
          (a, b) =>
            getMillis(b.derniere_connexion) - getMillis(a.derniere_connexion),
        );
        break;
      case "date_asc":
        result.sort(
          (a, b) =>
            getMillis(a.derniere_connexion) - getMillis(b.derniere_connexion),
        );
        break;
    }
    return result;
  }, [users, sortOption, activeFilters]);

  const formatLastConnection = (timestamp: any) => {
    if (!timestamp) return "Jamais connecté";
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return `${date.toLocaleDateString(i18n.language)} ${t("user.a")} ${date.toLocaleTimeString(i18n.language, { hour: "2-digit", minute: "2-digit" })}`;
  };

  const handleDelete = () => {
    if (!selectedUser) return;

    const executeDeletion = async () => {
      try {
        await deleteDoc(doc(db, "user", selectedUser.id));
        setUsers((prevUsers) =>
          prevUsers.filter((user) => user.id !== selectedUser.id),
        );
        setMenuVisible(false);
      } catch (error) {
        console.error("Erreur de suppression :", error);
        if (Platform.OS === "web") {
          window.alert("Erreur : Impossible de supprimer cet utilisateur.");
        } else {
          Alert.alert("Erreur", "Impossible de supprimer cet utilisateur.");
        }
      }
    };

    if (Platform.OS === "web") {
      const isConfirmed = window.confirm(
        `Êtes-vous sûr de vouloir supprimer ${selectedUser.nom} ${selectedUser.prenom} ? Cette action est irréversible.`,
      );
      if (isConfirmed) executeDeletion();
    } else {
      Alert.alert(
        "Confirmer la suppression",
        `Êtes-vous sûr de vouloir supprimer ${selectedUser.nom} ${selectedUser.prenom} ? Cette action est irréversible.`,
        [
          { text: "Annuler", style: "cancel" },
          { text: "Supprimer", style: "destructive", onPress: executeDeletion },
        ],
      );
    }
  };

  // ⚡️ LA VRAIE FONCTION DE MISE À JOUR FIREBASE FUSIONNÉE
  const handleSaveRole = async (userId: string, newRole: string) => {
    if (!selectedUser) return;

    let roleForDB = "";
    if (newRole === "Administrateur") roleForDB = "admin";
    else if (newRole === "Consultant") roleForDB = "consultant";
    else roleForDB = newRole;

    try {
      // 1. Mise à jour de Firestore
      await updateDoc(doc(db, "user", selectedUser.id), {
        role: roleForDB,
      });

      // 2. Mise à jour de l'affichage local
      setUsers((prevUsers) =>
        prevUsers.map((user) =>
          user.id === selectedUser.id ? { ...user, role: roleForDB } : user,
        ),
      );

      // 3. Fermeture de la pop-up
      setRoleModalVisible(false);
    } catch (error) {
      console.error("Erreur de modification de rôle :", error);
      if (Platform.OS === "web") {
        window.alert("Erreur : Impossible de modifier le rôle de l'agent.");
      } else {
        Alert.alert("Erreur", "Impossible de modifier le rôle de l'agent.");
      }
    }
  };

  const handleSearch = (text: string) => {
    setSearchQuery(text);
  };

  const userAAfficher = (sortedUsers || []).filter((item) => {
    if (!searchQuery) return true; // Si on ne cherche rien, on garde tout

    const lowerCaseQuery = searchQuery.toLowerCase();

    // Ajoutez un ? après l'attribut au cas où un champ serait indéfini
    const matchName = item.nom?.toLowerCase().includes(lowerCaseQuery);
    const matchFirstName = item.prenom?.toLowerCase().includes(lowerCaseQuery);
    const matchEmail = item.email?.toLowerCase().includes(lowerCaseQuery);
    const matchRole = item.role?.toLowerCase().includes(lowerCaseQuery);

    return matchName || matchFirstName || matchEmail || matchRole;
  });

  const renderItem = ({ item }: { item: UserData }) => (
    <View style={styles.userCard}>
      <View style={styles.userInfo}>
        <Text style={styles.userName}>
          {item.nom} {item.prenom}
        </Text>
        <Text style={styles.userEmail}>{item.email}</Text>
        <View style={styles.detailsContainer}>
          <Text style={styles.userRole}>
            {t("user.role")} : {item.role}
          </Text>
          <Text style={styles.userDate}>
            {t("user.last_connection")} :{" "}
            {formatLastConnection(item.derniere_connexion)}
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.actionButton}
        onPress={() => {
          setSelectedUser(item);
          setMenuVisible(true); // On ouvre seulement le menu
        }}
      >
        <Ionicons name="ellipsis-horizontal" size={24} color="#333" />
      </TouchableOpacity>
    </View>
  );

  if (isAuthLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }
  if (!user) return <Redirect href="/login" />;
  if (!canAccessAdmin) return <Redirect href="/(tabs)" />;

  return (
    <View style={styles.container}>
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
              placeholder={t("user.rechercher")}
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
            <Text style={styles.mainTitle}>{t("user.gestion_droits")}</Text>
            {/* ENSEMBLE DES BOUTONS DU HEADER */}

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

              {/* Bouton Filtre (existant) */}
              <TouchableOpacity
                style={{ padding: 5 }}
                onPress={() => setModalFilterVisible(true)}
              >
                <Ionicons
                  name="filter"
                  size={26}
                  color={activeFilters.length < 2 ? "#007AFF" : "#333"}
                />
                {activeFilters.length !== 2 && activeFilters.length > 0 && (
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

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
        </View>
      ) : userAAfficher.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons name="qr-code-outline" size={50} color="#ccc" />
          <Text style={styles.emptyText}>{t("user.aucun_utilisateur")}</Text>
        </View>
      ) : (
        <FlatList
          data={userAAfficher}
          keyExtractor={(item) => item.id!}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              {t("user.aucun_utilisateur_trouve")}
            </Text>
          }
        />
      )}

      {/* MODAL DU MENU DES ACTIONS */}
      <Modal visible={menuVisible} transparent={true} animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setMenuVisible(false)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {t("user.actions")} : {selectedUser?.nom}
            </Text>

            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => {
                setMenuVisible(false); // Ferme le menu
                setTimeout(() => setRoleModalVisible(true), 100); // Ouvre la pop-up de rôle avec un micro-délai pour la fluidité
              }}
            >
              <Ionicons name="pencil-outline" size={22} color="#007AFF" />
              <Text style={styles.actionText}>{t("user.modifier_role")}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionRow, { borderBottomWidth: 0 }]}
              onPress={handleDelete}
            >
              <Ionicons name="trash-outline" size={22} color="#FF3B30" />
              <Text style={[styles.actionText, { color: "#FF3B30" }]}>
                {t("user.supprimer")}
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* POP-UP DE MODIFICATION DE RÔLE */}
      <RoleModal
        visible={roleModalVisible}
        user={selectedUser}
        onClose={() => setRoleModalVisible(false)}
        onSave={handleSaveRole}
      />
      {/* 🚨 POP-UP DE TRI */}
      <SortModal
        visible={sortModalVisible}
        onClose={() => setSortModalVisible(false)}
        currentSort={sortOption}
        onSelectSort={(newSort) => setSortOption(newSort)}
        options={userSortOptions}
      />

      {/* 🚨 POP-UP DE FILTRE */}
      <Modal
        visible={modalFilterVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setModalFilterVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setModalFilterVisible(false)}
        >
          {/* 1. On OUVRE la boîte de la modale ici */}
          <TouchableOpacity
            style={styles.modalContent}
            activeOpacity={1}
            onPress={() => {}}
          >
            {/* 2. On place TOUT le contenu à l'intérieur */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 15,
              }}
            >
              <Text style={[styles.modalTitle, { marginBottom: 0 }]}>
                Filtrer par rôle
              </Text>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setModalFilterVisible(false)}
              >
                {/* Ne pas oublier l'icône de la croix ! */}
                <Ionicons name="close" size={24} color="#999" />
              </TouchableOpacity>
            </View>

            {/* Checkbox Admin */}
            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => toggleFilter("admin")}
            >
              <Ionicons
                name={
                  activeFilters.includes("admin")
                    ? "checkbox"
                    : "square-outline"
                }
                size={24}
                color={activeFilters.includes("admin") ? "#007AFF" : "#8E8E93"}
              />
              <Text style={styles.actionText}>{t("user.administrateurs")}</Text>
            </TouchableOpacity>

            {/* Checkbox Consultant */}
            <TouchableOpacity
              style={[styles.actionRow, { borderBottomWidth: 0 }]}
              onPress={() => toggleFilter("consultant")}
            >
              <Ionicons
                name={
                  activeFilters.includes("consultant")
                    ? "checkbox"
                    : "square-outline"
                }
                size={24}
                color={
                  activeFilters.includes("consultant") ? "#007AFF" : "#8E8E93"
                }
              />
              <Text style={styles.actionText}>{t("user.consultants")}</Text>
            </TouchableOpacity>
            {/* BOUTON VALIDER (Toujours visible en bas) */}
            <TouchableOpacity
              style={[
                styles.modalBtn,
                styles.modalBtnSubmit,
                { marginTop: 20 },
              ]}
              onPress={() => {
                setModalFilterVisible(false);
              }}
            >
              <Text style={styles.modalBtnSubmitText}>
                {t("user.appliquer_filtres")}
              </Text>
            </TouchableOpacity>
            {/* 3. On FERME la boîte de la modale à la toute fin */}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F2F2F7" },
  centerContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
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
  loaderContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  listContainer: { padding: 15 },
  userCard: {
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
  userInfo: { flex: 1, marginRight: 10 },
  userName: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    flex: 1,
    marginRight: 10,
  },
  userEmail: { fontSize: 14, color: "#666", marginBottom: 8 },
  detailsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  userRole: {
    fontSize: 12,
    fontWeight: "500",
    color: "#007AFF",
    backgroundColor: "#E5F1FF",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 5,
    overflow: "hidden",
  },
  userDate: { fontSize: 12, color: "#8E8E93" },
  actionButton: { padding: 5, marginLeft: "auto" },
  emptyText: {
    textAlign: "center",
    marginTop: 20,
    color: "#666",
    fontSize: 16,
  },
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
  closeButton: {
    position: "absolute",
    top: 15, // Espace depuis le haut
    right: 15, // Espace depuis la droite
    zIndex: 1, // S'assure que le bouton reste cliquable au-dessus du reste
  },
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
});
