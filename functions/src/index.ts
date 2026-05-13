import * as admin from "firebase-admin";
import { onRequest } from "firebase-functions/v2/https"; // Import v2
import { getBrowserLabel } from "./utils/browserUtils";
import { getDeviceLabel } from "./utils/deviceUtils"; // Import de la fonction utilitaire pour le type d'appareil

const geoip = require("geoip-lite");

admin.initializeApp();
const db = admin.firestore();

// En v2, on définit les options directement dans le premier argument
export const scan = onRequest(
  { maxInstances: 5, memory: "512MiB" },
  async (req, res) => {
    // 1. Récupération du TOKEN
    const token = req.path.split("/").pop();

    // 2. 🛡️ CORRECTION : On cible UNIQUEMENT le texte du user-agent, pas tout l'objet
    const userAgent = req.headers["user-agent"] || "Inconnu";

    // 3. 🌍 DÉTECTION DE L'ADRESSE IP ET DU PAYS
    // Sur Google Cloud / Firebase, la vraie IP de l'utilisateur est cachée dans "x-forwarded-for"
    let rawIp =
      req.headers["x-forwarded-for"] ||
      req.headers["fastly-client-ip"] ||
      req.ip;
    let clientIp = "";

    if (typeof rawIp === "string") {
      clientIp = rawIp.split(",")[0].trim();
    } else if (Array.isArray(rawIp)) {
      clientIp = rawIp[0];
    }

    let pays = "Inconnu";

    if (clientIp) {
      // Plan A : Utilisation de geoip-lite (Rapide et local)
      const geo = geoip.lookup(clientIp);
      if (geo && geo.country) {
        pays = geo.country;
      } else {
        // Plan B : Si geoip-lite rate (souvent le cas avec les IPv6 mobiles)
        try {
          // Attention: Native fetch() nécessite Node.js version 18 ou supérieure
          const response = await fetch(`http://ip-api.com/json/${clientIp}`);
          const geoData = await response.json();

          if (geoData && geoData.status === "success" && geoData.countryCode) {
            pays = geoData.countryCode; // Renvoie "FR", "BE", etc.
          }
        } catch (e) {
          console.error("Erreur avec l'API de géolocalisation de secours :", e);
        }
      }
    }

    // 1. On prépare les deux versions de la page HTML
    const htmlFr = `
    <!DOCTYPE html>
    <html lang="fr">
    <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>QR Code Invalide</title><style>body { margin: 0; padding: 20px; background-color: #F3F4F6; font-family: sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; box-sizing: border-box; } .card { background-color: #FFFFFF; border-radius: 20px; padding: 50px 30px; text-align: center; width: 100%; max-width: 400px; box-shadow: 0 4px 15px rgba(0,0,0,0.05); } .icon { font-size: 70px; margin-bottom: 24px; display: block; } .title { font-size: 22px; font-weight: 700; color: #111827; margin-bottom: 12px; } .desc { font-size: 16px; color: #6B7280; line-height: 1.5; margin: 0; }</style></head>
    <body>
      <div class="card"><span class="icon">❌</span><h1 class="title">Oups, fausse piste !</h1><p class="desc">Il semblerait que ce QR code soit inactif ou qu'il ait expiré.</p></div>
    </body>
    </html>`;

    const htmlEn = `
    <!DOCTYPE html>
    <html lang="en">
    <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Invalid QR Code</title><style>body { margin: 0; padding: 20px; background-color: #F3F4F6; font-family: sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; box-sizing: border-box; } .card { background-color: #FFFFFF; border-radius: 20px; padding: 50px 30px; text-align: center; width: 100%; max-width: 400px; box-shadow: 0 4px 15px rgba(0,0,0,0.05); } .icon { font-size: 70px; margin-bottom: 24px; display: block; } .title { font-size: 22px; font-weight: 700; color: #111827; margin-bottom: 12px; } .desc { font-size: 16px; color: #6B7280; line-height: 1.5; margin: 0; }</style></head>
    <body>
      <div class="card"><span class="icon">❌</span><h1 class="title">Oops, wrong way!</h1><p class="desc">It seems that this QR code is inactive or has expired.</p></div>
    </body>
    </html>`;

    // Détection de la langue du navigateur externe
    const meilleureLangue = req.acceptsLanguages("fr", "en");

    // Si la meilleure langue trouvée est l'anglais, on passe en anglais.
    // Dans TOUS les autres cas on met le français.
    const isEnglish = meilleureLangue === "en";

    const htmlToSend = isEnglish ? htmlEn : htmlFr;

    // Vérification de base
    if (!token || token === "scan") {
      res.status(404).send(htmlToSend);
      return;
    }

    const deviceFormatted = getDeviceLabel(userAgent);
    const navigateur = getBrowserLabel(userAgent);

    try {
      const qrRef = db.collection("qrcodes").doc(token);
      const qrDoc = await qrRef.get();

      // SCÉNARIO A : QR Code introuvable
      if (!qrDoc.exists) {
        await db.collection("qrscan").add({
          qrcode_id: token,
          resultat: 0,
          date: admin.firestore.FieldValue.serverTimestamp(),
          type_appareil: deviceFormatted, // C'est maintenant du texte clair !
          localisation: pays, // On enregistre le pays !
          navigateur: navigateur, // On enregistre le navigateur détecté
        });

        res.status(404).send(htmlToSend);
        return;
      }

      const qrData = qrDoc.data();
      const urlCible = qrData?.url_cible || qrData?.url;

      // 🛑 SCÉNARIO B : Vérification de l'état du QR Code
      const etatQrCode = qrData?.type;

      if (etatQrCode === "Inactif" || etatQrCode === "Archivé") {
        await db.collection("qrscan").add({
          qrcode_id: token,
          resultat: 0, // Enregistré comme un échec
          date: admin.firestore.FieldValue.serverTimestamp(),
          type_appareil: deviceFormatted,
          localisation: pays,
          navigateur: navigateur,
        });

        // Redirection vers ta future page de QR code expiré/invalide
        res.status(404).send(htmlToSend);
        return;
      }

      // SCÉNARIO C : QR Code trouvé mais pas d'URL cible
      if (!urlCible) {
        await db.collection("qrscan").add({
          qrcode_id: token,
          resultat: 0,
          date: admin.firestore.FieldValue.serverTimestamp(),
          type_appareil: deviceFormatted,
          localisation: pays,
          navigateur: navigateur,
        });

        res.status(404).send(htmlToSend);
        return;
      }

      // SCÉNARIO D : Succès !
      await db.collection("qrscan").add({
        qrcode_id: token,
        resultat: 1,
        date: admin.firestore.FieldValue.serverTimestamp(),
        type_appareil: deviceFormatted,
        localisation: pays,
        navigateur: navigateur,
      });

      // COMPTEUR DE SCANS GLOBAL
      await qrRef.update({
        scans: admin.firestore.FieldValue.increment(1),
      });

      res.redirect(302, urlCible);
    } catch (error) {
      console.error("Erreur critique :", error);
      res.status(500).send("Erreur de redirection");
    }
  },
);
