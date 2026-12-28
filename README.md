# Le-ba-bembe
Un site web de la communauté Bembe 

## Vidéos et sauvegarde (Cloudinary)

1. Créer un compte gratuit sur https://cloudinary.com
2. Copier la valeur « API environment variable » (commence par `cloudinary://`).
3. Sur Render : service > Environment > ajouter `CLOUDINARY_URL` avec cette valeur (sans `CLOUDINARY_URL=`).

Limites : 30 minutes et 100 Mo par vidéo (offre gratuite). Avec une offre payante, ajouter `VIDEO_MAX_MB`.
La base de données (membres, familles, messages, vidéos) est aussi copiée dans Cloudinary, en accès privé.
Ne publiez jamais la valeur de `CLOUDINARY_URL` dans ce dépôt, qui est public.
