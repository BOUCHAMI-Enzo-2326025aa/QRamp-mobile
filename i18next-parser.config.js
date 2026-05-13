module.exports = {
  // Les langues que tu veux générer
  locales: ['fr', 'en'],
  
  // Où sauvegarder les fichiers générés
  output: 'i18n/$LOCALE.json',
  
  // Dans quels dossiers le robot doit chercher tes t('...')
  // Ici on lui dit de fouiller dans le dossier "app" et "components" (si tu en as un)
  input: [
    'app/**/*.{ts,tsx,js,jsx}',
    'components/**/*.{ts,tsx,js,jsx}'
  ],
  
  // Formatage propre
  sort: true, // Trie les clés par ordre alphabétique
  createOldCatalogs: false, // Ne garde pas d'historique des vieux fichiers
  keySeparator: '.', // Permet d'utiliser des objets imbriqués comme t('header.titre')
};