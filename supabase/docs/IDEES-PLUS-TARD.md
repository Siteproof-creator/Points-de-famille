# Idées à faire plus tard (demandé par le propriétaire, NE PAS FAIRE sans son feu vert)

## Famille payante
- Un lien de paiement (ex. Stripe) devant la création d'une famille. Paiement unique par les adultes (prix à décider, ~1 €, conseillé 2-3 € à cause des frais).
- 3 jours d'essai gratuit avant paiement. Les gens doivent être clairement informés que l'essai ne dure que 3 jours.
- Sous le paiement : un champ « code promo » choisi par le propriétaire ; si le code est bon, accès gratuit.
- Le code famille n'est donné qu'après paiement ou essai/code valide.
- Prérequis : statut (micro-entreprise), mentions légales avec vrai nom/adresse, RGPD enfants, limites Supabase gratuit.

## Mise à jour (22:16) — remplace l'essai de 3 jours
- Les gens saisissent leurs coordonnées de paiement comme pour payer, mais l'essai est de 2 MOIS gratuits (bien indiqué à l'écran).
- Au bout de 2 mois, paiement automatique s'ils n'ont pas résilié.
- Le champ code (choisi par le propriétaire) pour accès gratuit reste prévu.
- À prévoir : abonnement Stripe avec période d'essai (trial), bouton de résiliation facile dans l'app, e-mail de rappel avant le 1er prélèvement (obligation de transparence en France pour les abonnements), CGV.

## Précision (22:17)
- Le propriétaire voudrait que le prélèvement démarre sans message. NON : un rappel avant le premier prélèvement et l'affichage clair du prix/de la durée sont obligatoires (UE/France, Stripe). Proposer un rappel court et sobre (e-mail quelques jours avant), prix et date visibles dès l'inscription, résiliation en 1 clic.

## Précision (22:18)
- Rappel de fin d'essai DANS L'APP : bandeau en haut pour les adultes (date de fin, prix, bouton Résilier), visible jusqu'au prélèvement.
- À doubler d'une notification push et/ou de l'e-mail automatique de Stripe, car l'adulte peut ne pas ouvrir l'app.

## Précision (22:19) — emplacement du message
- Message « Votre essai se termine dans une semaine » dans l'onglet Famille des adultes, sous la section des tâches (affiché quand il reste ~7 jours).
- Garder en plus une notification push / l'e-mail Stripe (rappel obligatoire avant prélèvement), car l'onglet Famille n'est pas forcément ouvert.

## Version retenue (22:22) — remplace l'emplacement dans l'onglet Famille
- Barre en haut de l'app (adultes), visible pendant les 3 derniers jours de l'essai : « Votre essai se termine dans X jours, vous pouvez annuler à tout moment ».
- Une croix permet de la fermer une fois lue.
- « Annulable à tout moment » doit apparaître : (1) au début, quand les gens saisissent leurs coordonnées de paiement ; (2) dans la barre de fin d'essai.
- À garder en plus : notification push ou e-mail Stripe (rappel avant prélèvement), au cas où la barre est fermée/non vue. Question à trancher plus tard : la barre revient-elle le lendemain si fermée ?

