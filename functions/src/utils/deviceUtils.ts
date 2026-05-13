/**
 * Logique utilitaire pour le traitement des appareils
 */

export const getDeviceLabel = (typeAppareil: any): string => {
  let rawUa = "";

  // Gestion des formats (String ou Map de headers)
  if (typeof typeAppareil === "string") {
    rawUa = typeAppareil;
  } else if (typeof typeAppareil === "object" && typeAppareil !== null) {
    rawUa = typeAppareil["user-agent"] || typeAppareil["User-Agent"] || "";
  }

  const ua = String(rawUa).toLowerCase();

  if (ua.includes("android")) {
    return "Android";
  } else if (
    ua.includes("iphone") ||
    ua.includes("ipad") ||
    ua.includes("ipod")
  ) {
    return "iOS";
  } else {
    return "Desktop";
  }
};
