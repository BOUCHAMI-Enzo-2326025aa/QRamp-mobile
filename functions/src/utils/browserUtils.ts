/**
 * Logique utilitaire pour le traitement des navigateurs
 */

export const getBrowserLabel = (navigateur: any): string => {
  let rawUa = "";

  // Gestion des formats (String ou Map de headers)
  if (typeof navigateur === "string") {
    rawUa = navigateur;
  } else if (typeof navigateur === "object" && navigateur !== null) {
    rawUa = navigateur["user-agent"] || navigateur["User-Agent"] || "";
  }

  const ua = String(rawUa).toLowerCase();

  if (ua.includes("edg") || ua.includes("edgios")) {
    return "Edge";
  } else if (ua.includes("chrome") || ua.includes("crios")) {
    return "Chrome";
  } else if (ua.includes("firefox") || ua.includes("fxios")) {
    return "Firefox";
  } else if (
    ua.includes("safari") &&
    !ua.includes("chrome") &&
    !ua.includes("crios")
  ) {
    return "Safari";
  } else {
    return "Navigateur inconnu";
  }
};
