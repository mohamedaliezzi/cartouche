// Générateur : crée la révision dans le navigateur, sans IA.
// Idée : repérer titres, phrases importantes et blocs de code grâce à la mise en page du PDF.

const PUCE = /^\s*(?:[•▪■●○◦‣➢➤✓✔▶\uf0b7\uf0a7\uf0d8*–—-]|o(?=\s))\s*/;
const VERBES = "est|sont|permet(?:tent)?|désigne(?:nt)?|représente(?:nt)?|sert à|servent à|consiste à|correspond(?:ent)? à|contient|définit|décrit|gère|fournit|indique|is|are|allows?|represents?|provides?|defines?|contains?";
const DEFINITION = new RegExp(`^(?:(?:une?|les?|la|the|an?)\\s+|l['’]\\s*)?(.{2,45}?)\\s+(${VERBES})\\s+(.{15,})$`, "i");
const DEUX_POINTS = /^([^:.,;]{2,45}?)\s*:\s+(.{20,})$/;
const PRONOM = /^(il|elle|ils|elles|on|ce|c|cela|ceci|cette|ces|ça|qui|que|nous|vous|it|this|that|there|they|we|you|exemple|example|remarque|note|attention|important|figure|si|if|quand)(?![\p{L}])/iu;
const IMPORTANT = /important|attention|obligatoire|toujours|jamais|doit|doivent|remarque|différence|contrairement|essentiel|principal|avantage|inconvénient|must|always|never|note that|difference/i;

// Niveaux de difficulté, du plus simple au plus exigeant
const NIVEAUX = {
  1: { nom: "Facile", texte: "3 choix par question, mots proposés pour le code.", choix: 3 },
  2: { nom: "Moyen", texte: "4 choix par question, une lettre d'aide pour le code.", choix: 4 },
  3: { nom: "Difficile", texte: "5 choix proches, plus de trous et aucun indice.", choix: 5 },
};

const melanger = (t) => {
  t = [...t];
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
};

function genererRevision(cours) {
  const chapitres = [], notions = [], phrases = [], blocs = [];
  for (const c of cours) {
    for (const s of decouper(c)) {
      const r = resumer(s);
      const codes = s.codes.map((code) => {
        const langage = langageDe(code);
        return { langage, code, notes: expliquerCode(code, langage) };
      });
      notions.push(...r.notions.map((n) => ({ ...n, chapitre: s.titre })));
      phrases.push(...r.phrases);
      blocs.push(...codes.map((b) => ({ ...b, titre: s.titre })));
      if (r.definitions.length || r.points.length || r.retenir.length || codes.length) {
        chapitres.push({
          titre: s.titre, source: `${c.nom}, page ${s.page}`,
          definitions: r.definitions, points: r.points, retenir: r.retenir, codes,
        });
      }
    }
  }
  if (!chapitres.length) throw new Error("Pas assez de texte pour créer une révision.");
  return {
    titre: cours.map((c) => c.nom).join(" + "),
    chapitres,
    quiz: creerQuiz(notions, phrases, blocs),
    exercices: creerExercices(blocs),
  };
}

/* ---------- Découpage du PDF ---------- */

function ligneDeCode(l, monoFiable) {
  const t = l.texte.trim();
  if (monoFiable && l.mono) return true;
  return /^<[/?!]?[\w:.-]+(\s|>|\/>|$)/.test(t)                       // balise XML / HTML
    || /^[\w:.-]+\s*=\s*"[^"]*"\s*\/?>?$/.test(t)                     // attribut XML
    || /^(\/\/|\/\*|@[A-Z]\w+|#include)/.test(t)
    || /^[{}()\];,\s]+$/.test(t)
    || (/[{}]$/.test(t) && !/^\p{Lu}\p{Ll}+ \p{Ll}+ \p{Ll}/u.test(t))
    || (/\S;$/.test(t) && /[=().]|^(import|package|return|int|String)\b/.test(t))
    || /^(SELECT|INSERT INTO|CREATE TABLE|UPDATE|DELETE FROM)\s/.test(t);
}

