# Assistant IA — analyse photo (nom + description automatiques)

Dans l'admin → **Assistant**, quand Lélé ajoute la photo d'un produit
(maillot, pull, t-shirt, tissu…), l'assistant peut « regarder » la photo
et proposer automatiquement le **nom**, la **catégorie** et la
**description**. Lélé donne seulement le **prix**, la **quantité (stock)**
et les **tailles**, vérifie l'aperçu, puis publie.

Sans configuration, rien ne casse : l'assistant affiche « analyse IA non
configurée » et la dictée vocale + description locale continuent de marcher.

## Activer l'IA (une seule fois, gratuit)

1. Va sur **Google AI Studio** : https://aistudio.google.com/apikey
   (connecte-toi avec ton compte Google).
2. Clique **Create API key** / « Créer une clé API ». Copie la clé.
   - Ne la mets **jamais** dans le chat, ni dans GitHub, ni dans le code.
3. Va sur **Vercel** → projet **sonkoshop** → **Settings** →
   **Environment Variables**.
4. Ajoute une variable :
   - **Key** : `GEMINI_API_KEY`
   - **Value** : la clé copiée
   - **Environments** : Production **et** Preview
5. **Redéploie** le site (Vercel → Deployments → ⋯ → Redeploy), ou
   attends le prochain déploiement : les variables ne s'appliquent qu'aux
   nouveaux déploiements.
6. Teste : Admin → Assistant → ajoute une photo de maillot →
   « Analyser la photo ». Le nom et la description se remplissent tout seuls.

Optionnel : variable `GEMINI_MODEL` pour changer de modèle
(défaut : `gemini-2.5-flash`, rapide et peu coûteux ; l'offre gratuite
d'AI Studio suffit largement pour l'usage de la boutique).

## Comment ça marche (et sécurité)

- La photo est d'abord envoyée sur Cloudinary comme avant (détourage auto).
- Le navigateur appelle `POST /api/admin/analyze-product` avec le jeton de
  connexion admin. Le serveur vérifie le jeton auprès de Firebase, puis le
  rôle `admin` dans Firestore : un client normal ou un visiteur reçoit 401/403.
- Le serveur envoie la photo à Gemini avec la clé `GEMINI_API_KEY`, qui ne
  quitte jamais le serveur. Seules les images du Cloudinary de la boutique
  sont acceptées (pas d'URL arbitraire).
- La réponse de l'IA est validée (catégorie dans la liste de la boutique,
  longueurs bornées) et ne remplit que les champs vides ou générés
  automatiquement : ce que Lélé a tapé ou dicté n'est jamais écrasé.
- L'IA ne promet pas « officiel/authentique » et n'invente ni prix ni stock.
  Lélé vérifie toujours l'aperçu avant de publier.
