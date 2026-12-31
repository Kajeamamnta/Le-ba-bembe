// ============================================================
// 🌐 Langues (français, swahili, anglais) et thème clair / sombre
// Le site est écrit en français ; chaque ligne ci-dessous donne :
// français | swahili | anglais
// Les textes écrits par les membres et les articles ne sont pas traduits.
// ============================================================
const WORDS = `
Communauté Officielle - Unis par nos racines|Jumuiya Rasmi - Tumeunganishwa na asili yetu|Official Community - United by our roots
Connexion|Ingia|Sign in
Inscription|Jisajili|Register
Email ou 📱 numéro de téléphone|Barua pepe au 📱 namba ya simu|Email or 📱 phone number
votre@email.com ou 0812345678|yako@email.com au 0812345678|your@email.com or 0812345678
Pays du numéro|Nchi ya namba|Country of the number
Mot de passe|Neno la siri|Password
Se connecter|Ingia|Sign in
Afficher le mot de passe|Onyesha neno la siri|Show password
Masquer le mot de passe|Ficha neno la siri|Hide password
Nom|Jina la ukoo|Last name
Postnom|Jina la kati|Middle name
Prénom|Jina la kwanza|First name
Date de naissance|Tarehe ya kuzaliwa|Date of birth
Lieu de naissance|Mahali pa kuzaliwa|Place of birth
Pays (indicatif)|Nchi (namba ya nchi)|Country (dialling code)
Pays|Nchi|Country
Autre pays : écrire l'indicatif|Nchi nyingine: andika namba ya nchi|Other country: type the code
Indicatif, ex. +351|Namba ya nchi, mf. +351|Code, e.g. +351
Indicatif du pays|Namba ya nchi|Country code
Téléphone|Simu|Phone
Email (si vous en avez un)|Barua pepe (ikiwa unayo)|Email (if you have one)
Lieu de résidence|Mahali unapoishi|Place of residence
Village d'origine|Kijiji cha asili|Home village
Nom du clan|Jina la ukoo mkubwa (clan)|Clan name
Ma famille (pour l'arbre généalogique)|Familia yangu (kwa mti wa ukoo)|My family (for the family tree)
Ma famille|Familia yangu|My family
Écrivez les noms complets, toujours de la même façon. Si vous ne savez pas, écrivez « Inconnu ».|Andika majina kamili, kwa namna ileile kila mara. Kama hujui, andika « Inconnu ».|Write full names, always the same way. If you do not know, write « Inconnu ».
Ancêtre de la famille|Babu wa asili wa familia|Family ancestor
Nom complet du père|Jina kamili la baba|Father's full name
Votre père est|Baba yako|Your father is
Nom complet de la mère|Jina kamili la mama|Mother's full name
Votre mère est|Mama yako|Your mother is
En vie|Yuko hai|Alive
Décédé(e)|Amefariki|Deceased
Date du décès (si vous la connaissez)|Tarehe ya kifo (kama unaijua)|Date of death (if you know it)
Sexe|Jinsia|Sex
Choisir|Chagua|Choose
Homme|Mwanamume|Male
Femme|Mwanamke|Female
J'accepte les conditions|Ninakubali masharti|I accept the terms
S'inscrire|Jisajili|Register
Accueil|Mwanzo|Home
Communauté|Jumuiya|Community
Histoire|Historia|History
Arbre généalogique|Mti wa ukoo|Family tree
Membres|Wanachama|Members
Actualités et médias|Habari na picha|News and media
Actualités|Habari|News
Vidéos|Video|Videos
Mes Publications|Machapisho yangu|My Posts
Mes publications|Machapisho yangu|My posts
Publications|Machapisho|Posts
Quoi de neuf ?|Kuna habari gani?|What's new?
Quoi de neuf ? Publiez un texte ou une photo|Kuna habari gani? Chapisha maandishi au picha|What's new? Post text or a photo
Texte de la publication|Maandishi ya chapisho|Post text
Appareil photo|Kamera|Camera
Photos|Picha|Photos
Vidéo|Video|Video
Publier la vidéo|Chapisha video|Publish video
Commenter|Toa maoni|Comment
Partager|Shiriki|Share
Voir plus|Ona zaidi|See more
Modifier le texte :|Badilisha maandishi:|Edit the text:
Photo choisie|Picha uliyochagua|Chosen photo
Aucune publication pour le moment.|Hakuna chapisho kwa sasa.|No post yet.
Aucune publication pour le moment. Soyez le premier à publier !|Hakuna chapisho kwa sasa. Kuwa wa kwanza kuchapisha!|No post yet. Be the first to post!
Supprimer cette publication ? Cette action est définitive.|Futa chapisho hili? Huwezi kurudisha.|Delete this post? This cannot be undone.
4 photos au maximum par publication.|Picha 4 tu kwa kila chapisho.|Maximum 4 photos per post.
Écrivez un texte ou ajoutez une photo|Andika maandishi au ongeza picha|Write a text or add a photo
Publié. Visible sur l’accueil.|Imechapishwa. Inaonekana kwenye mwanzo.|Published. Visible on the home page.
Cette publication n’est plus disponible.|Chapisho hili halipatikani tena.|This post is no longer available.
Publication non trouvée|Chapisho halikupatikana|Post not found
Photo invalide|Picha si sahihi|Invalid photo
L'envoi de photos n'est pas encore configuré.|Kutuma picha bado hakujasanidiwa.|Photo upload is not set up yet.
Galerie|Picha|Gallery
Mon compte|Akaunti yangu|My account
Mon profil|Wasifu wangu|My profile
🔍 Rechercher un membre|🔍 Tafuta mwanachama|🔍 Search a member
Rechercher un membre|Tafuta mwanachama|Search a member
Voir tout|Ona yote|See all
Modifier mon profil|Hariri wasifu wangu|Edit my profile
Aucun autre membre pour le moment.|Hakuna mwanachama mwingine kwa sasa.|No other member yet.
Membres et actualités|Wanachama na habari|Members and news
Modifier la rubrique|Hariri sehemu|Edit section
Texte|Maandishi|Text
Changer l'image|Badilisha picha|Change image
Retirer l'image|Ondoa picha|Remove image
Remettre l'original|Rudisha ya awali|Restore original
Revenir au texte et à l'image d'origine ?|Kurudisha maandishi na picha ya awali?|Restore the original text and image?
Le titre est obligatoire|Kichwa kinahitajika|A title is required
Prendre une photo|Piga picha|Take a photo
Retirer la photo|Ondoa picha|Remove photo
Retirer votre photo de profil ?|Unataka kuondoa picha yako ya wasifu?|Remove your profile photo?
Photo enregistrée|Picha imehifadhiwa|Photo saved
Cette image ne peut pas être lue|Picha hii haiwezi kusomeka|This image cannot be read
Se déconnecter|Ondoka|Sign out
🌞 Bonne semaine|🌞 Wiki njema|🌞 Have a good week
🎉 Bon week-end|🎉 Wikendi njema|🎉 Have a good weekend
🎄 Joyeux Noël|🎄 Noeli njema|🎄 Merry Christmas
💬 Tchat communautaire|💬 Mazungumzo ya jumuiya|💬 Community chat
🌍 Général|🌍 Wote|🌍 General
👨‍👩‍👧 Mon clan|👨‍👩‍👧 Ukoo wangu|👨‍👩‍👧 My clan
👤 Privé|👤 Faragha|👤 Private
👤 Messages privés|👤 Ujumbe wa faragha|👤 Private messages
← Tous les membres|← Wanachama wote|← All members
Rechercher un membre...|Tafuta mwanachama...|Search a member...
💬 Écrire|💬 Andika|💬 Write
Déconnexion|Ondoka|Sign out
Voulez-vous vous déconnecter ?|Unataka kuondoka?|Do you want to sign out?
Contact|Mawasiliano|Contact
Administration|Utawala|Administration
Paramètres|Mipangilio|Settings
Thème|Mandhari|Theme
Clair|Mwangaza|Light
Sombre|Giza|Dark
Ouvrir le menu|Fungua menyu|Open menu
Fermer le menu|Funga menyu|Close menu
Menu|Menyu|Menu
À la une|Habari kuu|Top stories
Chargement des actualités...|Inapakia habari...|Loading news...
Messages|Ujumbe|Messages
Assistant|Msaidizi|Assistant
Bienvenue dans la Communauté Ba Bembe|Karibu katika Jumuiya ya Ba Bembe|Welcome to the Ba Bembe Community
Préserver notre héritage, unir nos familles, transmettre notre histoire aux générations futures.|Kuhifadhi urithi wetu, kuunganisha familia zetu, kuwapa vizazi vijavyo historia yetu.|Preserving our heritage, uniting our families, passing our history to future generations.
Découvrir notre histoire|Gundua historia yetu|Discover our history
Fil d'actualités|Mtiririko wa habari|News feed
Chargement...|Inapakia...|Loading...
Histoire du Peuple Ba Bembe|Historia ya Watu wa Ba Bembe|History of the Ba Bembe People
Les Origines|Asili|Origins
Les Grandes Migrations|Uhamiaji Mkubwa|The Great Migrations
Vagues migratoires successives à travers les siècles.|Mawimbi ya uhamiaji katika karne nyingi.|Successive waves of migration across the centuries.
Chefs Historiques|Viongozi wa Kihistoria|Historical Chiefs
Grands leaders qui ont guidé la communauté.|Viongozi wakuu walioongoza jumuiya.|Great leaders who guided the community.
Traditions et Culture|Mila na Utamaduni|Traditions and Culture
Rites, danses, musique et arts traditionnels.|Desturi, ngoma, muziki na sanaa za jadi.|Rites, dances, music and traditional arts.
La Diaspora Moderne|Waishio Nje Leo|The Modern Diaspora
Ba Bembe présents dans le monde entier.|Ba Bembe wapo duniani kote.|Ba Bembe present all over the world.
Langue Kibembe|Lugha ya Kibembe|Kibembe Language
Préservation de la langue et du patrimoine oral.|Kuhifadhi lugha na urithi wa mdomo.|Preserving the language and oral heritage.
Familles du clan|Familia za ukoo|Clan families
Ajouter une famille|Ongeza familia|Add a family
Actualités de la Communauté|Habari za Jumuiya|Community News
Anniversaires du jour|Siku za kuzaliwa za leo|Today's birthdays
Vidéos les plus vues|Video zilizotazamwa zaidi|Most viewed videos
Aujourd'hui|Leo|Today
7 jours|Siku 7|7 days
30 jours|Siku 30|30 days
Est de la RDC|Mashariki mwa DRC|Eastern DRC
National|Kitaifa|National
Monde|Dunia|World
Tout|Zote|All
Politique|Siasa|Politics
Culture|Utamaduni|Culture
Éducation|Elimu|Education
Économie|Uchumi|Economy
Religion|Dini|Religion
Autres|Nyingine|Other
Lire l'article →|Soma habari →|Read article →
Masquer|Ficha|Hide
Aucun article pour ce choix pour le moment.|Hakuna habari kwa chaguo hili kwa sasa.|No article for this choice yet.
Les actualités seront bientôt disponibles.|Habari zitapatikana hivi karibuni.|News will be available soon.
Aucune vidéo vue sur cette période.|Hakuna video iliyotazamwa katika kipindi hiki.|No video viewed in this period.
Toute la communauté vous souhaite une belle journée.|Jumuiya yote inakutakia siku njema.|The whole community wishes you a lovely day.
Aucun anniversaire aujourd'hui.|Hakuna siku ya kuzaliwa leo.|No birthday today.
Galerie Multimedia|Maktaba ya Picha na Video|Multimedia Gallery
Danse Traditionnelle|Ngoma za Jadi|Traditional Dance
Village Ancestral|Kijiji cha Mababu|Ancestral Village
Retrouvailles Familiales|Mkutano wa Familia|Family Reunion
Artisanat Local|Sanaa za Mikono|Local Crafts
Sculptures et objets traditionnels|Vinyago na vitu vya jadi|Carvings and traditional objects
Vidéos de la communauté|Video za jumuiya|Community videos
Le stockage des vidéos n'est pas encore activé. Contactez l'administrateur.|Hifadhi ya video haijawashwa bado. Wasiliana na msimamizi.|Video storage is not enabled yet. Contact the administrator.
Toutes|Zote|All
Mes vidéos|Video zangu|My videos
Enregistrées|Zilizohifadhiwa|Saved
Ajouter une vidéo|Ongeza video|Add a video
Filmer avec la caméra|Rekodi kwa kamera|Record with the camera
Retirer|Ondoa|Remove
Ou choisir une vidéo du téléphone|Au chagua video kwenye simu|Or choose a video from your phone
Titre|Kichwa|Title
Qui peut la voir ?|Nani anaweza kuiona?|Who can see it?
Tous les membres|Wanachama wote|All members
Moi seulement|Mimi tu|Only me
Publier|Chapisha|Publish
Mes paramètres vidéo|Mipangilio yangu ya video|My video settings
Visibilité de mes vidéos|Nani anaona video zangu|Who sees my videos
Appliquer aussi à mes vidéos déjà publiées|Tumia pia kwa video nilizokwisha chapisha|Also apply to my published videos
Enregistrer|Hifadhi|Save
Vos vidéos sont gérées ci-dessous. « Moi seulement » masque une vidéo dans l'application (l'administrateur la voit toujours) ; un fichier déjà téléchargé ou son adresse directe reste accessible.|Video zako zinasimamiwa hapa chini. « Mimi tu » huficha video ndani ya programu (msimamizi bado anaiona); faili iliyokwisha pakuliwa au anwani yake ya moja kwa moja bado inafikika.|Manage your videos below. « Only me » hides a video in the app (the administrator still sees it); an already downloaded file or its direct address stays accessible.
Membres de la Communauté|Wanachama wa Jumuiya|Community Members
Rechercher un membre...|Tafuta mwanachama...|Search for a member...
Non spécifié|Haijatajwa|Not specified
Membre|Mwanachama|Member
Pour toi|Kwa ajili yako|For you
Regarder les vidéos courtes|Tazama video fupi|Watch short videos
Vidéos courtes|Video fupi|Short videos
Fermer|Funga|Close
Activer ou couper le son|Washa au zima sauti|Turn sound on or off
Fermer les commentaires|Funga maoni|Close comments
Ajouter un commentaire...|Andika maoni...|Add a comment...
Envoyer|Tuma|Send
J'aime|Napenda|Like
Republier|Chapisha tena|Repost
Enregistrée|Imehifadhiwa|Saved
Copier le lien|Nakili kiungo|Copy link
Télécharger|Pakua|Download
Rendre privée|Fanya ya faragha|Make private
Rendre visible|Fanya ionekane|Make visible
Supprimer|Futa|Delete
Privée|Ya faragha|Private
Votre commentaire...|Maoni yako...|Your comment...
Supprimer le commentaire|Futa maoni|Delete comment
Aucune vidéo pour le moment.|Hakuna video kwa sasa.|No video yet.
Le stockage des vidéos n'est pas encore activé.|Hifadhi ya video haijawashwa bado.|Video storage is not enabled yet.
Publier la première|Chapisha ya kwanza|Publish the first one
Soyez le premier à commenter.|Kuwa wa kwanza kutoa maoni.|Be the first to comment.
Lien copié|Kiungo kimenakiliwa|Link copied
Copiez ce lien :|Nakili kiungo hiki:|Copy this link:
Nouveau titre :|Kichwa kipya:|New title:
Préparation...|Inaandaa...|Preparing...
Publication...|Inachapisha...|Publishing...
Vidéo publiée|Video imechapishwa|Video published
La vidéo dépasse 30 minutes.|Video inazidi dakika 30.|The video is longer than 30 minutes.
L'envoi a échoué|Kutuma kumeshindikana|Upload failed
Connexion interrompue|Muunganisho umekatika|Connection interrupted
Paramètres enregistrés|Mipangilio imehifadhiwa|Settings saved
Filmer une vidéo|Rekodi video|Record a video
Fermer la caméra|Funga kamera|Close camera
Changer de caméra|Badilisha kamera|Switch camera
Démarrer ou arrêter l'enregistrement|Anza au simamisha kurekodi|Start or stop recording
Ouverture de la caméra...|Inafungua kamera...|Opening the camera...
Appuyez sur le bouton rouge pour filmer|Bonyeza kitufe chekundu kurekodi|Tap the red button to record
Appuyez de nouveau pour arrêter|Bonyeza tena kusimamisha|Tap again to stop
Autorisez la caméra et le micro pour ce site (icône à gauche de l'adresse), puis réessayez.|Ruhusu kamera na maikrofoni kwa tovuti hii (alama kushoto mwa anwani), kisha jaribu tena.|Allow camera and microphone for this site (icon left of the address), then try again.
Caméra ou micro indisponible.|Kamera au maikrofoni haipatikani.|Camera or microphone unavailable.
Ce navigateur ne permet pas de filmer ici. Filmez avec votre téléphone puis choisissez le fichier.|Kivinjari hiki hakiruhusu kurekodi hapa. Rekodi kwa simu yako kisha chagua faili.|This browser cannot record here. Film with your phone, then choose the file.
Reprendre|Rudia|Retake
Garder|Hifadhi kwenye simu|Keep
Utiliser|Tumia|Use
Communauté officielle du peuple Ba Bembe. Unis par nos racines.|Jumuiya rasmi ya watu wa Ba Bembe. Tumeunganishwa na asili yetu.|Official community of the Ba Bembe people. United by our roots.
Navigation|Urambazaji|Navigation
Généalogie|Ukoo|Genealogy
Événements|Matukio|Events
Peuple bantou originaire du Katanga (RDC). Histoire riche de plusieurs siècles.|Watu wa Kibantu kutoka Katanga (DRC). Historia tajiri ya karne nyingi.|A Bantu people from Katanga (DRC). A rich history spanning centuries.
Arbre Généalogique|Mti wa Ukoo|Family Tree
Cérémonie d'initiation - 2025|Sherehe ya jando - 2025|Initiation ceremony - 2025
Photos du village d'origine - 2024|Picha za kijiji cha asili - 2024|Photos of the home village - 2024
Réunion de famille - Décembre 2026|Mkutano wa familia - Desemba 2026|Family reunion - December 2026
Chat Communautaire|Mazungumzo ya Jumuiya|Community Chat
en ligne|mtandaoni|online
Enregistrement|Inarekodi|Recording
Assistant AI Ba Bembe|Msaidizi wa Ba Bembe|Ba Bembe AI Assistant
Toujours disponible|Anapatikana kila wakati|Always available
Assistant AI|Msaidizi AI|AI Assistant
Mbote ! Je suis l'assistant intelligent de la communauté Ba Bembe. Comment puis-je vous aider ?|Jambo! Mimi ni msaidizi wa jumuiya ya Ba Bembe. Nikusaidie nini?|Hello! I am the Ba Bembe community assistant. How can I help you?
Votre message...|Ujumbe wako...|Your message...
Posez votre question...|Uliza swali lako...|Ask your question...
Enregistrer un message vocal|Rekodi ujumbe wa sauti|Record a voice message
Envoyer le message vocal|Tuma ujumbe wa sauti|Send voice message
Message vocal non envoyé|Ujumbe wa sauti haukutumwa|Voice message not sent
Ce navigateur ne permet pas d'enregistrer|Kivinjari hiki hakiruhusu kurekodi|This browser cannot record
Ce navigateur ne permet pas d'utiliser le micro|Kivinjari hiki hakiruhusu maikrofoni|This browser cannot use the microphone
Autorisez le micro pour ce site|Ruhusu maikrofoni kwa tovuti hii|Allow the microphone for this site
Autorisez la caméra et le micro pour ce site|Ruhusu kamera na maikrofoni kwa tovuti hii|Allow camera and microphone for this site
Appel|Simu|Call
Appel vidéo|Simu ya video|Video call
Appel audio|Simu ya sauti|Voice call
Appel vidéo entrant|Simu ya video inaingia|Incoming video call
Appel audio entrant|Simu ya sauti inaingia|Incoming voice call
Appel en cours...|Inapiga simu...|Calling...
Ça sonne...|Inaita...|Ringing...
Connexion...|Inaunganisha...|Connecting...
Connexion faible...|Muunganisho dhaifu...|Weak connection...
Connexion impossible sur ce réseau|Haiwezekani kuunganisha kwenye mtandao huu|Cannot connect on this network
Appel impossible|Simu haiwezekani|Call failed
Appel terminé|Simu imeisha|Call ended
Appel refusé|Simu imekataliwa|Call declined
L'appel est terminé|Simu imekwisha|The call has ended
Pas de réponse|Hakuna jibu|No answer
Ligne occupée|Laini ina shughuli|Line busy
Membre introuvable|Mwanachama hakupatikana|Member not found
Ce membre n'est pas en ligne|Mwanachama huyu hayuko mtandaoni|This member is not online
Répondu sur un autre appareil|Imepokelewa kwenye kifaa kingine|Answered on another device
Connexion perdue|Muunganisho umepotea|Connection lost
Patientez un instant|Subiri kidogo|Please wait a moment
Message vocal invalide ou trop long|Ujumbe wa sauti si sahihi au ni mrefu mno|Voice message invalid or too long
Aucun autre membre en ligne pour le moment. La personne doit avoir le site ouvert et être connectée.|Hakuna mwanachama mwingine mtandaoni kwa sasa. Lazima awe amefungua tovuti na ameingia.|No other member is online. The person must have the site open and be signed in.
Couper le micro|Zima maikrofoni|Mute microphone
Couper la caméra|Zima kamera|Turn camera off
Raccrocher|Kata simu|Hang up
Refuser|Kataa|Decline
Répondre|Pokea|Answer
Vœux de la communauté|Salamu za jumuiya|Community wishes
La communauté Le Ba Bembe|Jumuiya ya Le Ba Bembe|The Le Ba Bembe community
Merci !|Asante!|Thank you!
Touchez une case pour la modifier, ajouter un enfant, un mari ou une femme.|Gusa kisanduku kukibadilisha, kuongeza mtoto, mume au mke.|Tap a box to edit it, add a child, a husband or a wife.
Une fois enregistrées, ces informations ne sont modifiables que par l'administrateur.|Zikishahifadhiwa, taarifa hizi hubadilishwa na msimamizi tu.|Once saved, only the administrator can change this information.
Téléphone (pour la connexion)|Simu (ya kuingia)|Phone (for sign in)
Mot de passe actuel (pour changer l'email ou le numéro)|Neno la siri la sasa (kubadilisha barua pepe au namba)|Current password (to change email or number)
Profil enregistré|Wasifu umehifadhiwa|Profile saved
Panneau d'Administration|Dashibodi ya Msimamizi|Administration Panel
Utilisateurs|Watumiaji|Users
Contenu|Maudhui|Content
Médias|Midia|Media
IA|AI|AI
Gestion des membres|Usimamizi wa wanachama|Member management
Ajouter un membre|Ongeza mwanachama|Add a member
Email / Téléphone|Barua pepe / Simu|Email / Phone
Village|Kijiji|Village
Rôle|Jukumu|Role
Actions|Vitendo|Actions
Gestion du contenu (No-Code)|Usimamizi wa maudhui|Content management (No-Code)
Modifiez le contenu du site sans coder|Badilisha maudhui ya tovuti bila kuandika msimbo|Edit site content without code
Section|Sehemu|Section
Page d'accueil|Ukurasa wa mwanzo|Home page
Préserver notre héritage, unir nos familles|Kuhifadhi urithi wetu, kuunganisha familia zetu|Preserving our heritage, uniting our families
Gestion des médias|Usimamizi wa midia|Media management
Glissez-déposez vos fichiers ici|Weka faili zako hapa|Drag and drop your files here
Sélectionner|Chagua|Select
Gestion de la généalogie|Usimamizi wa ukoo|Genealogy management
Nouvelle famille|Familia mpya|New family
Modifier la famille|Badilisha familia|Edit family
Nom de la famille|Jina la familia|Family name
Ancêtre : nom|Babu wa asili: jina la ukoo|Ancestor: last name
Ancêtre : prénom|Babu wa asili: jina la kwanza|Ancestor: first name
Ancêtre : sexe|Babu wa asili: jinsia|Ancestor: sex
Masculin|Mwanamume|Male
Féminin|Mwanamke|Female
Province d'origine|Mkoa wa asili|Province of origin
Lieu de provenance|Mahali walikotoka|Place of provenance
Annuler|Ghairi|Cancel
Famille|Familia|Family
Générations|Vizazi|Generations
Arbre|Mti|Tree
Modifier|Badilisha|Edit
Ex : Mulonda|Mf: Mulonda|E.g. Mulonda
Histoire de la famille, village d'origine...|Historia ya familia, kijiji cha asili...|Family history, home village...
Configuration IA|Mipangilio ya AI|AI settings
Source d'informations|Chanzo cha habari|News source
RDC seulement|DRC tu|DRC only
Afrique et monde seulement|Afrika na dunia tu|Africa and world only
Fréquence|Mara ngapi|Frequency
Chaque heure|Kila saa|Every hour
3 fois par jour|Mara 3 kwa siku|3 times a day
Manuelle|Kwa mkono|Manual
Modération automatique (publicité, jeux, adultes)|Uchujaji wa moja kwa moja (matangazo, kamari, watu wazima)|Automatic moderation (ads, gambling, adult)
Sauvegarder|Hifadhi|Save
Actualiser maintenant|Sasisha sasa|Refresh now
Configuration enregistrée|Mipangilio imehifadhiwa|Configuration saved
Masquer cet article pour tout le monde ?|Ficha habari hii kwa kila mtu?|Hide this article for everyone?
Paramètres généraux|Mipangilio ya jumla|General settings
Nom du site|Jina la tovuti|Site name
Email|Barua pepe|Email
Langue|Lugha|Language
Inscriptions ouvertes|Usajili uko wazi|Registration open
Sans nom|Bila jina|No name
Membre inscrit|Mwanachama aliyesajiliwa|Registered member
lien à confirmer|uhusiano wa kuthibitisha|link to confirm
Ancêtre|Babu wa asili|Ancestor
Mari|Mume|Husband
Définir l'ancêtre|Weka babu wa asili|Set the ancestor
Informations|Taarifa|Information
Enfant|Mtoto|Child
Père|Baba|Father
Mère|Mama|Mother
Inconnu|Haijulikani|Unknown
État|Hali|Status
Non précisé|Haijatajwa|Not stated
Date de décès (si décédé)|Tarehe ya kifo (kama amefariki)|Date of death (if deceased)
Province d'origine (héritée par la descendance)|Mkoa wa asili (unarithiwa na uzao)|Province of origin (inherited by descendants)
Lieu de provenance (hérité par la descendance)|Mahali walikotoka (inarithiwa na uzao)|Place of provenance (inherited by descendants)
Voir l'arbre →|Tazama mti →|View the tree →
Aucune famille enregistrée pour le moment.|Hakuna familia iliyosajiliwa kwa sasa.|No family recorded yet.
Aucune famille enregistrée. Appuyez sur « Ajouter une famille ».|Hakuna familia iliyosajiliwa. Bonyeza « Ongeza familia ».|No family recorded. Tap « Add a family ».
Pour ajouter une famille, contactez un administrateur.|Ili kuongeza familia, wasiliana na msimamizi.|To add a family, contact an administrator.
Accès réservé aux administrateurs|Kwa wasimamizi tu|Administrators only
Le nom de la famille est obligatoire|Jina la familia ni lazima|The family name is required
Famille non trouvée|Familia haikupatikana|Family not found
Cette famille existe déjà|Familia hii tayari ipo|This family already exists
Nom de famille vide ou déjà utilisé|Jina la familia ni tupu au limetumika|Family name empty or already used
Lien impossible : cette personne est déjà un descendant|Uhusiano hauwezekani: mtu huyu tayari ni mzao|Impossible link: this person is already a descendant
Indiquez au moins le nom ou le prénom|Andika angalau jina moja|Give at least a last or first name
La date de décès précède la date de naissance|Tarehe ya kifo iko kabla ya kuzaliwa|The date of death is before the date of birth
Arbre trop grand|Mti ni mkubwa mno|Tree too large
Personne non trouvée|Mtu hakupatikana|Person not found
Cette case appartient à un membre inscrit : corrigez ses liens au lieu de la retirer|Kisanduku hiki ni cha mwanachama: rekebisha uhusiano badala ya kukiondoa|This box belongs to a registered member: fix its links instead of removing it
Serveur injoignable|Seva haipatikani|Server unreachable
Erreur serveur|Hitilafu ya seva|Server error
Champs requis manquants (mot de passe : 6 caractères minimum)|Sehemu za lazima hazijajazwa (neno la siri: angalau herufi 6)|Required fields missing (password: at least 6 characters)
Identifiant ou mot de passe incorrect|Kitambulisho au neno la siri si sahihi|Wrong login or password
Indiquez un numéro de téléphone ou un email|Andika namba ya simu au barua pepe|Enter a phone number or an email
Numéro de téléphone déjà utilisé|Namba ya simu tayari inatumika|Phone number already used
Numéro de téléphone invalide : vérifiez le pays et le numéro|Namba ya simu si sahihi: angalia nchi na namba|Invalid phone number: check the country and number
Email déjà utilisé|Barua pepe tayari inatumika|Email already used
Email invalide|Barua pepe si sahihi|Invalid email
Compte désactivé|Akaunti imefungwa|Account disabled
Inscriptions fermées|Usajili umefungwa|Registration closed
Mot de passe actuel incorrect|Neno la siri la sasa si sahihi|Current password is wrong
Le prénom est obligatoire|Jina la kwanza ni lazima|First name is required
Gardez au moins un email ou un numéro de téléphone|Baki na angalau barua pepe au namba ya simu|Keep at least an email or a phone number
Seul le membre peut changer son email ou son numéro|Ni mwanachama mwenyewe tu anaweza kubadilisha|Only the member can change their email or number
Non authentifié|Hujaingia|Not signed in
Non autorisé|Hairuhusiwi|Not allowed
Token invalide|Kikao kimeisha, ingia tena|Session expired, sign in again
Le stockage vidéo n'est pas encore configuré.|Hifadhi ya video bado haijasanidiwa.|Video storage is not set up yet.
Le Cloud ne répond pas. Réessayez.|Cloud haijibu. Jaribu tena.|The Cloud is not responding. Try again.
Suppression impossible. Réessayez.|Imeshindikana kufuta. Jaribu tena.|Could not delete. Try again.
Une vidéo privée ne peut pas être republiée|Video ya faragha haiwezi kuchapishwa tena|A private video cannot be reposted
Vidéo introuvable|Video haikupatikana|Video not found
Vidéo invalide|Video si sahihi|Invalid video
Vidéo non trouvée|Video haikupatikana|Video not found
Commentaire vide|Maoni ni matupu|Empty comment
Actualisation impossible|Imeshindikana kusasisha|Refresh failed
Joyeuses fêtes de fin d'année|Heri ya sikukuu za mwisho wa mwaka|Happy holidays
Que cette nouvelle année de vie vous apporte la santé, la paix et de belles réussites.|Mwaka huu mpya wa maisha ukuletee afya, amani na mafanikio mema.|May this new year of life bring you health, peace and success.
La famille Ba Bembe se réjouit avec vous. Que vos projets portent leurs fruits et que la joie remplisse votre maison.|Familia ya Ba Bembe inafurahi pamoja nawe. Mipango yako izae matunda na furaha ijae nyumbani kwako.|The Ba Bembe family rejoices with you. May your plans bear fruit and joy fill your home.
En ce jour qui est le vôtre, recevez nos vœux de longue vie, de bonheur et de bénédictions.|Katika siku yako hii, pokea salamu zetu za maisha marefu, furaha na baraka.|On your special day, we wish you long life, happiness and blessings.
Que la paix et la lumière de Noël remplissent votre foyer et ceux qui vous sont chers.|Amani na nuru ya Krismasi ijaze nyumba yako na uwapendao.|May the peace and light of Christmas fill your home and those you love.
Toute la communauté vous souhaite une fête chaleureuse, entourée des vôtres.|Jumuiya yote inakutakia sikukuu njema pamoja na wapendwa wako.|The whole community wishes you a warm celebration with your loved ones.
Que ce Noël apporte la joie dans votre famille et l'espérance dans notre terre.|Krismasi hii ilete furaha katika familia yako na tumaini katika nchi yetu.|May this Christmas bring joy to your family and hope to our land.
Merci d'avoir fait vivre la communauté. Que ces fêtes soient douces pour vous et votre famille.|Asante kwa kuihuisha jumuiya. Sikukuu hizi ziwe njema kwako na familia yako.|Thank you for keeping the community alive. May these holidays be gentle for you and your family.
Que l'année s'achève dans la paix, la santé et la solidarité.|Mwaka uishe kwa amani, afya na mshikamano.|May the year end in peace, health and solidarity.
Profitez de ces moments avec les vôtres. La communauté pense à vous.|Furahia nyakati hizi na wapendwa wako. Jumuiya inakukumbuka.|Enjoy these moments with your loved ones. The community is thinking of you.
Que l'année qui commence vous apporte santé, prospérité et paix.|Mwaka unaoanza ukuletee afya, ustawi na amani.|May the coming year bring you health, prosperity and peace.
Que vos projets réussissent et que notre communauté grandisse dans l'unité.|Mipango yako ifanikiwe na jumuiya yetu ikue katika umoja.|May your plans succeed and our community grow in unity.
Meilleurs vœux à vous et à toute votre famille : joie, travail béni et longue vie.|Kila la heri kwako na familia yako yote: furaha, kazi yenye baraka na maisha marefu.|Best wishes to you and all your family: joy, blessed work and long life.
`;
const DICT = new Map(WORDS.trim().split('\n').map(line => line.split('|')).map(([fr, sw, en]) => [fr, { sw, en }]));

