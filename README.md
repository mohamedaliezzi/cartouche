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
| Quiz | Entraînement avec correction immédiate, examen chronométré noté sur 20, ou réponse rédigée corrigée par l'agent IA. |
| Code à compléter | Des trous dans le code du cours, avec une explication des erreurs et la solution. |

Trois niveaux, à choisir sur l'accueil ou dans les onglets Quiz et Code :

| Niveau | Quiz | Code | Réponse rédigée |
| --- | --- | --- | --- |
| Facile | 3 choix | Peu de trous, mots proposés | Mots utiles affichés |
| Moyen | 4 choix | Une lettre d'aide à la demande | Sans aide |
| Difficile | 5 choix proches | Plus de trous, sans indice | Une réponse incomplète ne rapporte rien |

Les questions ratées au quiz reviennent sur l'accueil le lendemain, puis 3 jours et 7 jours après chaque réussite. Elles sont gardées dans ton navigateur.

Sans l'agent IA, l'app reprend les phrases du cours et ne les réécrit pas. Un PDF bien structuré (titres, listes, code) donne un meilleur résultat. Les explications des mots de code viennent de `js/glossaire.js`.

## L'agent IA

Coche « Préparer avec l'agent IA » avant Start, ou lance-le depuis l'onglet Résumé. Il résume chaque chapitre, écrit des questions pour les trois niveaux et corrige les réponses rédigées. On peut l'arrêter et le relancer : il continue où il en était.

### Comment la précision est contrôlée

Un modèle IA peut se tromper. L'app ne le croit donc jamais sur parole :

- **Résumé :** une phrase est retirée si elle contient un mot technique ou un nombre absent du cours, si aucune phrase du cours ne contient l'essentiel de ses mots, ou si elle ne nomme pas la bonne notion. Sous chaque point, « Dans le cours » montre la phrase qui le prouve.
- **Questions :** l'agent reformule une définition du cours, rien de plus. La bonne réponse et les mauvais choix viennent du cours. La question est jetée si le sens a changé ou si l'agent ne retrouve pas la bonne notion deux fois de suite.
- **Réponse rédigée :** la réponse attendue vient du cours. L'agent la compare à la tienne, puis devine de quelle notion tu parles. Si ces deux avis ne vont pas dans le même sens, il dit qu'il ne peut pas confirmer et te laisse comparer.
- **Quiz et code :** la correction ne passe pas par l'IA. La solution est celle du cours. Un mot n'est caché que s'il est possible de le deviner, et les mots interchangeables (`public` ou `private`) ne le sont jamais.

Mesuré avec le vrai modèle sur 24 réponses d'étudiant jamais utilisées pour le réglage : aucun verdict faux, les 8 bonnes réponses reconnues, et 14 des 16 autres laissées à l'étudiant faute de certitude. C'est un petit test, pas une garantie.

Ces contrôles réduisent les erreurs sans les supprimer : en cas de doute, ton cours a raison.

### À savoir

- **Sans clé ni compte :** le modèle ([Qwen3 1.7B](https://huggingface.co/Qwen/Qwen3-1.7B)) tourne dans le navigateur grâce à [WebLLM](https://github.com/mlc-ai/web-llm). Le cours reste sur ton ordinateur.
- **Premier lancement :** environ 1 Go à télécharger, gardé ensuite par le navigateur. Prends une bonne connexion.
- **Matériel :** Chrome ou Edge à jour, sur un ordinateur avec environ 2 Go de mémoire graphique disponible. Le reste de l'app marche sans l'agent.
- **Durée :** sur une NVIDIA RTX 2050, environ 15 secondes par chapitre court. Sur une puce Intel intégrée, c'est beaucoup plus long et le modèle peut s'arrêter : relance, il reprend au chapitre interrompu.
- **Aller plus vite :** si ton PC a deux cartes graphiques, ouvre Paramètres Windows > Système > Affichage > Graphiques, ajoute ton navigateur, choisis « Hautes performances », puis redémarre-le.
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
| `js/moteur-local.js` | Crée résumés, quiz et exercices, corrige le code |
| `js/glossaire.js` | Explications des mots de code, à compléter librement |
| `js/agent.js` | Agent IA : résume, reformule les définitions, corrige les réponses rédigées |
| `js/partie.js` | Contrôle la révision sauvegardée dans le navigateur |
| `js/app.js` | Interface |
