# Vidéos de projet

Les cartes de la page d'accueil basculent de l'image à une vidéo au
survol. Le code les attend déjà : il suffit de déposer les fichiers
ici, aux noms exacts indiqués plus bas. Aucune modification du HTML
n'est nécessaire.

Tant qu'un fichier est absent, la carte se comporte comme une carte
sans vidéo : l'image reste affichée et rien ne clignote.

## Format attendu

| | |
|---|---|
| Formats | `.webm` (VP9) **et** `.mp4` (H.264) — les deux, pour couvrir tous les navigateurs |
| Durée | 5 à 10 secondes, en boucle propre (la fin doit raccorder au début) |
| Largeur | 1280 px maximum |
| Poids | moins de 2 Mo par fichier |
| Son | aucun — la piste audio doit être retirée, pas seulement coupée |
| Cadence | 24 ou 30 images par seconde |

## Noms de fichiers

```
campusconnect.webm            campusconnect.mp4
zarza-ski.webm                zarza-ski.mp4
wall-is-you.webm              wall-is-you.mp4
conseil-schtroumpfs.webm      conseil-schtroumpfs.mp4
mont-saint-michel.webm        mont-saint-michel.mp4
exploration-algorithmique.webm exploration-algorithmique.mp4
serveur-dhcp.webm             serveur-dhcp.mp4
```

## Convertir un enregistrement

À partir d'un screencast quelconque, avec ffmpeg :

```sh
# webm : la meilleure compression, lu par Chrome, Firefox et Edge
ffmpeg -i source.mp4 -t 8 -an -vf "scale=1280:-2,fps=30" \
       -c:v libvpx-vp9 -crf 36 -b:v 0 zarza-ski.webm

# mp4 : le repli universel, nécessaire pour Safari
ffmpeg -i source.mp4 -t 8 -an -vf "scale=1280:-2,fps=30" \
       -c:v libx264 -crf 26 -preset slow -movflags +faststart zarza-ski.mp4
```

`-an` retire la piste audio, `-t 8` coupe à huit secondes,
`-movflags +faststart` place l'index du mp4 au début du fichier pour
que la lecture démarre sans attendre le téléchargement complet.