// Textes qui contiennent un nom ou un nombre : [modèle, swahili, anglais]
const PATTERNS = [
  [/^Envoi de la photo (\d+) : (\d+) %$/, 'Inatuma picha $1: $2 %', 'Uploading photo $1: $2 %'],
  [/^(.+) • Lire l'article →$/, '$1 • Soma habari →', '$1 • Read article →'],
  [/^il y a (\d+) (min|h|j) • (.+)$/, (m, n, unit, source) => `${{ min: 'dakika', h: 'saa', j: 'siku' }[unit]} ${n} zilizopita • ${source}`, (m, n, unit, source) => `${n} ${{ min: 'min', h: 'h', j: 'd' }[unit]} ago • ${source}`],
  [/^© 2026 Le Ba Bembe - Tous droits réservés.*$/, '© 2026 Le Ba Bembe - Haki zote zimehifadhiwa | Imetengenezwa kwa ❤️ kwa jumuiya yetu', '© 2026 Le Ba Bembe - All rights reserved | Made with ❤️ for our community'],
  [/^Bienvenue, (.+)$/, 'Karibu, $1', 'Welcome, $1'],
  [/^Joyeux anniversaire, (.+) !$/, 'Heri ya siku ya kuzaliwa, $1!', 'Happy birthday, $1!'],
  [/^Joyeux Noël, (.+) !$/, 'Krismasi njema, $1!', 'Merry Christmas, $1!'],
  [/^Joyeuses fêtes de fin d'année, (.+) !$/, 'Heri ya sikukuu za mwisho wa mwaka, $1!', 'Happy holidays, $1!'],
  [/^Bonne et heureuse année, (.+) !$/, 'Heri ya mwaka mpya, $1!', 'Happy New Year, $1!'],
  [/^il y a (\d+) min$/, 'dakika $1 zilizopita', '$1 min ago'],
  [/^il y a (\d+) h$/, 'saa $1 zilizopita', '$1 h ago'],
  [/^il y a (\d+) j$/, 'siku $1 zilizopita', '$1 d ago'],
  [/^Village: (.+)$/, 'Kijiji: $1', 'Village: $1'],
  [/^(J'aime|Republier) (\d+)$/, (m, word, n) => `${DICT.get(word).sw} ${n}`, (m, word, n) => `${DICT.get(word).en} ${n}`],
  [/^Commentaires \((\d+)\)$/, 'Maoni ($1)', 'Comments ($1)'],
  [/^(\d+) commentaires?$/, 'Maoni $1', '$1 comment(s)'],
  [/^(\d+) personne\(s\)$/, 'Watu $1', '$1 person(s)'],
  [/^(\d+) génération\(s\)$/, 'Vizazi $1', '$1 generation(s)'],
  [/^(\d+) vues$/, 'Mara $1 imetazamwa', '$1 views'],
  [/^Republié par (.+)$/, 'Imechapishwa tena na $1', 'Reposted by $1'],
  [/^Envoi : (\d+) % \(gardez la page ouverte\)$/, 'Inatuma: $1 % (usifunge ukurasa)', 'Uploading: $1 % (keep the page open)'],
  [/^30 minutes et (\d+) Mo maximum \(MP4, MOV ou WebM\)\.$/, 'Mwisho dakika 30 na MB $1 (MP4, MOV au WebM).', 'Maximum 30 minutes and $1 MB (MP4, MOV or WebM).'],
  [/^Fichier trop lourd : (\d+) Mo \(maximum (\d+) Mo\)\.$/, 'Faili ni kubwa mno: MB $1 (mwisho MB $2).', 'File too large: $1 MB (maximum $2 MB).'],
  [/^Vidéo filmée \((.+) Mo\)\. Appuyez sur « Publier »\.$/, 'Video imerekodiwa (MB $1). Bonyeza « Chapisha ».', 'Video recorded ($1 MB). Tap « Publish ».'],
  [/^Famille (.+)$/, 'Familia ya $1', '$1 family'],
  [/^Enfants avec (.+)$/, 'Watoto na $1', 'Children with $1'],
  [/^Supprimer « (.+) » \? Cette action est définitive\.$/, 'Futa « $1 »? Huwezi kurudisha.', 'Delete « $1 »? This cannot be undone.'],
  [/^Supprimer la famille « (.+) » et son arbre \? Cette action est définitive\.$/, 'Futa familia « $1 » na mti wake? Huwezi kurudisha.', 'Delete the « $1 » family and its tree? This cannot be undone.'],
  [/^Retirer « (.+) » de l'arbre \? Ses enfants resteront, sans ce lien\.$/, 'Ondoa « $1 » kwenye mti? Watoto wake watabaki bila uhusiano huu.', 'Remove « $1 » from the tree? Their children stay, without this link.'],
  [/^Dernière mise à jour (.+)$/, 'Sasisho la mwisho $1', 'Last update $1']
];

const prefs = {
  get(key, fallback) { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch {} }
};
let language = prefs.get('langue', 'fr');

// Traduit un texte ; les symboles autour (📍, ❌, *, :) sont conservés
function translate(text) {
  if (language === 'fr') return text;
  const [, before, body, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  if (!body) return text;
  const one = s => {
    const exact = DICT.get(s);
    if (exact) return exact[language];
    for (const [pattern, sw, en] of PATTERNS) if (pattern.test(s)) return s.replace(pattern, language === 'sw' ? sw : en);
    return null;
  };
  let result = one(body.replace(/\s+/g, ' '));
  if (result === null) {
    const [, head, core, tail] = /^([^\p{L}\p{N}«]*)([\s\S]*?)((?: \*| :)?)$/u.exec(body.replace(/\s+/g, ' '));
    const found = one(core);
    result = found === null ? body : head + found + tail;
  }
  return before + result + after;
}

// ---------- Application à la page ----------
const NOT_TRANSLATED = '.pub-text, .pub-comment, script, style, [data-no-i18n], #chatMessages .message, .video-comment, .feed-comment, .person strong, .une-slide strong, .news-item h4, .news-item p, .family-history, #treeHistory, .video-card h3, .feed-info p, #membersGrid h3';
const ATTRIBUTES = ['placeholder', 'aria-label', 'title'];
const originals = new WeakMap(); // nœud -> { champ: { fr, shown } }

function localize(node, key, read, write) {
  const fields = originals.get(node) || originals.set(node, {}).get(node);
  const current = read();
  const record = fields[key];
  const fr = record && record.shown === current ? record.fr : current;
  const shown = translate(fr);
  fields[key] = { fr, shown };
  if (shown !== current) write(shown);
}

function translateNode(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    const parent = node.parentElement;
    if (!parent || parent.closest(NOT_TRANSLATED)) return;
    // Une option sans « value » utilise son texte comme valeur : on la fige en français
    if (parent.tagName === 'OPTION' && !parent.hasAttribute('value')) parent.setAttribute('value', node.nodeValue);
    localize(node, 'text', () => node.nodeValue, v => { node.nodeValue = v; });
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE || node.closest('script, style, [data-no-i18n]')) return;
  for (const name of ATTRIBUTES) if (node.hasAttribute(name)) localize(node, name, () => node.getAttribute(name), v => node.setAttribute(name, v));
  node.childNodes.forEach(translateNode);
}

new MutationObserver(changes => {
  for (const c of changes) {
    if (c.type === 'childList') c.addedNodes.forEach(translateNode);
    else translateNode(c.target);
  }
}).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });

for (const name of ['alert', 'confirm', 'prompt']) {
  const native = window[name].bind(window);
  window[name] = (message, ...rest) => native(translate(String(message)), ...rest);
}

// ---------- Choix de la langue et du thème ----------
function markChoices() {
  const theme = document.documentElement.dataset.theme || 'light';
  document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('active', b.dataset.lang === language));
  document.querySelectorAll('[data-theme-choice]').forEach(b => b.classList.toggle('active', b.dataset.themeChoice === theme));
}
function setLanguage(lang) {
  language = lang;
  prefs.set('langue', lang);
  document.documentElement.lang = lang;
  translateNode(document.body);
  markChoices();
}
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  prefs.set('theme', theme);
  markChoices();
}
setLanguage(language);
