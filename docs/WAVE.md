# Wave — activation (Lélé, 5 minutes)

Le code est prêt : commande créée, redirection Wave, vérification au retour,
webhook de confirmation. Il manque 2 secrets dans Vercel (Production + Preview),
jamais dans le chat ni Git :

1. **WAVE_API_KEY** : portail Wave Business → API / Checkout → créer une clé
   API pour le portefeuille Sonko Shop. Copier la clé (wave_sn_prod_…),
   la coller dans Vercel → sonkoshop → Settings → Environment Variables.
   Si tu actives « request signing », colle aussi le secret comme
   WAVE_SIGNING_SECRET.
2. **FIREBASE_SERVICE_ACCOUNT_JSON** : console Google Cloud → projet
   lele-c3d7a → Comptes de service → firebase-adminsdk → Clés → Ajouter une
   clé JSON, télécharger, coller tout le contenu JSON dans Vercel sous ce nom.
   (Cette clé sert au serveur pour marquer les commandes payées ; elle ne
   doit exister que dans Vercel.)
3. Webhook (recommandé) : dans le portail Wave Business, déclarer
   https://sonkoshop.vercel.app/api/wave/webhook et coller le secret fourni
   comme WAVE_WEBHOOK_SECRET dans Vercel.
4. Redéployer, puis test réel petit montant : commander en Wave, payer,
   vérifier commande « En traitement » dans l'admin.
