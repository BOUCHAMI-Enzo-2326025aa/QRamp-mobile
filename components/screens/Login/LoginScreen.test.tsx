import { fireEvent, render, waitFor } from "@testing-library/react-native";
import React from "react";
import LoginScreen from "../../../app/login";

// --- 1. MOCK DE PLATFORM (Doit être complet pour éviter le crash 'select') ---
jest.mock("react-native/Libraries/Utilities/Platform", () => {
  const platform = {
    OS: "web",
    select: jest.fn((dict: any) => dict.web || dict.default),
    Version: 1,
  };

  return {
    __esModule: true,
    default: platform,
    ...platform,
  };
});

// --- 2. VARIABLES DE CONTRÔLE (Pour manipuler les retours Keycloak) ---
let mockResponse: any = null;
const mockPromptAsync = jest.fn();
const mockExchangeCodeAsync = jest.fn();
const mockReplace = jest.fn();
const mockGetItem = jest.fn();
const mockSetItem = jest.fn();
const mockGetDoc = jest.fn();
const mockUpdateDoc = jest.fn();
const mockSetDoc = jest.fn();

// --- 3. MOCK DES DÉPENDANCES ---
jest.mock("expo-auth-session", () => ({
  useAutoDiscovery: jest.fn(() => ({ authorizationEndpoint: "http://mock" })),
  makeRedirectUri: jest.fn(() => "qramp://"),
  exchangeCodeAsync: (config: any, discovery: any) =>
    mockExchangeCodeAsync(config, discovery),
  useAuthRequest: jest.fn(() => [
    { codeVerifier: "mock-verifier" },
    mockResponse, // On utilise notre variable pour changer l'état durant le test
    mockPromptAsync,
  ]),
}));

// Mock du routeur
jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

// Mock Firebase & Storage (à garder)
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: (...args: any[]) => mockGetItem(...args),
  setItem: (...args: any[]) => mockSetItem(...args),
}));

jest.mock("jwt-decode", () => ({
  jwtDecode: jest.fn(() => ({
    sub: "123",
    groups: ["grp_qramp"],
  })),
}));

jest.mock("../../../src/config/firebase", () => ({ db: {} }));
jest.mock("firebase/firestore", () => ({
  doc: jest.fn(),
  getDoc: (...args: any[]) => mockGetDoc(...args),
  updateDoc: (...args: any[]) => mockUpdateDoc(...args),
  setDoc: (...args: any[]) => mockSetDoc(...args),
}));

// Mock de WebBrowser
jest.mock("expo-web-browser", () => ({
  maybeCompleteAuthSession: jest.fn(),
}));

// --- 2. LES TESTS D'INTÉGRATION ---

describe("LoginScreen Integration Tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockResponse = null;
    mockGetItem.mockResolvedValue(null);
    mockSetItem.mockResolvedValue(null);
    mockExchangeCodeAsync.mockResolvedValue({ accessToken: "default-token" });
    mockGetDoc.mockResolvedValue({ exists: () => true });
    mockUpdateDoc.mockResolvedValue(undefined);
    mockSetDoc.mockResolvedValue(undefined);
  });

  it("doit afficher le bouton de connexion Keycloak", () => {
    const { getByText } = render(<LoginScreen />);
    expect(getByText("Connexion Keycloak")).toBeTruthy();
  });

  it("doit afficher une erreur si la popup web est bloquée", async () => {
    mockPromptAsync.mockResolvedValueOnce({ type: "dismiss" });

    const { getByText, findByText } = render(<LoginScreen />);

    fireEvent.press(getByText("Connexion Keycloak"));

    // findByText va attendre que le state change et que le texte apparaisse
    const errorMessage = await findByText(
      /Le navigateur a bloqué la fenêtre de connexion/i,
    );
    expect(errorMessage).toBeTruthy();
  });

  it("doit réussir la connexion et appeler Firestore", async () => {
    // 1. Simuler le clic qui réussit
    mockPromptAsync.mockResolvedValueOnce({ type: "success" });

    // 2. Simuler que le hook reçoit maintenant la réponse "success"
    // On change la valeur de la réponse pour le prochain rendu
    mockResponse = { type: "success", params: { code: "123" } };

    mockExchangeCodeAsync.mockResolvedValueOnce({
      accessToken: "mock-token",
    });

    const { getByText, rerender } = render(<LoginScreen />);

    fireEvent.press(getByText("Connexion Keycloak"));

    // 3. Forcer un re-rendu pour que le useEffect voie le nouveau "mockResponse"
    rerender(<LoginScreen />);

    await waitFor(() => {
      expect(mockExchangeCodeAsync).toHaveBeenCalled();
      expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
      expect(mockUpdateDoc).toHaveBeenCalled();
    });
  });

  it("doit réussir la connexion, sauvegarder les infos et rediriger vers (tabs)", async () => {
    mockPromptAsync.mockResolvedValueOnce({ type: "success" });
    mockResponse = { type: "success", params: { code: "mock-auth-code" } };

    mockExchangeCodeAsync.mockResolvedValueOnce({
      accessToken: "mock-access-token",
    });

    const { getByText, rerender } = render(<LoginScreen />);

    fireEvent.press(getByText("Connexion Keycloak"));
    rerender(<LoginScreen />);

    await waitFor(() => {
      expect(mockExchangeCodeAsync).toHaveBeenCalled();
      expect(mockSetItem).toHaveBeenCalled();
      expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
    });
  });
});
