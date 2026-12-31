# Relier l'adresse e-mail du site (gratuit)

1. Créer un compte Gmail réservé au site (ne pas utiliser un compte personnel : tout ce qu'il reçoit ira dans l'administration).
2. Avec ce compte, ouvrir https://script.google.com > Nouveau projet, coller tout le contenu de `gmail-bridge.gs`, enregistrer.
3. Paramètres du projet (⚙️) > Propriétés du script : ajouter `SECRET` avec un long mot de passe inventé (au moins 16 caractères).
4. Dans l'éditeur, choisir la fonction `installer`, toucher « Exécuter » et accepter les autorisations.
5. Déployer > Nouveau déploiement > Application Web. Exécuter en tant que : Moi. Accès : Tout le monde. Copier l'adresse qui finit par `/exec`.
6. Sur Render > Environment : `MAIL_ADDRESS` (l'adresse Gmail), `MAIL_BRIDGE_URL` (l'adresse `/exec`), `MAIL_BRIDGE_SECRET` (le même mot qu'au point 3).

Limite Google : environ 100 destinataires par jour. Ne publiez jamais le mot secret dans ce dépôt public.