function decouper({ nom, lignes }) {
  // Taille du texte normal = la plus fréquente
  const poids = {};
  let mono = 0, total = 0;
  for (const l of lignes) {
    poids[l.taille] = (poids[l.taille] || 0) + l.texte.length;
    total += l.texte.length;
    if (l.mono) mono += l.texte.length;
  }
  const normal = Number(Object.entries(poids).sort((a, b) => b[1] - a[1])[0]?.[0] || 10);
  const monoFiable = mono < total * 0.6;
  const bord = Math.max(...lignes.map((l) => l.droite), 1);

  const sections = [];
  let s = null, code = [], prec = null;
  const ouvrir = (titre, page) => {
    // Diapos qui se suivent avec le même titre : une seule section
    if (s?.titre.toLowerCase() === titre.toLowerCase()) return;
    sections.push((s = { titre, page, paragraphes: [], codes: [] }));
  };
  const fermerCode = () => {
    if (code.length >= 2) {
      const gauche = Math.min(...code.map((l) => l.x));
      s.codes.push(code.map((l) => {
        const t = l.texte.trimEnd();
        const largeur = (l.droite - l.x) / Math.max(l.texte.length, 1) || l.taille / 2;
        return " ".repeat(Math.max(0, Math.round((l.x - gauche) / largeur))) + t;
      }).join("\n"));
    } else if (code.length) s.paragraphes.push({ t: code[0].texte.trim() });
    code = [];
  };

  for (const l of lignes) {
    const t = l.texte.trim();
    if (ligneDeCode(l, monoFiable)) {
      if (!s) ouvrir(nom, l.page);
      code.push(l);
      prec = null;
      continue;
    }
    if (s) fermerCode();
    const court = t.length < 90 && /\p{L}{2}/u.test(t) && !/[.;,]$/.test(t) && !PUCE.test(t);
    const numerote = /^(\d+(\.\d+)*[.)]?|[IVX]+[.)]|chapitre \d+|partie \d+)\s*[-:]?\s*\p{Lu}/iu.test(t);
    if (court && (l.taille >= normal * 1.15 || (numerote && t.length < 60 && l.taille >= normal))) {
      // Titre sur deux lignes : on recolle
      if (prec?.titre && prec.page === l.page && prec.taille === l.taille && !numerote && !s.paragraphes.length && prec.y - l.y < l.taille * 1.7) {
        s.titre += " " + t;
      } else ouvrir(t.replace(/\s*:$/, ""), l.page);
      prec = { ...l, titre: true };
      continue;
    }
    if (!s) ouvrir(nom, l.page);
    const nouveau = !prec || prec.titre || /;$/.test(prec.texte.trim()) || PUCE.test(l.texte) || prec.page !== l.page
      || prec.y - l.y > l.taille * 2
      || (/^\p{Lu}/u.test(t) && prec.droite < bord * 0.75);
    if (nouveau) s.paragraphes.push({ t: t.replace(PUCE, ""), puce: PUCE.test(l.texte) });
    else s.paragraphes[s.paragraphes.length - 1].t += " " + t;
    prec = l;
  }
  if (s) fermerCode();
  return sections;
}

