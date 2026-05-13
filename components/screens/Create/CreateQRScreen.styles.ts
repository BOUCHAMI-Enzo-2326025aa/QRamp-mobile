import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: "#f5f5f5",
    padding: 20,
    alignItems: "center",
  },
  backButton: { alignSelf: "flex-start", marginBottom: 20 },
  backText: { color: "#007AFF", fontSize: 16, fontWeight: "600" },
  formBox: {
    width: "100%",
    maxWidth: 600,
    backgroundColor: "white",
    padding: 25,
    borderRadius: 12,
    boxShadow: "0px 4px 12px rgba(0,0,0,0.05)",
  },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 25, color: "#333" },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginTop: 20,
    marginBottom: 15,
    color: "#007AFF",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    paddingBottom: 5,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#555",
    marginBottom: 8,
    marginTop: 5,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 15,
    backgroundColor: "#fafafa",
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    marginBottom: 15,
    overflow: "hidden",
    backgroundColor: "#fafafa",
  },
  picker: { height: 50, width: "100%" },
  radioGroup: { flexDirection: "row", marginBottom: 20, gap: 20 },
  radioButton: { flexDirection: "row", alignItems: "center" },
  radioCircle: {
    height: 20,
    width: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#007AFF",
    marginRight: 8,
  },
  radioChecked: { backgroundColor: "#007AFF" },
  radioLabel: { fontSize: 16, color: "#333" },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    marginBottom: 10,
  },
  fakeFileButton: {
    backgroundColor: "#eee",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#ddd",
  },
  fakeFileText: { color: "#555", fontWeight: "bold" },
  colorPreview: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ddd",
    marginRight: 10,
  },
  colorRowClickable: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 10,
    backgroundColor: "#fafafa",
  },
  colorRowGroup: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 15,
  },
  colorValueText: {
    fontSize: 16,
    color: "#333",
    fontWeight: "500",
  },
  submitButton: {
    backgroundColor: "#007AFF",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 20,
  },
  submitText: { color: "white", fontSize: 16, fontWeight: "bold" },
  floatingButton: {
    position: "absolute",
    bottom: 30,
    right: 30,
    backgroundColor: "#333",
    paddingVertical: 15,
    paddingHorizontal: 25,
    borderRadius: 30,
    boxShadow: "0px 4px 10px rgba(0,0,0,0.3)",
    elevation: 5,
  },
  floatingButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "white",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 25,
    alignItems: "center",
    boxShadow: "0px -4px 15px rgba(0,0,0,0.1)",
  },
  modalHeader: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 30,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
  },
  //modalTitle: {
  // fontSize: 18,
  // fontWeight: "bold",
  // marginBottom: 15,
  // textAlign: "center",
  //},
  closeModalText: {
    fontSize: 24,
    color: "#888",
    padding: 10,
  },
  closeButton: {
    marginTop: 30,
    width: "100%",
    padding: 15,
    backgroundColor: "#eee",
    borderRadius: 8,
    alignItems: "center",
  },
  closeButtonText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#333",
  },
  colorModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 20,
  },
  //modalOverlay: {
  // flex: 1,
  // backgroundColor: "rgba(0, 0, 0, 0.5)", // Fond assombri
  // justifyContent: "flex-end", // Fait apparaître la modal en bas de l'écran
  //},
  colorModalContent: {
    backgroundColor: "white",
    padding: 25,
    borderRadius: 15,
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    boxShadow: "0px 10px 30px rgba(0,0,0,0.2)",
  },
  colorWheelContainer: {
    height: 260,
    marginTop: 10,
    marginBottom: 30,
  },
  colorModalButtons: {
    flexDirection: "row",
    gap: 10,
    marginTop: 20,
  },
  colorModalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    backgroundColor: "#eee",
  },
  colorModalButtonPrimary: {
    backgroundColor: "#007AFF",
  },
  colorModalButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#333",
  },
  colorModalButtonTextPrimary: {
    color: "white",
  },
  previewButton: {
    padding: 10,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    // Assurez-vous d'avoir une couleur d'icône/texte contrastée si le fond est transparent
  },
  fixedBottomRight: {
    // Positionnement absolu dans un coin (ajustez selon vos besoins précis)
    position: "absolute",
    bottom: 150, // Ajustez la distance du bas
    right: 30, // Ajustez la distance de la droite
    zIndex: 100, // Pour s'assurer qu'il est au-dessus des champs de saisie
  },
  previewContentHover: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5, // Espace entre icône et texte
  },
  previewTextHover: {
    color: "white", // Couleur de texte contrastée (No hex)
    fontWeight: "bold",
    fontSize: 16,
  },
  fabApercu: {
    position: "absolute",
    bottom: 45, // Ajustez si nécessaire pour ne pas cacher le bouton "Enregistrer"
    right: 20,
    backgroundColor: "#87a4c4", // Bleu iOS classique (ou votre couleur principale)
    width: 50,
    height: 50,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 8, // Pour l'ombre sur Android
  },
  addButton: {
    backgroundColor: "#007AFF", // Utilisez la couleur primaire de votre app
    height: 50, // Ajustez pour correspondre à la hauteur de votre `styles.input`
    width: 50,
    marginLeft: 10,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  downloadBtn: {
    backgroundColor: "#333",
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 6,
  },
  downloadBtnText: {
    color: "#FFF",
    fontWeight: "bold",
  },
  historyContainer: {
    width: "100%",
    marginVertical: 10,
    alignItems: "center",
  },
  historyTitle: {
    fontSize: 12,
    color: "#666",
    marginBottom: 8,
  },
  historyRow: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 10, // Si React Native récent, sinon utilisez des marges sur les cercles
  },
  historyColorCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    marginHorizontal: 5, // Au cas où `gap` n'est pas supporté sur votre version
  },
  historyColorCircleSelected: {
    borderWidth: 2,
    borderColor: "#000", // Met en évidence la couleur si elle est sélectionnée
  },
  selectionModalContent: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: "80%", // Empêche la liste de prendre tout l'écran
  },
  selectionItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  selectionText: {
    fontSize: 16,
    color: "#333",
  },
  // --- STYLES EXCLUSIFS MODAL CAMPAGNE ---
  modalLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#4A4A4A",
    marginTop: 15,
    marginBottom: 8,
  },
  modalInput: {
    width: "100%",
    minHeight: 50, // 👈 C'est ici qu'on règle le problème de la finesse !
    backgroundColor: "#F9F9FB",
    borderWidth: 1,
    borderColor: "#E5E5EA",
    borderRadius: 12, // Bords bien arrondis façon iOS
    paddingHorizontal: 15,
    fontSize: 16,
    color: "#333",
  },
  modalInputMultiline: {
    minHeight: 100, // Plus grand pour la description
    paddingTop: 15, // Important pour iOS avec multiline
    textAlignVertical: "top", // Force le texte en haut sur Android
  },
  errorText: {
    color: "#FF3B30",
    fontSize: 12,
    marginTop: 5,
    marginBottom: -5,
  },
  modalActionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 25,
    gap: 10, // Espace automatiquement les boutons (fonctionne sur les versions récentes de RN)
  },
  modalBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  modalBtnCancel: {
    backgroundColor: "#F2F2F7",
  },
  modalBtnSubmit: {
    backgroundColor: "#007AFF", // Bleu classique (ou mets la couleur de ta marque)
  },
  modalBtnCancelText: {
    color: "#007AFF",
    fontSize: 16,
    fontWeight: "600",
  },
  modalBtnSubmitText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  iosPickerContainer: {
    backgroundColor: "#eee",
    borderRadius: 15,
    marginTop: 10,
  },
  iosCloseButton: {
    alignItems: "flex-end",
    padding: 10,
    backgroundColor: "#f8f8f8",
    borderTopLeftRadius: 15,
    borderTopRightRadius: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#ddd",
  },
  iosCloseButtonText: {
    color: "#007AFF",
    fontWeight: "600",
    fontSize: 16,
  },
  scrollContainer: {
    maxHeight: 200, // 💡 Ajuste cette valeur selon la place que tu veux laisser
    marginTop: 5,
    borderWidth: 1,
    borderColor: "#f0f0f0", // Un petit contour pour montrer que c'est une zone à part
    borderRadius: 8,
    backgroundColor: "#f9f9f9", // Un fond légèrement différent pour la lisibilité
  },
  listWrapper: {
    width: '100%',
    maxHeight: 300, // 💡 Limite la liste à 300 pixels de haut
    borderWidth: 1,
    borderColor: '#F0F0F0',
    borderRadius: 10,
    marginTop: 10,
    backgroundColor: '#FAFAFA', // Fond légèrement grisé pour délimiter la zone
  },

  emptyText: {
    textAlign: "center",
    color: "#999",
    marginTop: 20,
    paddingBottom: 20,
  },
  dropdown: {
  height: 50,
  borderColor: 'gray', // À adapter avec la couleur de bordure de vos TextInput
  borderWidth: 1,
  borderRadius: 8,
  paddingHorizontal: 8,
  marginBottom: 15, // Espace sous le dropdown
  backgroundColor: 'white',
},
placeholderStyle: {
  fontSize: 16,
  color: 'gray',
},
selectedTextStyle: {
  fontSize: 16,
  color: 'black', // À adapter à votre thème
},
});
