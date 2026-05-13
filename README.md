# README

## Local

### Lancer le serveur

```bash
cd .\poc-qr-mamp-mobile\
```

Puis :

```bash
$env:NODE_TLS_REJECT_UNAUTHORIZED=0
```

Puis :

```bash
npx expo start --lan -c
```

## Keycloak

Pour un accès restreint au site, keycloak est utilisé. Pour le développement local exécuter la commande :

! Attention : Veuillez être dans le dossier keycloak préalablement téléchargé et décompressé.

```bash
cd C:\Users\42958\Downloads\keycloak-26.5.5\keycloak-26.5.5
```

```bash
bin/kc.bat start-dev
bin/kc.bat start-dev --http-host 0.0.0.0
```

```web
http://localhost:8080/admin/master/console/
```

## Déploiement function Firebase

```
firebase deploy --only functions
```
