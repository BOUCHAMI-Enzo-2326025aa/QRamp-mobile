import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { collection, getDocs, query, where } from "firebase/firestore";
import { jwtDecode } from "jwt-decode";
import { createContext, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";
import { db } from "../src/config/firebase";

const AuthContext = createContext<any>(null);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<{
    id: string;
    email: string;
    role: string;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // 1. On sort la fonction pour pouvoir l'appeler depuis le LoginScreen
  const refreshAuth = async () => {
    setIsLoading(true); // Optionnel : on remet en chargement pendant la synchro
    try {
      let token: string | null = null;
      if (Platform.OS === "web") {
        token = await AsyncStorage.getItem("keycloak_access_token");
      } else {
        token = await SecureStore.getItemAsync("keycloak_access_token");
      }

      if (!token) {
        setUser(null);
        return;
      }

      const decoded: any = jwtDecode(token);
      const email = decoded.email || decoded.preferred_username || "";
      let role = "consultant";

      if (email) {
        const q = query(collection(db, "user"), where("email", "==", email));
        const snap = await getDocs(q);

        if (!snap.empty) {
          const dbRole = String(
            snap.docs[0].data().role || "consultant",
          ).toLowerCase();
          role = dbRole === "admin" ? "admin" : "consultant";
        }
      }

      setUser({
        id: decoded.sub || "",
        email,
        role,
      });
    } catch (error) {
      console.error("ERREUR AUTH:", error);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Le useEffect appelle juste notre fonction au démarrage
  useEffect(() => {
    refreshAuth();
  }, []);

  // 3. LA CLÉ : On ajoute "refreshAuth" dans le value du Provider !
  return (
    <AuthContext.Provider value={{ user, isLoading, refreshAuth }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth doit être dans un <AuthProvider>");
  return context;
};
