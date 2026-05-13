// --- Sous-interfaces pour la précision ---

interface ColorStop {
  color: string;
  offset: number;
}

interface GradientOptions {
  type: "linear" | "radial";
  rotation: number;
  colorStops: ColorStop[];
}

interface CornerOptions {
  color: string;
  type: "dot" | "square" | "extra-rounded" | "rounded";
}

// --- Interface principale de la Config ---

export interface QrConfig {
  width: number;
  height: number;
  data: string;
  margin: number;
  image: string;
  qrOptions: {
    type: "svg" | "canvas";
    errorCorrectionLevel: "L" | "M" | "Q" | "H";
  };
  imageOptions: {
    hideBackgroundDots: boolean;
    imageSize: number;
    margin: number;
    crossOrigin: "anonymous" | "use-credentials";
  };
  dotsOptions: {
    type:
      | "rounded"
      | "dots"
      | "classy"
      | "classy-rounded"
      | "square"
      | "extra-rounded";
    color?: string; // Optionnel si gradient présent
    gradient?: GradientOptions;
  };
  backgroundOptions: {
    color: string;
  };
  cornersSquareOptions: CornerOptions;
  cornersDotOptions: CornerOptions;
}

// --- L'interface globale de ton QR Code ---

export interface QrInfo {
  id?: string;
  nom: string;
  url_cible: string;
  campagne: string;
  type: "Actif" | "Inactif" | "Archivé";
  dateCreation?: any;
  config: QrConfig; // On utilise l'interface définie au-dessus
}

export interface ScanData {
  id?: string;
  date: { seconds: number; nanoseconds: number };
  type_appareil: string;
  localisation: string;
  resultat: number;
  qrcode_id: string;
  navigateur: string;
}

export interface UserData {
  id?: string;
  nom: string;
  prenom: string;
  email: string;
  role: string;
  derniere_connexion?: any;
}
