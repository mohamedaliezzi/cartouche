// Générateur : crée la révision dans le navigateur, sans IA.
// Idée : repérer titres, phrases importantes et blocs de code grâce à la mise en page du PDF.

const PUCE = /^\s*(?:[•▪■●○◦‣➢➤✓✔▶\uf0b7\uf0a7\uf0d8*–—-]|o(?=\s))\s*/;
const VERBES = "est|sont|permet(?:tent)?|désigne(?:nt)?|représente(?:nt)?|sert à|servent à|consiste à|correspond(?:ent)? à|contient|définit|décrit|gère|fournit|indique|is|are|allows?|represents?|provides?|defines?|contains?";
const DEFINITION = new RegExp(`^(?:(?:une?|les?|la|the|an?)\\s+|l['’]\\s*)?(.{2,45}?)\\s+(${VERBES})\\s+(.{15,})$`, "i");
const DEUX_POINTS = /^([^:.,;]{2,45}?)\s*:\s+(.{20,})$/;
const PRONOM = /^(il|elle|ils|elles|on|ce|c|cela|ceci|cette|ces|ça|qui|que|nous|vous|it|this|that|there|they|we|you|exemple|example|remarque|note|attention|important|figure|si|if|quand)(?![\p{L}])/iu;
const IMPORTANT = /important|attention|obligatoire|toujours|jamais|doit|doivent|remarque|différence|contrairement|essentiel|principal|avantage|inconvénient|must|always|never|note that|difference/i;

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
      notions.push(...r.notions);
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

// Mélange la bonne réponse avec 3 autres choix, tous différents
function question(texte, bonne, autres, explication) {
  const faux = melanger([...new Set(autres)].filter((x) => x !== bonne)).slice(0, 3);
  if (faux.length < 3) return null;
  const choix = melanger([bonne, ...faux]);
  return { question: texte, choix, reponse: choix.indexOf(bonne), explication };
}

function creerQuiz(notions, phrases, blocs) {
  const defs = uniques(notions, (d) => d.terme);
  const sens = (d) => couper(masquer(d.sens, d.terme));

  // 1. Du terme vers sa définition, ou l'inverse
  const surNotions = defs.map((d, i) => {
    const autres = defs.filter((x) => x !== d);
    const q = i % 2
      ? question(`Quelle notion correspond à cette description ?\n« ${sens(d)} »`, d.terme, autres.map((x) => x.terme), d.phrase)
      : question(`« ${d.terme} » : quelle description est juste ?`, sens(d), autres.map(sens), d.phrase);
    if (q) return q;
    // Trop peu de notions pour 4 choix : vrai ou faux
    const vrai = !autres.length || Math.random() < 0.5;
    return {
      question: `Vrai ou faux ?\n${d.terme} : ${couper(vrai ? d.sens : autres[0].sens)}`,
      choix: ["Vrai", "Faux"], reponse: vrai ? 0 : 1, explication: d.phrase,
    };
  });

  // 2. Phrase du cours dont un mot technique est caché
  const mots = [...new Set(phrases.flatMap((p) => p.match(TECHNIQUE) || []))];
  const surPhrases = phrases.map((p) => {
    const mot = p.match(TECHNIQUE)?.[0];
    return mot && question(`Complète la phrase :\n« ${couper(p.split(mot).join("_____"))} »`, mot, mots.filter((m) => !p.includes(m)), p);
  });

  // 3. Rôle d'un mot de code
  const surCode = uniques(blocs.flatMap((b) => b.notes.map((n) => ({ ...n, langage: b.langage }))), (n) => n.mot).map((n) =>
    question(`Dans un code ${n.langage}, à quoi sert « ${n.mot} » ?`, majuscule(n.sens),
      Object.values(GLOSSAIRE[n.langage]).map(majuscule), `${n.mot} : ${n.sens}.`));

  // Au plus 60 questions gardées, 20 tirées au hasard à chaque partie
  return melanger([...surNotions, ...surPhrases, ...surCode].filter(Boolean)).slice(0, 60);
}

const masquer = (t, terme) => t.split(terme).join("…");

/* ---------- Code à compléter ---------- */

const MOTS_CLES = /^(abstract|class|extends|implements|interface|public|private|protected|static|final|void|new|return|super|this|override|try|catch|throws?|switch|case|for|while|if|else|import|package|function|const|let|var|val|fun|def|lambda|SELECT|FROM|WHERE|INSERT|INTO|VALUES|CREATE|TABLE|JOIN|UPDATE|SET|DELETE|PRIMARY|KEY)$/;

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
  return blocs
    .filter((b) => b.code.split("\n").length >= 3)
    .map((b) => {
      const { langage } = b;
      const lignes = b.code.split("\n");
      const candidats = lignes.map((l, i) => ({ i, mot: motATrouer(l, langage) })).filter((c) => c.mot);
      const nb = Math.min(6, Math.max(2, Math.round(lignes.length / 2.5)), candidats.length);
      // Trous répartis du début à la fin du code
      const choisis = Array.from({ length: nb }, (_, k) => candidats[Math.floor((k * candidats.length) / nb)]);
      for (const { i, mot } of choisis) {
        lignes[i] = lignes[i].slice(0, mot.debut) + "⟦" + mot.texte + "⟧" + lignes[i].slice(mot.debut + mot.texte.length);
      }
      return { titre: b.titre, langage, consigne: "Retrouve les mots manquants de ce code vu dans le cours.", code: lignes.join("\n"), nb };
    })
    .filter((e) => e.nb >= 2)
    .slice(0, 15)
    .map(({ nb, ...e }) => e);
}

// Choisit le mot le plus utile à deviner sur une ligne
function motATrouer(ligne, langage) {
  if (/^\s*(\/\/|\/\*|\*|#(?!include)|<!--|<\?)/.test(ligne)) return null;
  const mots = [];
  const ajouter = (texte, debut, note) => mots.push({ texte, debut, note: note + Math.random() * 2 });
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
      ajouter(m[0], m.index, MOTS_CLES.test(m[0]) ? 3 : appel ? 3 : /^[A-Z]/.test(m[0]) ? 2 : 0);
    }
  }
  return mots.sort((a, b) => b.note - a.note)[0] || null;
}
