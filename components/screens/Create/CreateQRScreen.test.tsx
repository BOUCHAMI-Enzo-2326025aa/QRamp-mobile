import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import React from "react";
import CreateQRScreen from "./CreateQRScreen";

// On empêche Jest de charger le vrai fichier de config Firebase
// On lui donne un objet vide à la place pour "db"
jest.mock("../../../src/config/firebase", () => ({
  db: {},
}));

jest.mock("expo-router", () => ({
  Stack: {
    Screen: () => null,
  },
  // On simule le hook useRouter pour qu'il renvoie les fonctions de navigation
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  // Hook appelé au focus de l'écran: on le neutralise pour ce test unitaire/intégration
  useFocusEffect: jest.fn(),
  // On garde l'objet global router au cas où il serait utilisé ailleurs
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  },
  // Si tu utilises des paramètres d'URL (ex: id)
  useLocalSearchParams: jest.fn().mockReturnValue({}),
}));

// 2. Mock direct du SDK Firebase
jest.mock("firebase/firestore", () => ({
  getFirestore: jest.fn(),
  collection: jest.fn((db, nomCollection) => nomCollection),
  doc: jest.fn(() => ({ id: "draft-id" })),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  orderBy: jest.fn(),
  query: jest.fn(),
  setDoc: jest.fn(),
  updateDoc: jest.fn(),
  addDoc: jest.fn(),
}));

import { setDoc } from "firebase/firestore";

describe("Écran CreateQRScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("doit enregistrer le QR code avec la bonne URL lors de la soumission", async () => {
    // --- ÉTAPE 1 : PRÉPARATION ---
    (setDoc as any).mockResolvedValue(undefined);

    render(<CreateQRScreen />);

    // --- ÉTAPE 2 : INTERACTION ---
    const nameInput = screen.getByTestId("input-name");
    const urlInput = screen.getByTestId("input-url");
    const submitButton = screen.getByTestId("btn-submit");

    fireEvent.changeText(nameInput, "QR de test");
    fireEvent.changeText(urlInput, "https://example.com/");
    fireEvent.press(submitButton);

    // --- ÉTAPE 3 : VÉRIFICATIONS ---
    await waitFor(() => {
      expect(setDoc).toHaveBeenCalledTimes(1);
    });

    expect(setDoc).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        url: "https://example.com/",
      }),
    );
  });
});