## À corriger / ajouter dans la mise à jour 1.0.1 (noté le 28 nov 2026)
Regrouper dans UNE seule mise à jour pour n'attendre Apple qu'une fois. Attendre le feu vert du propriétaire avant de coder.
- TRÈS IMPORTANT, ÉCRAN D'ACCUEIL (signalé le 2 déc 2026) : la barre du haut (avatar + « Salut Natanael » + ENFANT + bouton Quitter) est collée en haut et recouvre le haut de la carte bleue des points (le mot « POINTS » est caché), ce qui gâche le style. À faire : cette barre doit faire partie de la page (défile avec elle, plus de position fixe/collante) et se placer AU-DESSUS de la carte des points, sans rien cacher. Vérifier aussi les autres onglets (Classement, Calendrier, Récompenses, Profil) et le haut de l'écran sur iPhone (zone de l'heure/encoche).
- Notifications dans l'app iOS : la carte dit « ajoute d'abord l'application à l'écran d'accueil » (message de la version web). À cacher dans l'app de l'App Store (détecter Capacitor) et à remplacer par un vrai bouton / rien tant que les notifications natives ne marchent pas.
- Fenêtre de l'historique (correction signalée plus tôt).
- AVATARS : tout revoir (signalé le 1 déc 2026). Bug : quand on appuie sur une coupe de cheveux (ou une autre option), l'avatar n'affiche pas ce qu'on a choisi. À vérifier option par option : coiffures, couleurs, accessoires, etc. Le choix cliqué doit être celui qui s'affiche, et celui qui est enregistré.
- WIDGETS sur l'écran d'accueil (demandé le 28 nov) : ex. points de l'enfant, tâches à valider pour les adultes. Attention : c'est plus gros qu'une correction. Un widget iOS demande une extension native (WidgetKit, en Swift) + partage des données avec l'app (App Group) + ajouts dans la compilation GitHub Actions. Le web (PWA) ne peut pas faire de widget. À estimer avant de promettre une date, peut-être à mettre dans une version 1.1 plutôt que 1.0.1.
- Mode Apple Watch (idée du propriétaire, voir plus haut dans la conversation) : à garder pour plus tard, comme les widgets (même type de travail natif).
- Autres envies à ajouter ici quand le propriétaire les remonte après avoir testé l'app téléchargée.

## Idée : « Générer un planning au hasard » dans le calendrier (28 nov 2026, NE PAS FAIRE sans feu vert)
Un bouton dans le calendrier qui remplit automatiquement les tâches entre les membres de la famille, au hasard mais avec des règles.
Réglages voulus par le propriétaire :
- Case à cocher : « Autoriser à modifier ce qui est déjà planifié » (si décochée, on ne touche pas aux tâches déjà placées, on remplit seulement les trous).
- Choisir combien de personnes peuvent être proposées/assignées par tâche.
- Disponibilités par personne et par jour : « cette personne n'est pas là ce jour-là », « celle-ci est là tel jour mais pas tel autre ».
- « D'autres réglages » à définir avec lui (idées : choisir la période à remplir, répartition équitable des points, ne pas mettre la même tâche deux fois de suite à la même personne, tâches adaptées enfant/adulte, aperçu avant de valider, bouton Annuler).
Questions à poser avant de coder :
- Générer pour quelle durée (une semaine ? un mois ?) ?
- Seuls les adultes peuvent générer ? Les enfants voient le résultat et peuvent-ils refuser / échanger ?
- Les absences sont-elles enregistrées une fois pour toutes (ex. « papa absent le mercredi ») ou à chaque génération ?
- Prévenir les gens concernés par une notification ?

## RÉGLAGES en pages séparées (demandé le 2 déc 2026, proposition à faire valider avant de coder)
Constat dans le code : chez les adultes, « Réglages » (onglet Famille) est un bouton qui déroule tout vers le bas (tâches types, récompenses, apparence, notifications, application). Chez les enfants (onglet Moi), il n'y a que Apparence et Notifications, sans « Réglages ».
Demande : pour TOUT LE MONDE (enfants compris), une ligne « Réglages » avec une petite flèche › sur le côté, qui ouvre une NOUVELLE PAGE listant les réglages ; chaque réglage (ex. Notifications) ouvre encore une page, avec des interrupteurs (vert = oui, gris = non) pour chaque option. Le propriétaire valide la liste proposée avant de coder.
Attention technique : des interrupteurs par type de notification demandent d'enregistrer les choix dans Supabase et que la fonction send-push les respecte (changement côté base, pas seulement l'écran). À vérifier aussi : les notifications actuelles sont des notifications « web » ; ça doit marcher dans l'app de l'App Store.


## Fait dans la mise à jour 1.0.1 (décembre 2026)
- En-tête (Salut …/Quitter) fait partie de la page, ne cache plus la carte de points.
- Avatars : le choix affiché est celui enregistré.
- Réglages en pages séparées (enfants et adultes) + interrupteurs de notifications par type (stockés dans Supabase, respectés par push_send).
- Message « ajoute à l'écran d'accueil » masqué dans l'app native.
- Android : workflow GitHub « Android - fabriquer le fichier pour Google Play ».

## Encore à faire
- Fenêtre de l'historique (en attente de précisions / capture d'écran).
- Notifications natives iOS (APNs) et Android (Firebase FCM) : pas encore branchées, seules les notifications web (PWA) fonctionnent.

## Fait / à faire après la 1.0.1 (14 déc 2026)
- FAIT : fenêtres (Gagner des points, etc.) qui montaient sous l'heure/la batterie de l'iPhone : la hauteur tient compte de la zone de l'heure (iPhone et Android).
- FAIT : Réglages > Pénalités (adultes) : liste de raisons avec points ; au moment de « Retirer », on choisit la raison. Table Supabase `penalties` (supabase/updates/penalties.sql, déjà appliquée en production).
- À FAIRE PLUS TARD : carte « Notifications » de l'app iPhone/Android (« ajoute d'abord l'application à l'écran d'accueil ») cachée en 1.0.1 mais les notifications natives (APNs/FCM) ne sont pas encore faites.
- À FAIRE : le faux serveur de test (tests/fake-supabase.js) ne gère pas encore cagnottes/agenda/avatars/« Récupérée » : 3 tests échouent déjà avant cette mise à jour, sans lien avec elle.
