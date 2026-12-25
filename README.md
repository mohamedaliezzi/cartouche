# Cartouche, la borne de révision

Insère tes cours en PDF comme des cartouches de jeu. L'app en tire des **résumés**, des **cartes mémoire**, des **quiz** et des **codes à compléter** (Java, XML, SQL, Python…).

C'est un outil **individuel** : chaque étudiant insère ses propres cours et prépare ses propres révisions. Ce dépôt contient seulement le générateur, aucun résumé.

Tout se passe dans ton navigateur : pas de compte, pas de clé. Tes PDF, tes résumés et tes scores restent sur ton ordinateur, personne d'autre ne les voit.

## Lancer l'app

Télécharge le projet et ouvre `index.html` dans Chrome, Edge ou Firefox. Il n'y a rien à installer, mais il faut une connexion internet pour charger le lecteur PDF et les polices.

## Utilisation

1. Dépose tes PDF n'importe où sur la page, clique sur la fente, ou colle-les avec Ctrl+V.
2. Appuie sur **Start**.

Limites : 5 PDF, 20 Mo par fichier, 200 pages au total. Un PDF scanné ne contient pas de texte : convertis-le d'abord avec un outil d'OCR.

`exemple/cours-android.pdf` permet d'essayer tout de suite.

| Onglet | Contenu |
| --- | --- |
| Résumé | Mots à connaître, définitions, points clés, points à retenir, exemples de code expliqués. Imprimable. |
| Cartes | Une notion au recto, son explication au verso. Les cartes à revoir reviennent dans le paquet. |
| Quiz | Entraînement avec correction immédiate, ou examen chronométré noté sur 20. |
| Code à compléter | Des trous dans le code du cours, avec indices et solution. |

Les questions ratées au quiz reviennent sur l'accueil le lendemain, puis 3 jours et 7 jours après chaque réussite. Elles sont gardées dans ton navigateur.

Sans l'agent IA, l'app reprend les phrases du cours et ne les réécrit pas. Un PDF bien structuré (titres, listes, code) donne un meilleur résultat. Les explications des mots de code viennent de `js/glossaire.js`.

## L'agent IA

Dans l'onglet Résumé, « Résumer avec l'agent IA » lance un petit agent. Pour chaque chapitre, il :

1. lit le contenu tiré du PDF ;
2. rédige un résumé avec ses mots ;
3. vérifie son texte : une phrase qui contient un mot technique ou un nombre absent du cours est retirée, et il recommence une fois.

Il termine par une vue d'ensemble. On peut l'arrêter et le relancer : il continue au chapitre suivant.

- **Sans clé ni compte :** le modèle ([Qwen3 1.7B](https://huggingface.co/Qwen/Qwen3-1.7B)) tourne dans le navigateur grâce à [WebLLM](https://github.com/mlc-ai/web-llm). Le cours reste sur ton ordinateur.
- **Premier lancement :** environ 1 Go à télécharger, gardé ensuite par le navigateur. Prends une bonne connexion.
- **Matériel :** Chrome ou Edge à jour, sur un ordinateur avec environ 2 Go de mémoire graphique disponible. Le reste de l'app marche sans l'agent.
- **Limite :** c'est un petit modèle, il peut se tromper. Compare avec ton cours.

## Mettre en ligne avec GitHub Pages

1. Envoie le projet sur un dépôt GitHub.
2. Dans **Settings > Pages**, choisis la branche `main` et le dossier `/ (root)`.
3. Donne le lien affiché aux étudiants. Chacun travaille dans son propre navigateur : rien n'est mis en commun.

## Le code

| Fichier | Rôle |
| --- | --- |
| `index.html`, `style.css` | La page et le design |
| `js/pdf.js` | Lit le texte des PDF |
| `js/moteur-local.js` | Crée résumés, quiz et exercices |
| `js/glossaire.js` | Explications des mots de code, à compléter librement |
| `js/agent.js` | Agent IA : lit, résume, vérifie |
| `js/partie.js` | Contrôle la révision sauvegardée dans le navigateur |
| `js/app.js` | Interface |
