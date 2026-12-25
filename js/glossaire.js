// Explications des mots de code les plus courants, par langage.
// Elles enrichissent les résumés, les cartes et le quiz. Ajoute les tiennes !
const GLOSSAIRE = {
  Java: {
    "class": "déclare une classe, le modèle à partir duquel on crée des objets",
    "interface": "déclare un contrat : une liste de méthodes à écrire dans les classes qui l'implémentent",
    "extends": "fait hériter la classe d'une autre classe",
    "implements": "engage la classe à écrire les méthodes d'une interface",
    "abstract": "marque une classe non instanciable ou une méthode sans corps",
    "public": "rend l'élément accessible depuis toutes les classes",
    "private": "réserve l'élément à sa propre classe (encapsulation)",
    "protected": "limite l'accès au même package et aux sous-classes",
    "static": "rattache l'élément à la classe elle-même, sans créer d'objet",
    "final": "interdit la réaffectation, la redéfinition ou l'héritage",
    "void": "indique que la méthode ne renvoie aucune valeur",
    "new": "crée un objet en appelant le constructeur de la classe",
    "this": "désigne l'objet courant",
    "super": "donne accès au constructeur ou aux méthodes de la classe mère",
    "return": "termine la méthode et renvoie une valeur",
    "try": "entoure le code qui peut lever une exception",
    "catch": "traite l'exception levée dans le bloc try",
    "finally": "s'exécute toujours, qu'il y ait une exception ou non",
    "throw": "lève une exception",
    "throws": "annonce les exceptions que la méthode peut lever",
    "@Override": "signale que la méthode redéfinit celle de la classe mère ou de l'interface",
    "ArrayList": "liste dont la taille s'adapte aux éléments ajoutés",
    "HashMap": "collection qui associe chaque clé à une valeur",
    "onCreate": "méthode Android appelée à la création de l'activité",
    "setContentView": "associe l'activité à son fichier de layout",
    "findViewById": "récupère une vue du layout grâce à son identifiant",
    "setOnClickListener": "définit l'action à exécuter au clic",
    "Bundle": "ensemble de données clé-valeur, utilisé pour sauvegarder ou transmettre un état",
    "Intent": "message Android qui demande une action, comme ouvrir une autre activité",
    "putExtra": "ajoute une donnée à transmettre avec l'intent",
    "startActivity": "lance l'activité décrite par l'intent",
    "Toast": "petit message affiché quelques instants à l'écran",
  },
  XML: {
    "xmlns:android": "déclare l'espace de noms qui donne accès aux attributs Android",
    "LinearLayout": "aligne ses enfants en ligne ou en colonne",
    "RelativeLayout": "place ses enfants les uns par rapport aux autres",
    "ConstraintLayout": "place ses enfants grâce à des contraintes",
    "RecyclerView": "affiche une longue liste en réutilisant les vues",
    "TextView": "affiche un texte",
    "EditText": "champ de saisie de texte",
    "ImageView": "affiche une image",
    "Button": "affiche un bouton cliquable",
    "layout_width": "fixe la largeur de la vue",
    "layout_height": "fixe la hauteur de la vue",
    "match_parent": "prend toute la place disponible dans le parent",
    "wrap_content": "adapte la taille de la vue à son contenu",
    "orientation": "choisit l'alignement des enfants : horizontal ou vertical",
    "layout_weight": "répartit l'espace restant entre les vues",
    "android:id": "donne un identifiant à la vue pour la retrouver dans le code",
    "android:text": "définit le texte affiché",
    "android:onClick": "nomme la méthode à appeler au clic",
    "manifest": "racine du fichier qui décrit l'application à Android",
    "activity": "déclare une activité de l'application",
    "intent-filter": "indique les intents auxquels le composant répond",
    "uses-permission": "demande une autorisation, par exemple l'accès à internet",
  },
  HTML: {
    "div": "bloc générique qui regroupe du contenu", "span": "conteneur en ligne pour une partie de texte",
    "form": "formulaire qui envoie des données", "input": "champ de saisie", "href": "adresse cible d'un lien",
    "class": "donne une classe réutilisable pour le style", "id": "identifiant unique dans la page",
    "ul": "liste à puces", "head": "informations sur la page, non affichées", "body": "contenu visible de la page",
  },
  SQL: {
    "SELECT": "choisit les colonnes à lire", "FROM": "indique la table à lire", "WHERE": "filtre les lignes selon une condition",
    "JOIN": "combine les lignes de deux tables selon un lien", "GROUP BY": "regroupe les lignes pour calculer un résultat par groupe",
    "HAVING": "filtre les groupes après un GROUP BY", "ORDER BY": "trie le résultat", "INSERT INTO": "ajoute des lignes dans une table",
    "UPDATE": "modifie des lignes existantes", "DELETE": "supprime des lignes", "CREATE TABLE": "crée une table",
    "PRIMARY KEY": "identifie chaque ligne de façon unique", "FOREIGN KEY": "relie une ligne à la clé d'une autre table", "NOT NULL": "rend la colonne obligatoire",
  },
  Python: {
    "def": "définit une fonction", "class": "définit une classe", "self": "désigne l'objet courant dans une méthode",
    "__init__": "initialise un nouvel objet", "import": "charge un module", "return": "renvoie une valeur",
    "for": "parcourt les éléments d'une séquence", "while": "répète tant que la condition est vraie", "with": "ouvre une ressource et la libère automatiquement",
    "lambda": "crée une petite fonction sans nom", "try": "entoure le code qui peut lever une exception", "except": "traite l'exception levée",
  },
  JavaScript: {
    "const": "déclare une variable non réaffectable", "let": "déclare une variable réaffectable, limitée à son bloc",
    "function": "déclare une fonction", "async": "indique que la fonction renvoie une promesse", "await": "attend le résultat d'une promesse",
    "querySelector": "trouve le premier élément qui correspond au sélecteur CSS", "addEventListener": "réagit à un évènement, comme un clic",
    "fetch": "envoie une requête HTTP", "return": "renvoie une valeur", "map": "crée un tableau en transformant chaque élément",
  },
  Kotlin: {
    "fun": "déclare une fonction", "val": "déclare une variable non réaffectable", "var": "déclare une variable modifiable",
    "class": "déclare une classe", "override": "redéfinit une méthode de la classe mère", "null": "représente l'absence de valeur",
    "when": "choisit une branche selon la valeur, comme un switch", "lateinit": "reporte l'initialisation d'une propriété non nulle",
  },
  C: {
    "#include": "insère un fichier d'en-tête", "printf": "affiche un texte formaté", "scanf": "lit une saisie",
    "malloc": "réserve de la mémoire dynamiquement", "free": "libère la mémoire réservée par malloc", "struct": "regroupe plusieurs champs dans un type",
    "return": "termine la fonction et renvoie une valeur", "sizeof": "donne la taille en octets d'un type ou d'une variable",
  },
};

// Explique les mots connus d'un code, dans leur ordre d'apparition
function expliquerCode(code, langage) {
  const net = langage === "XML" || langage === "HTML" ? code : code.replace(/"[^"\n]*"|\/\/.*$/gm, " ");
  return Object.entries(GLOSSAIRE[langage] || {})
    .map(([mot, sens]) => ({ mot, sens, i: net.search(new RegExp(`(?<![\\w@])${mot}(?!\\w)`)) }))
    .filter((n) => n.i >= 0)
    .sort((a, b) => a.i - b.i)
    .slice(0, 10)
    .map(({ mot, sens }) => ({ mot, sens }));
}