const enPhrases = (p) => p.replace(/\s+/g, " ").split(/(?<=[.!?])\s+(?=[\p{Lu}«"])/u).map((x) => x.trim()).filter(Boolean);

/* ---------- Résumé ---------- */

function trouverDefinition(phrase) {
  const m = phrase.match(DEFINITION);
  const d = m ? { terme: m[1], sens: `${m[2]} ${m[3]}` } : null;
  const n = !d && phrase.match(DEUX_POINTS);
  const r = d || (n && { terme: n[1], sens: n[2] });
  if (!r || PRONOM.test(r.terme) || r.terme.split(/\s+/).length > 5 || /[,()«»]/.test(r.terme)) return null;
  return { terme: r.terme.trim(), sens: r.sens.replace(/\s*[.;]$/, "").replace(/^(est|sont|is|are)\s+(?=(une?|des|les?|la|an?|the)\s|l['’])/i, ""), phrase };
}

const majuscule = (t) => t[0].toUpperCase() + t.slice(1);
const sansFin = (t) => t.replace(/\s*[;,]$/, "");

// Range tout le contenu utile d'une section : définitions, points clés, points à retenir
function resumer({ paragraphes }) {
  const r = { definitions: [], points: [], retenir: [], notions: [], phrases: [] };
  const vus = new Set();
  let liste = null, suite = false; // liste ouverte par une phrase qui finit par « : »

  for (const { t, puce } of paragraphes) {
    const texte = t.replace(/\s+/g, " ").trim();
    if (/:$/.test(texte) && texte.length > 8) {
      r.points.push((liste = { titre: "", texte, sous: [] }));
      suite = false;
      continue;
    }
    const element = liste && (puce || suite || /;$/.test(texte));
    suite = element && /;$/.test(texte);
    if (!element) liste = null;

    for (const brute of enPhrases(texte)) {
      const phrase = sansFin(brute);
      const cle = phrase.toLowerCase();
      if (vus.has(cle) || !/\p{L}{3}/u.test(phrase) || /\?$/.test(phrase)) continue;
      vus.add(cle);
      const def = trouverDefinition(phrase);
      if (def) r.notions.push(def);
      else if (phrase.length > 30) r.phrases.push(phrase);

      if (element) liste.sous.push(phrase);
      else if (phrase.length < 15) continue;
      else if (IMPORTANT.test(def ? def.terme : phrase)) r.retenir.push(phrase.replace(/^(attention|important|remarque|note|à retenir)\s*[:!]\s*/i, "").replace(/^./, (x) => x.toUpperCase()));
      else if (def) r.definitions.push({ titre: majuscule(def.terme), texte: def.sens });
      else r.points.push({ titre: "", texte: phrase, sous: [] });
    }
  }
  r.points = r.points.filter((p) => p.sous.length || !/:$/.test(p.texte));
  return r;
}

/* ---------- Quiz ---------- */

const TECHNIQUE = /(?<![\w.])(?:[A-Z][a-z]+[A-Z]\w*|[a-z]+[A-Z]\w*|[A-Z]{3,}|[a-z]+_[a-z_]+)(?!\w)/g;
const couper = (t) => (t.length > 170 ? t.slice(0, 167).replace(/\s\S*$/, "") + "…" : t);
const uniques = (t, cle) => [...new Map(t.map((x) => [cle(x).toLowerCase(), x])).values()];

// Compare deux textes par leurs mots importants, sans tenir compte des accents ni des terminaisons
const VIDES = new Set("avec sans dans pour cette sont etre plus leur leurs elle elles nous vous mais donc comme tout tous toute toutes aussi entre chaque peut peuvent fait ainsi alors lorsque quand quelle quel quels quelles that this with from which their when what".split(" "));
function racines(t) {
  const mots = t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[\p{L}\d_]{3,}/gu) || [];
  return new Set(mots.filter((m) => !VIDES.has(m) && (m.length > 3 || /\d/.test(m))).map((m) => m.slice(0, 6)));
}
// Part des mots importants de « a » présents dans « b », de 0 à 1
function proximite(a, b) {
  const x = [...racines(a)], y = racines(b);
  return x.length ? x.filter((m) => y.has(m)).length / x.length : 0;
}

// Mélange la bonne réponse avec d'autres choix, tous différents. Un choix trop proche
// de la bonne réponse est écarté : il pourrait être juste lui aussi.
function question(niveau, texte, bonne, autres, explication) {
  const faux = uniques(autres, (x) => x)
    .filter((x) => x.toLowerCase() !== bonne.toLowerCase() && !(racines(x).size > 2 && proximite(x, bonne) > 0.6))
    .slice(0, NIVEAUX[niveau].choix - 1);
  if (faux.length < 2) return null;
  const choix = melanger([bonne, ...faux]);
  return { niveau, question: texte, choix, reponse: choix.indexOf(bonne), explication };
}

function creerQuiz(notions, phrases, blocs) {
  const defs = uniques(notions, (d) => d.terme);
  const sens = (d) => couper(masquer(d.sens, d.terme));
  // Notions du même chapitre : les confondre est plus facile, donc on les propose au niveau difficile
  const voisines = (d) => {
    const autres = melanger(defs.filter((x) => x !== d));
    return [...autres.filter((x) => x.chapitre === d.chapitre), ...autres.filter((x) => x.chapitre !== d.chapitre)];
  };

  const surNotions = defs.flatMap((d) => {
    const proches = voisines(d);
    const loin = [...proches].reverse();
    const versSens = (n, autres) => question(n, `« ${d.terme} » : quelle description est juste ?`, sens(d), autres.map(sens), d.phrase);
    const versTerme = (n, autres) => question(n, `Quelle notion correspond à cette description ?\n« ${sens(d)} »`, d.terme, autres.map((x) => x.terme), d.phrase);
    const trouvees = [versSens(1, loin), versTerme(2, loin), versSens(3, proches), versTerme(3, proches)].filter(Boolean);
    if (trouvees.length) return trouvees;
    // Trop peu de notions pour plusieurs choix : vrai ou faux
    const autre = proches.find((x) => proximite(x.sens, d.sens) < 0.4);
    const vrai = !autre || Math.random() < 0.5;
    return [1, 2, 3].map((niveau) => ({
      niveau, question: `Vrai ou faux ?\n${d.terme} : ${couper(vrai ? d.sens : autre.sens)}`,
      choix: ["Vrai", "Faux"], reponse: vrai ? 0 : 1, explication: d.phrase,
    }));
  });

  // Phrase du cours dont un mot technique est caché
  const mots = [...new Set(phrases.flatMap((p) => p.match(TECHNIQUE) || []))];
  const surPhrases = phrases.flatMap((p) => {
    const mot = p.match(TECHNIQUE)?.[0];
    if (!mot) return [];
    const autres = melanger(mots.filter((m) => !p.includes(m)));
    return [2, 3].map((n) => question(n, `Complète la phrase :\n« ${couper(p.split(mot).join("_____"))} »`, mot, autres, p));
  });

  // Rôle d'un mot de code, et l'inverse au niveau difficile
  const surCode = uniques(blocs.flatMap((b) => b.notes.map((n) => ({ ...n, langage: b.langage }))), (n) => n.langage + n.mot).flatMap((n) => {
    const glossaire = melanger(Object.entries(GLOSSAIRE[n.langage] || {}));
    const explication = `${n.mot} : ${n.sens}.`;
    const role = (niveau) => question(niveau, `Dans un code ${n.langage}, à quoi sert « ${n.mot} » ?`, majuscule(n.sens), glossaire.map(([, s]) => majuscule(s)), explication);
    return [role(1), role(2), question(3, `En ${n.langage}, quel mot a ce rôle ?\n« ${majuscule(n.sens)} »`, n.mot, glossaire.map(([m]) => m), explication)];
  });

  // Au plus 40 questions gardées par niveau, 20 tirées au hasard à chaque partie
  const toutes = melanger([...surNotions, ...surPhrases, ...surCode].filter(Boolean));
  return Object.keys(NIVEAUX).flatMap((n) => toutes.filter((q) => q.niveau === Number(n)).slice(0, 40));
}

const masquer = (t, terme) => t.split(terme).join("…");

/* ---------- Code à compléter ---------- */

const MOTS_CLES = /^(abstract|class|extends|implements|void|new|return|super|this|try|catch|throws?|switch|case|for|else|import|package|function|fun|def|lambda|SELECT|FROM|WHERE|INSERT|INTO|VALUES|CREATE|TABLE|JOIN|UPDATE|SET|DELETE|PRIMARY|KEY)$/;
// Plusieurs réponses se valent souvent (public ou private, if ou while) : jamais de trou sur ces mots
const AMBIGUS = /^(public|private|protected|internal|final|static|const|let|var|val|if|while|override|int|long|float|double)$/;
// Valeurs correctes l'une comme l'autre dans un layout
const EQUIVALENTS = [["match_parent", "wrap_content", "fill_parent"], ["horizontal", "vertical"]];

const echapper = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const contientMot = (texte, mot) => new RegExp(`(?<!\\w)${echapper(mot)}(?!\\w)`).test(texte);
const motConnu = (mot, langage) => MOTS_CLES.test(mot) || [mot, "android:" + mot].some((m) => Object.hasOwn(GLOSSAIRE[langage] || {}, m));

function langageDe(code) {
  const tests = [
    ["HTML", /<(html|div|body|head|p|ul|form|span)\b/i], ["XML", /^\s*<[/?\w]/m],
    ["SQL", /\b(SELECT|INSERT INTO|CREATE TABLE|UPDATE)\b/], ["C", /#include|printf\(/],
    ["Kotlin", /\bfun \w+\(|\bval \w+/], ["Python", /\bdef \w+\(.*:|^\s*from \w+ import/m],
    ["Java", /\b(public|private|protected|class|void|String|new|int)\b/], ["JavaScript", /\b(const|let|function)\b|=>/],
  ];
  return tests.find(([, r]) => r.test(code))?.[0] || "Code";
}

function creerExercices(blocs) {
  // Du moins au plus de trous
  const TROUS = { 1: { part: 4, max: 4 }, 2: { part: 2.5, max: 6 }, 3: { part: 1.5, max: 10 } };
  return blocs
    .filter((b) => b.code.split("\n").length >= 3)
    .slice(0, 15)
    .flatMap((b) => Object.keys(NIVEAUX).map((n) => trouer(b, Number(n), TROUS[n])))
    .filter(Boolean);
}

function trouer({ code, langage, titre }, niveau, { part, max }) {
  const lignes = code.split("\n");
  const candidats = lignes.map((l, i) => ({ i, mot: motATrouer(l, langage, lignes.filter((_, k) => k !== i).join("\n")) })).filter((c) => c.mot);
  const nb = Math.min(max, Math.max(2, Math.round(lignes.length / part)), candidats.length);
  // Trous répartis du début à la fin du code
  let trous = Array.from({ length: nb }, (_, k) => candidats[Math.floor((k * candidats.length) / nb)]);
  const ecrire = (marque) => lignes.map((l, i) => {
    const mot = trous.find((t) => t.i === i)?.mot;
    return mot ? l.slice(0, mot.debut) + marque(mot.texte) + l.slice(mot.debut + mot.texte.length) : l;
  }).join("\n");
  // Un nom propre au programme doit rester visible ailleurs, sinon il est impossible à deviner
  for (const t of [...trous]) {
    if (!motConnu(t.mot.texte, langage) && !contientMot(ecrire(() => " "), t.mot.texte)) trous = trous.filter((x) => x !== t);
  }
  if (trous.length < 2) return null;
  return { niveau, titre, langage, consigne: "Retrouve les mots manquants de ce code vu dans le cours.", code: ecrire((m) => `⟦${m}⟧`) };
}

// Tolère espaces et guillemets différents, mais garde les majuscules (Java y est sensible)
const normaliser = (t) => t.trim().replace(/\s+/g, " ").replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'");

// Corrige un trou sans jamais deviner : la solution est le code du cours.
// Renvoie { juste, message } ; le message explique l'erreur sans donner la réponse.
function corrigerTrou(saisie, solution, langage) {
  const a = normaliser(saisie), b = normaliser(solution);
  if (a === b) return { juste: true, message: "" };
  if (!a) return { juste: false, message: "" };
  if (a.toLowerCase() === b.toLowerCase()) {
    return /^(SQL|HTML)$/.test(langage) ? { juste: true, message: "" }
      : { juste: false, message: `le mot est bon, mais pas les majuscules. ${langage || "Ce langage"} les distingue.` };
  }
  if (EQUIVALENTS.some((g) => g.includes(a) && g.includes(b))) {
    return { juste: true, message: `« ${a} » est une valeur valide. Le cours écrit « ${b} », ce qui change l'affichage.` };
  }
  const connu = Object.entries(GLOSSAIRE[langage] || {}).find(([m]) => m === a || m === "android:" + a);
  if (connu) return { juste: false, message: `« ${a} » ${/^(XML|HTML)$/.test(langage) ? "a un autre rôle" : "ne convient pas ici"} : ${connu[1]}.` };
  return { juste: false, message: `« ${a} » n'est pas le mot attendu.` };
}

// Choisit le mot le plus utile à deviner sur une ligne. « reste » : les autres lignes du code.
function motATrouer(ligne, langage, reste) {
  if (/^\s*(\/\/|\/\*|\*|#(?!include)|<!--|<\?)/.test(ligne)) return null;
  const mots = [];
  const ajouter = (texte, debut, note) => {
    if (AMBIGUS.test(texte) || !(motConnu(texte, langage) || contientMot(reste, texte))) return;
    mots.push({ texte, debut, note: note + Math.random() * 2 });
  };
  if (langage === "XML" || langage === "HTML") {
    for (const m of ligne.matchAll(/<\/?([\w.:-]+)/g)) ajouter(m[1], m.index + m[0].length - m[1].length, 2);
    for (const m of ligne.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) {
      if (m[1].startsWith("xmlns")) continue;
      const nom = m[1].split(":").pop(); // android:text : on ne cache que « text »
      ajouter(nom, m.index + m[1].length - nom.length, 2);
      // Un texte libre ou un identifiant ne se devine pas
      if (/^[a-z][a-z_]{2,24}$/.test(m[2]) && !/^(text|hint|id|title|name|label|value)$/.test(nom)) ajouter(m[2], m.index + m[0].length - 1 - m[2].length, 2);
    }
  } else {
    // Les chaînes et commentaires sont masqués pour ne pas y faire de trous
    const net = ligne.replace(/"[^"]*"|\/\/.*$/g, (x) => " ".repeat(x.length));
    for (const m of net.matchAll(/[A-Za-z_]\w+/g)) {
      const appel = net[m.index + m[0].length] === "(";
      ajouter(m[0], m.index, MOTS_CLES.test(m[0]) || appel ? 3 : /^[A-Z]/.test(m[0]) ? 2 : 0);
    }
  }
  return mots.sort((a, b) => b.note - a.note)[0] || null;
}
