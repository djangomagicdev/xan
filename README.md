# xan — ce soir / hier

**→ [djangomagicdev.github.io/xan](https://djangomagicdev.github.io/xan/)**

*Putain que c’est bon. Mais putain, j’ai fait quoi hier ?*

Une œuvre web interactive, mais pas trop : une nuit sous Xanax vécue en cinq
minutes, puis le lendemain matin. La nuit, tu ne fais presque rien : tu bouges,
tu cliques, tu maintiens. Le matin, ton téléphone te raconte ce que tu as fait.
Et ce que tu as fait, c’est toi qui l’as fait : la page retient tes photos, tes
phrases et le message que tu as écrit, et te les rend au réveil.

Casque conseillé.

## Le déroulé

| | |
|---|---|
| **ce soir** | 22:14, chez toi. Des pensées qui se bousculent, un cœur trop rapide. Un comprimé : *maintiens pour le prendre*. La chaleur monte depuis le centre de l’écran. |
| **la nuit** | Chez toi, le Comptoir, la Nuit, dehors, chez quelqu’un, la baignoire. Bouger fait sonner la nuit, cliquer prend une photo au flash et te fait dire n’importe quoi. Un *encore un ?* qui passe. Un message à quelqu’un à qui il ne fallait pas écrire. Et des trous noirs. |
| **hier** | 11:47, l’écran verrouillé. Les notifications reconstituent la nuit : la story publique, la note du bar, l’appel de quatorze minutes, les photos dont tu ne te souviens pas. Une frise pleine de trous. Sam, qui raconte la baignoire. La plaquette : il en manque plus que tu ne crois. |
| **le choix** | *Juste un demi. Pour tenir la journée.* Ou respirer. Si tu reprends, la nuit recommence, un peu moins bonne à chaque fois : les couleurs pâlissent, la musique se désaccorde, la plaquette se vide. |

## Sous la peau

- **HTML, CSS et JavaScript, sans dépendance ni build.** Servi tel quel par GitHub Pages.
- **Deux passes WebGL écrites à la main.** Une scène en basse résolution avec rémanence (bokeh en couches, pluie, caustiques, flash, la chambre du matin), puis un post-traitement plein écran (aberration chromatique, vision double, halo, migraine, grain). La résolution s’adapte à la machine.
- **Une bande-son générative en Web Audio, sans aucun fichier.** Une ambiance par lieu (nappes, piano de bar, club à 118 bpm, rue étouffée, gouttes), des clochettes sous le curseur, un cœur qui ralentit quand le comprimé agit, des notifications, et la tolérance qui désaccorde tout.
- **Un metteur en scène asynchrone.** Chaque acte attend ce que tu fais, ou finit par le faire à ta place.
- **Respectueuse.** `prefers-reduced-motion` est pris en compte, on peut tout faire sans le son et au clavier (espace pour flasher, maintenir et respirer, **M** pour couper le son). Aucun cookie, aucun traceur, aucune requête externe : rien de ce que tu écris ou photographies ne quitte ton écran.

La première version, une notice de médicament réécrite, reste dans l’historique
(tag `v1-notice`).

## Avertissement

C’est une œuvre d’art, pas un avis médical.
Les benzodiazépines mélangées à l’alcool peuvent provoquer des trous noirs, des chutes
et une dépression respiratoire.
Elles ne s’arrêtent **jamais** seul·e et d’un coup :
un médecin, un pharmacien ou un CSAPA peuvent accompagner la diminution.

## Si ça ne va pas

- **3114** : numéro national de prévention du suicide, gratuit, 24 h/24, 7 j/7
- **0 800 23 13 13** : Drogues Info Service, anonyme et gratuit, 7 j/7
- **15** ou **112** : urgence médicale
- **[findahelpline.com](https://findahelpline.com)** : ailleurs dans le monde

## Crédits

Polices : [Fraunces](https://github.com/undercasetype/Fraunces) (Undercase Type)
et [IBM Plex Mono](https://github.com/IBM/plex), sous licence SIL Open Font
License 1.1 (voir [`fonts/OFL.txt`](fonts/OFL.txt)).
