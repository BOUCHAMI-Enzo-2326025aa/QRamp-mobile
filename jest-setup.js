import mockAsyncStorage from "@react-native-async-storage/async-storage/jest/async-storage-mock";

// 1. AsyncStorage
jest.mock("@react-native-async-storage/async-storage", () => mockAsyncStorage);

// 2. WebView (Le coupable actuel)
// On simule WebView par une simple View vide pour que React puisse le "rendre" sans crash
jest.mock("react-native-webview", () => {
  const { View } = require("react-native");
  return {
    WebView: (props) => <View {...props} />,
  };
});

// 3. DateTimePicker
jest.mock("@react-native-community/datetimepicker", () => {
  const { View } = require("react-native");
  return (props) => <View {...props} />;
});

// 4. Picker
jest.mock("@react-native-picker/picker", () => {
  const { View } = require("react-native");
  return {
    Picker: (props) => <View {...props} />,
  };
});

// 5. Vector Icons (Ionicons, etc.)
jest.mock("@expo/vector-icons", () => ({
  Ionicons: "Ionicons",
  MaterialIcons: "MaterialIcons",
}));

// 6. Color Picker (si besoin)
jest.mock("react-native-wheel-color-picker", () => {
  const { View } = require("react-native");
  return (props) => <View {...props} />;
});
