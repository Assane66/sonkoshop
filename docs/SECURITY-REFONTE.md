# Sécurité Sonko Shop — refonte 2026 (phase 1)

Ce document explique, en français simple, ce qu'il faut faire côté comptes
(Firebase, GitHub, Vercel) pour sécuriser la boutique. Le code de la phase 1
est prêt en local ; **rien n'a été déployé ni poussé**. Les étapes ci-dessous
se font dans tes comptes, par toi, quand tu es prêt.

## 1. URGENT — Révoquer la clé d'administration exposée

Un fichier dont le nom ressemble à une clé d'administration Firebase
(`...firebase-adminsdk....json`) se trouve à la racine du dépôt GitHub
**public**. Si c'est une vraie clé, n'importe qui a pu la copier : elle donne
un accès total à ta base de données. La supprimer du dépôt ne suffit pas,
il faut la **révoquer** :

1. Ouvre la [console Google Cloud](https://console.cloud.google.com/) avec le
   compte propriétaire du projet Firebase.
2. Va dans **IAM et administration → Comptes de service**.
3. Ouvre le compte de service Firebase Admin SDK, onglet **Clés**.
4. **Supprime (révoque) la clé** qui correspond au fichier exposé. À partir de
   là, toute copie de cette clé devient inutilisable.
5. Si un service a réellement besoin d'une clé, génère-en une nouvelle et
   mets-la uniquement dans les variables d'environnement du serveur
   (Vercel), jamais dans le code ni dans GitHub.

Ensuite, retire le fichier du dépôt **et de son historique** (sinon il reste
récupérable dans les anciens commits) :

- Le `.gitignore` bloque maintenant ces fichiers pour l'avenir, mais il ne
  nettoie pas le passé.
- Pour l'historique, utilise un outil comme
  [`git filter-repo`](https://github.com/newren/git-filter-repo) pour retirer
  le fichier de tous les commits, puis force-push. Fais-le **après** la
  révocation, et préviens toute personne qui a cloné le dépôt.
- Alternative plus simple si le dépôt n'a pas d'autres contributeurs :
  créer un nouveau dépôt propre et y pousser le code nettoyé.

## 2. Nouvelles règles Firestore

Le fichier `firestore.rules` a été durci :

- Un utilisateur **ne peut plus changer son rôle** (avant, un client connecté
  pouvait théoriquement se passer admin en modifiant son document).
- La création de compte force le rôle `customer`.
- Les commandes invitées restent possibles (paiement à la livraison, Wave,
  retrait), mais la forme de la commande est validée : champs connus,
  montants bornés, statuts initiaux seulement.
- Produits, catégories, bannières et paramètres : lecture publique,
  **écriture admin uniquement**.

**Ne déploie pas ces règles les yeux fermés.** Procédure conseillée :

1. Teste d'abord dans l'émulateur Firestore ou sur un projet Firebase de test
   (inscription, connexion, commande invitée, commande connectée, ajout de
   produit en admin, tentative de changement de rôle → doit échouer).
2. Déploie ensuite avec `firebase deploy --only firestore:rules` (ou colle le
   contenu dans la console Firebase → Firestore → Règles → Publier).
3. Juste après, fais un test réel : une commande test en invité et une
   connexion admin.

Point connu : le flux Wave actuel (`src/lib/wave.ts`) écrit dans Firestore
côté serveur avec le SDK client **sans authentification**. Ses mises à jour
de commande (session Wave, statut) sont refusées par les règles — c'était
déjà le cas avec les anciennes règles. En phase 2, Wave doit passer par
Firebase Admin SDK côté serveur (clé dans Vercel, jamais dans le code).

## 3. Produits activés / désactivés

- Nouveau champ optionnel `isActive` sur les produits. Les 82 produits
  existants n'ont pas ce champ : ils sont considérés **actifs**
  (compatibilité totale, aucune migration nécessaire pour la phase 1).
- L'admin peut activer/désactiver un produit avec un interrupteur ; le site
  public masque les produits désactivés (accueil, liste, recherche, fiche).
- Limite assumée de la phase 1 : la lecture Firestore des produits reste
  publique (voir le commentaire dans `firestore.rules`). Un produit
  désactivé n'apparaît plus sur le site, mais ses données restent lisibles
  par quelqu'un qui interroge directement l'API Firestore. Ce n'est pas une
  donnée sensible (nom, prix, photo). Pour verrouiller complètement plus
  tard : mettre `isActive: true` sur tous les anciens produits, adapter les
  requêtes publiques, puis restreindre la règle de lecture.

## 4. Variables d'environnement Vercel à prévoir

À créer dans **Vercel → Project → Settings → Environment Variables**
(Production et Preview), jamais dans le code :

| Variable | Usage | État |
|---|---|---|
| `GOOGLE_GENAI_API_KEY` (ou `GEMINI_API_KEY` selon le plugin Genkit retenu) | Agent IA admin branché sur Gemini (photo + texte → fiche produit) | À créer quand on branche Gemini ; l'assistant de la phase 1 fonctionne sans clé (analyse locale + reconnaissance vocale du navigateur) |
| `WAVE_API_KEY` | Paiement Wave côté serveur | Déjà utilisée par le code ; vérifier qu'elle est bien dans Vercel et pas ailleurs |
| `NEXT_PUBLIC_BASE_URL` | URL publique du site (retours Wave) | Déjà utilisée par le code |
| Clé Admin SDK Firebase (si phase 2) | Écritures serveur authentifiées (Wave, IA) | À générer après révocation de l'ancienne, stockée uniquement dans Vercel |

Règles simples : aucune clé secrète dans GitHub, aucune clé secrète envoyée
dans un chat, les clés serveur ne commencent jamais par `NEXT_PUBLIC_`.

## 5. Ordre de déploiement conseillé (plus tard, avec ton accord)

1. Révoquer la clé exposée (étape 1) — avant tout le reste.
2. Pousser la branche `redesign-2026` sur GitHub et ouvrir un aperçu Vercel
   (Preview) pour valider le design sans toucher au site actuel.
3. Tester puis déployer les règles Firestore (étape 2).
4. Valider sur l'aperçu : accueil, fiches produit, commande test, admin,
   assistant produits.
5. Fusionner vers `main` pour mettre en production.
