// Interface : console, résumé, cartes, quiz et code à compléter.

const LIMITES = { fichiers: 5, mo: 20, pages: 200 };
const COULEURS = ["#ffd23f", "#5fe0b0", "#ff9ec4", "#8fd0ff", "#fff3dc"];

const $ = (id) => document.getElementById(id);

// Crée un élément. Le texte passe toujours par des nœuds texte : pas d'injection HTML possible.
function h(balise, attributs = {}, ...enfants) {
  const el = document.createElement(balise);
  for (const [k, v] of Object.entries(attributs)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "disabled") el.disabled = v;
    else if (v != null) el.setAttribute(k, v);
  }
  el.append(...enfants.filter((e) => e != null));
  return el;
}

// Stockage local facultatif (navigation privée, etc.)
const memoire = {
  lire: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  ecrire: (k, v) => { try { localStorage.setItem(k, v); } catch { /* tant pis */ } },
};

let cours = [];      // PDF lus
let partie = null;   // révision affichée
let occupe = false;
let niveau = Number(memoire.lire("niveau")) in NIVEAUX ? Number(memoire.lire("niveau")) : 2;

// Choix de la difficulté, gardé d'une fois à l'autre
function choixNiveau(changer) {
  const choisir = (n) => {
    niveau = n;
    memoire.ecrire("niveau", n);
    changer();
    // Le sélecteur vient d'être redessiné : on garde le focus au clavier
    $($("vue-accueil").hidden ? "panneau" : "niveau-accueil").querySelector(".niveaux [aria-pressed=true]")?.focus();
  };
  return h("div", { class: "niveaux", role: "group", "aria-label": "Niveau de difficulté" },
    ...Object.entries(NIVEAUX).map(([n, { nom }]) =>
      h("button", { type: "button", "aria-pressed": Number(n) === niveau, onclick: () => choisir(Number(n)) }, nom)),
    h("p", {}, NIVEAUX[niveau].texte));
}
const afficherNiveau = () => $("niveau-accueil").replaceChildren(choixNiveau(afficherNiveau));

/* ---------- Écran de la console ---------- */

function dire(message, classe = "") {
  const p = h("p", { class: classe }, message);
  $("ecran").append(p);
  $("ecran").scrollTop = $("ecran").scrollHeight;
  return p;
}

function occuper(v) {
  occupe = v;
  $("btn-start").disabled = v;
}

/* ---------- Cartouches PDF ---------- */

function afficherEtagere() {
  $("etagere").replaceChildren(...Array.from({ length: LIMITES.fichiers }, (_, i) => {
    const c = cours[i];
    if (!c) return h("li", {}, h("div", { class: "vide", "aria-hidden": "true" }));
    const retirer = () => {
      if (occupe) return;
      cours = cours.filter((x) => x !== c);
      dire(`${c.nom} éjecté`);
      afficherEtagere();
      $("fente").focus();
    };
    return h("li", {}, h("div", { class: "cartouche", style: `--c:${COULEURS[i]}` },
      h("div", { class: "etiquette" }, h("b", { title: c.nom }, c.nom), `${c.pages} page${c.pages > 1 ? "s" : ""}`),
      h("button", { type: "button", "aria-label": `Retirer ${c.nom}`, onclick: retirer }, "×")));
  }));
  const pages = cours.reduce((n, c) => n + c.pages, 0);
  $("limites").textContent =
    `${cours.length} PDF sur ${LIMITES.fichiers}, ${pages} pages sur ${LIMITES.pages}. ${LIMITES.mo} Mo maximum par fichier.`;
}

async function ajouterPdf(fichiers) {
  if (occupe) return;
  occuper(true);
  for (const f of fichiers) {
    const nom = f.name.replace(/\.pdf$/i, "");
    if (!/\.pdf$/i.test(f.name)) { dire(`${f.name} n'est pas un PDF.`, "erreur"); continue; }
    if (cours.length >= LIMITES.fichiers) { dire(`Console pleine : ${f.name} n'est pas ajouté. Retire une cartouche.`, "erreur"); continue; }
    if (f.size > LIMITES.mo * 1024 * 1024) { dire(`${f.name} dépasse ${LIMITES.mo} Mo.`, "erreur"); continue; }
    if (cours.some((c) => c.nom === nom)) { dire(`${nom} est déjà inséré.`, "erreur"); continue; }

    const ligne = dire(`Lecture de ${nom}…`);
    const chute = h("span", { class: "chute", "aria-hidden": "true" }, h("i"));
    $("fente").append(chute);
    try {
      const [c] = await Promise.all([lirePdf(f), new Promise((r) => setTimeout(r, 700))]);
      const pages = cours.reduce((n, x) => n + x.pages, c.pages);
      if (pages > LIMITES.pages) throw new Error(`Trop de pages (${pages} sur ${LIMITES.pages}). Découpe le PDF ou retire une cartouche.`);
      if (c.lignes.reduce((n, l) => n + l.texte.length, 0) < 80) {
        throw new Error("Aucun texte trouvé, c'est sûrement un scan. Convertis-le en PDF texte (OCR) puis réessaie.");
      }
      cours.push(c);
      ligne.textContent = `${nom} chargé, ${c.pages} page${c.pages > 1 ? "s" : ""}`;
      ligne.className = "ok";
    } catch (e) {
      ligne.textContent = `${nom} : ${e.message}`;
      ligne.className = "erreur";
    }
    chute.remove();
    afficherEtagere();
  }
  occuper(false);
}

/* ---------- Génération ---------- */

function demarrer() {
  if (occupe) return;
  if (!cours.length) {
    dire("Insère d'abord un cours en PDF.", "erreur");
    $("fente").focus();
    return;
  }
  try {
    const p = genererRevision(cours);
    dire("Révision prête", "ok");
    ouvrirPartie(p);
    if ($("avec-agent").checked) demarrerAgent();
  } catch (e) {
    dire(e.message, "erreur");
  }
}

/* ---------- Navigation ---------- */

// Arrête ce qui tourne dans l'onglet quitté (touches du quiz, chrono de l'examen)
let toucheQuiz = null, chrono = null;
function arreter() {
  toucheQuiz = null;
  clearInterval(chrono);
}

function montrerPartie(titre, avecOnglets) {
  $("vue-accueil").hidden = true;
  $("vue-partie").hidden = false;
  $("onglets").hidden = !avecOnglets;
  $("titre-partie").textContent = document.title = titre;
  scrollTo(0, 0);
  $("titre-partie").focus({ preventScroll: true });
}

function ouvrirPartie(p) {
  partie = p;
  memoire.ecrire("partie", JSON.stringify(p));
  montrerPartie(p.titre, true);
  afficherOnglet("resume");
}

function retourAccueil() {
  arreter();
  document.title = "Cartouche, la borne de révision";
  $("vue-accueil").hidden = false;
  $("vue-partie").hidden = true;
  afficherNiveau();
  afficherReprises();
}

const VUES = { resume: vueResume, cartes: vueCartes, quiz: vueQuiz, code: vueCode };
function afficherOnglet(nom) {
  arreter();
  for (const n of Object.keys(VUES)) {
    $("onglet-" + n).setAttribute("aria-selected", n === nom);
    $("onglet-" + n).tabIndex = n === nom ? 0 : -1;
  }
  $("panneau").setAttribute("aria-labelledby", "onglet-" + nom);
  $("panneau").replaceChildren();
  VUES[nom]();
}

const vide = (texte) => $("panneau").replaceChildren(h("p", { class: "message" }, texte));
const bouton = (texte, onclick, classe = "bouton") => h("button", { type: "button", class: classe, onclick }, texte);

/* ---------- Résumé ---------- */

const listeDefinitions = (paires, classe) =>
  h("dl", { class: classe }, ...paires.map(([a, b]) => h("div", {}, h("dt", {}, a), h("dd", {}, b))));

const listePoints = (points) => h("ul", {}, ...points.map((p) =>
  h("li", {}, p.titre ? h("b", {}, p.titre + " : ") : null, p.texte,
    p.sous.length ? h("ul", {}, ...p.sous.map((x) => h("li", {}, x))) : null)));

// Mots à connaître d'un chapitre : notions définies, puis mots techniques
function motsCles(c) {
  const texte = [...c.points.flatMap((p) => [p.texte, ...p.sous]), ...c.retenir].join(" ");
  const mots = [...c.definitions.map((d) => d.titre), ...(texte.match(TECHNIQUE) || []), ...c.codes.flatMap((x) => x.notes.map((n) => n.mot))];
  return [...new Set(mots.filter(Boolean))].slice(0, 10).join(", ");
}

function vueResume() {
  const { chapitres } = partie;
  if (!chapitres.length) return vide("Cette partie ne contient pas de résumé.");
  const sommaire = h("nav", { class: "sommaire", "aria-label": "Chapitres" },
    ...chapitres.map((c, i) => h("a", { href: `#ch${i}` }, c.titre)));
  const apercu = chapitres.map((c) => [c.titre, motsCles(c)]).filter(([, mots]) => mots);

  const articles = chapitres.map((c, i) => h("article", { class: "chapitre", id: `ch${i}` },
    h("h2", {}, c.titre),
    c.source ? h("p", { class: "source" }, c.source) : null,
    h("div", { id: `redige${i}` }),
    ...(c.definitions.length ? [h("h3", {}, "Définitions"), listeDefinitions(c.definitions.map((d) => [d.titre, d.texte]))] : []),
    ...(c.points.length ? [h("h3", {}, "Points clés"), listePoints(c.points)] : []),
    c.retenir.length ? h("div", { class: "retenir" }, h("h3", {}, "À retenir"), h("ul", {}, ...c.retenir.map((x) => h("li", {}, x)))) : null,
    ...c.codes.flatMap((x) => [
      h("h3", {}, `Exemple ${x.langage}`),
      h("pre", { tabindex: "0", "aria-label": `Exemple ${x.langage}` }, x.code),
      x.notes.length ? listeDefinitions(x.notes.map((n) => [n.mot, n.sens]), "notes") : null,
    ])));

  $("panneau").append(
    h("section", { class: "agent", id: "agent", "aria-label": "Agent IA" }),
    h("div", { class: "outils" },
      bouton("Imprimer la fiche", () => print())),
    h("div", { class: "resume" }, sommaire, h("div", {},
      apercu.length ? h("section", { class: "apercu" }, h("h2", {}, "Les mots à connaître"), listeDefinitions(apercu)) : null,
      ...articles)));
  chapitres.forEach((_, i) => afficherRedige(i));
  afficherAgent();
}

/* ---------- Agent IA ---------- */

let mission = null;       // travail en cours : { partie, message, avance, stop }
let erreurAgent = "";
const CONSEIL = " Ton navigateur utilise la puce Intel, donc c'est lent. Si ton PC a aussi une carte NVIDIA ou AMD, regarde « Aller plus vite » dans le README.";

function afficherRedige(i) {
  const a = partie.chapitres[i].agent;
  if (!a) return;
  $("redige" + i).replaceChildren(h("div", { class: "redige" },
    h("h3", {}, "Résumé de l'agent"),
    a.points.length ? h("ul", {}, ...a.points.map((x) => h("li", {}, x.texte,
      x.preuve ? h("details", {}, h("summary", {}, "Dans le cours"), h("q", {}, x.preuve)) : null))) : null,
    a.points.length ? null : h("p", {}, "Rien d'assez fiable pour ce chapitre. Appuie-toi sur les points du cours ci-dessous.")));
}

function afficherAgent() {
  if (!$("agent")) return;
  const faits = partie.chapitres.filter((c) => c.agent).length, total = partie.chapitres.length;
  const ici = mission?.partie === partie;
  let texte, action;
  if (ici) {
    // Pendant le travail, seul le texte change : le bouton garde le focus
    if ($("agent").dataset.actif) {
      $("agent-texte").textContent = mission.message;
      $("agent-barre").value = mission.avance;
      return;
    }
    texte = mission.message;
    action = bouton("Arrêter", (e) => {
      mission.stop = true;
      mission.message = "Je m'arrête…";
      ia?.interruptGenerate();
      e.currentTarget.disabled = true;
      afficherAgent();
    }, "bouton discret");
  } else if (mission) {
    texte = `Je travaille encore sur « ${mission.partie.titre} ». Reviens quand j'ai fini.`;
  } else {
    texte = erreurAgent || (faits === total ? `J'ai résumé le cours et préparé ${questionsIa().length} questions par niveau dans l'onglet Quiz. Ouvre « Dans le cours » pour voir la phrase qui prouve chaque point.`
      : faits ? `J'ai préparé ${faits} chapitre${faits > 1 ? "s" : ""} sur ${total}.`
      : "Je résume ton cours, j'écris des questions et je vérifie tout avec ton PDF, sur ton ordinateur. La première fois, je télécharge environ 1 Go.");
    action = bouton(faits === total ? "Tout refaire" : faits ? "Continuer" : "Préparer avec l'agent IA", demarrerAgent);
  }
  $("agent").dataset.actif = ici ? "oui" : "";
  $("agent").replaceChildren(robot(), h("div", {}, h("h2", {}, "Agent de révision"),
    h("p", { id: "agent-texte", role: "status" }, texte),
    ici ? h("progress", { id: "agent-barre", max: 1, value: mission.avance, "aria-label": "Avancement" }) : null), ...(action ? [action] : []));
}

const questionsIa = () => partie.quiz.filter((q) => q.ia && q.niveau === niveau);

function robot() {
  const svg = document.querySelector("#logo svg").cloneNode(true);
  svg.setAttribute("class", "robot");
  return svg;
}

async function demarrerAgent() {
  if (mission) return;
  const p = partie;
  const m = (mission = { partie: p, message: "", avance: 0, stop: false });
  erreurAgent = "";
  const sauver = () => { if (partie === p) memoire.ecrire("partie", JSON.stringify(p)); };
  try {
    await lancerAgent(p, {
      arrete: () => m.stop,
      suivi: (message, avance) => { if (!m.stop) { m.message = message + (puceLente ? CONSEIL : ""); m.avance = avance; afficherAgent(); } },
      surChapitre: (i) => {
        sauver();
        if (partie === p && $("redige" + i)) afficherRedige(i);
      },
    });
  } catch (e) {
    console.error(e);
    // Erreur de la carte graphique : on repartira d'un modèle neuf
    if (ia) { ia = null; erreurAgent = "Le modèle s'est arrêté : la carte graphique manque de mémoire ou de puissance. Ferme d'autres onglets puis relance, je reprendrai où j'en étais."; }
    else erreurAgent = e.message;
  }
  mission = null;
  sauver();
  afficherAgent();
}

/* ---------- Cartes mémoire ---------- */

function vueCartes() {
  const toutes = uniques(partie.chapitres.flatMap((c) => [
    ...[...c.definitions, ...c.points].filter((d) => d.titre).map((d) => ({ recto: d.titre, verso: d.texte })),
    ...c.codes.flatMap((x) => x.notes.map((n) => ({ recto: n.mot, verso: n.sens }))),
  ]), (c) => c.recto);
  if (!toutes.length) return vide("Aucune définition trouvée dans ce cours pour créer des cartes.");

  const commencer = () => montrer(melanger(toutes));
  // Une carte « à revoir » retourne sous le paquet, une carte sue en sort
  const montrer = (paquet) => {
    const zone = $("panneau");
    if (!paquet.length) {
      zone.replaceChildren(h("div", { class: "paquet" }, h("p", { class: "resultat" }, "Bravo"),
        h("p", {}, `Tu connais les ${toutes.length} cartes.`),
        h("div", { class: "rangee" }, bouton("Recommencer", commencer))));
      zone.querySelector("button").focus();
      return;
    }
    const [c, ...reste] = paquet;
    const recto = h("span", { class: "face" }, h("b", {}, c.recto), "Clique pour retourner");
    const verso = h("span", { class: "face dos", "aria-hidden": "true" }, majuscule(c.verso));
    const choix = h("div", { class: "rangee", hidden: "" },
      bouton("Je savais", () => montrer(reste)),
      bouton("À revoir", () => montrer([...reste, c]), "bouton discret"));
    const carte = h("button", {
      type: "button", class: "carte",
      onclick: () => {
        const vu = carte.classList.toggle("retournee");
        recto.setAttribute("aria-hidden", vu);
        verso.setAttribute("aria-hidden", !vu);
        choix.hidden = false;
      },
    }, h("span", { class: "carte-corps" }, recto, verso));
    zone.replaceChildren(h("div", { class: "paquet" },
      h("p", { class: "score" }, `${paquet.length} carte${paquet.length > 1 ? "s" : ""} dans le paquet`), carte, choix));
    carte.focus({ preventScroll: true });
  };
  commencer();
}

/* ---------- Mes erreurs : elles reviennent après 1, 3 puis 7 jours ---------- */

const DELAIS = [1, 3, 7];
const aujourdhui = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);

function lireErreurs() {
  try {
    return JSON.parse(memoire.lire("erreurs") || "[]").filter((e) => e?.q?.question && Array.isArray(e.q.choix));
  } catch { return []; }
}

function noterReponse(q, juste, enRevision) {
  const erreurs = lireErreurs();
  const connue = erreurs.find((e) => e.q.question === q.question);
  if (juste && !(enRevision && connue)) return;
  const reste = erreurs.filter((e) => e !== connue);
  const niveau = juste ? connue.niveau + 1 : 0;
  if (niveau < DELAIS.length) reste.push({ q, niveau, jour: aujourdhui() + DELAIS[niveau] });
  memoire.ecrire("erreurs", JSON.stringify(reste.slice(-200)));
}

function ouvrirErreurs() {
  arreter();
  montrerPartie("Mes erreurs à revoir", false);
  jouer(melanger(lireErreurs().filter((e) => e.jour <= aujourdhui()).map((e) => e.q)), true);
}

/* ---------- Quiz ---------- */

const PAR_PARTIE = 20, SECONDES = 45;

function vueQuiz() {
  if (!partie.quiz.length) return vide("Le cours ne contient pas assez de définitions ou de code pour créer un quiz.");
  const nb = tirerQuestions().length;
  const redaction = questionsRedigees();
  const mode = (titre, texte, action) =>
    h("button", { type: "button", onclick: action }, h("b", {}, titre), texte);
  const prets = questionsIa().length;
  $("panneau").append(choixNiveau(() => afficherOnglet("quiz")), h("div", { class: "modes" },
    mode("Entraînement", `${nb} questions, avec la correction après chaque réponse.`, () => jouer(tirerQuestions())),
    mode("Examen", `${nb} questions en ${formaterTemps(nb * SECONDES)}, note sur 20 et correction à la fin.`, () => examen(tirerQuestions())),
    redaction.length ? mode("Réponse rédigée", `${redaction.length} questions ouvertes, corrigées par l'agent IA. Environ 1 Go à télécharger la première fois.`, () => rediger(redaction)) : ""),
  h("p", { class: "note-agent" }, prets ? `L'agent a préparé et vérifié ${prets} questions de ce niveau.`
    : "Ces questions viennent directement du cours. L'agent IA peut en écrire d'autres, depuis l'onglet Résumé."));
}

// Les questions de l'agent d'abord, complétées par celles tirées directement du cours
function tirerQuestions() {
  const possibles = partie.quiz.filter((q) => q.niveau === niveau);
  if (!possibles.length) return melanger(partie.quiz).slice(0, PAR_PARTIE);
  const ia = melanger(possibles.filter((q) => q.ia)).slice(0, 12);
  return melanger([...ia, ...melanger(possibles.filter((q) => !q.ia))].slice(0, PAR_PARTIE));
}

const formaterTemps = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function jouer(questions, enRevision = false) {
  const etats = [];
  let score = 0, serie = 0;

  const poser = (i) => {
    const q = questions[i];
    const boutons = q.choix.map((c, n) =>
      h("button", { type: "button", onclick: () => repondre(n) }, h("kbd", {}, String(n + 1)), h("span", {}, c)));
    const suite = h("div", { "aria-live": "polite" });
    const entete = h("p", { class: "score" });
    const barre = h("div", { class: "vies", "aria-hidden": "true" });
    const majEntete = () => {
      entete.replaceChildren(h("span", {}, `Question ${i + 1} sur ${questions.length}`), h("span", {}, `${score} points${serie > 1 ? `, série de ${serie}` : ""}`));
      barre.replaceChildren(...questions.map((_, n) => h("i", { class: etats[n] || (n === i ? "actuel" : "") })));
    };

    const repondre = (n) => {
      if (etats[i] || !(n in q.choix)) return;
      const juste = n === q.reponse;
      etats[i] = juste ? "bon" : "faux";
      noterReponse(q, juste, enRevision);
      serie = juste ? serie + 1 : 0;
      if (juste) score += 100 + 20 * (serie - 1);
      boutons.forEach((b, k) => {
        b.disabled = true;
        if (k === q.reponse) b.classList.add("bon");
        else if (k === n) b.classList.add("faux");
      });
      majEntete();
      const suivant = h("button", { type: "button", class: "bouton", onclick: () => (i + 1 < questions.length ? poser(i + 1) : finir()) },
        i + 1 < questions.length ? "Question suivante" : "Voir le score");
      suite.append(h("div", { class: "explication" },
        h("b", {}, juste ? "Bonne réponse" : `Raté, c'était la réponse ${q.reponse + 1}`), q.explication), suivant);
      suivant.focus();
    };

    majEntete();
    toucheQuiz = (k) => repondre(k - 1);
    $("panneau").replaceChildren(h("div", { class: "quiz" }, entete, barre,
      h("h2", { tabindex: "-1" }, q.question), h("div", { class: "choix" }, ...boutons), suite));
    if (i) $("panneau").querySelector("h2").focus();
  };

  const finir = () => {
    toucheQuiz = null;
    const justes = etats.filter((e) => e === "bon").length;
    const rates = questions.filter((_, i) => etats[i] === "faux");
    const cle = `record:${niveau}:${partie?.titre}`;
    const ancien = Number(memoire.lire(cle)) || 0;
    if (!enRevision && score > ancien) memoire.ecrire(cle, score);
    const bilan = enRevision ? "Les questions réussies reviendront plus tard, les autres demain."
      : score > ancien ? "Nouveau record !" : `Ton record : ${ancien} points.`;
    $("panneau").replaceChildren(h("div", { class: "quiz" },
      h("p", { class: "resultat" }, `${justes}/${questions.length}`),
      h("p", {}, `${score} points. ${bilan}`),
      h("div", { class: "rangee" }, ...(enRevision ? [bouton("Retour à l'accueil", retourAccueil)] : [
        rates.length ? bouton(`Rejouer mes erreurs (${rates.length})`, () => jouer(rates)) : null,
        bouton("Nouveau quiz", () => afficherOnglet("quiz"), rates.length ? "bouton discret" : "bouton")]))));
    $("panneau").querySelector("button").focus();
  };
  poser(0);
}

/* ---------- Réponses rédigées, corrigées par l'agent ---------- */

// La réponse attendue est toujours une phrase du cours, jamais une invention de l'agent
function questionsRedigees() {
  return melanger(partie.chapitres.flatMap((c) => c.definitions.map((d) => ({
    question: `Explique avec tes mots : ${d.titre}`, attendu: d.texte, definition: d, source: c.source })))).slice(0, 5);
}

// Mots importants de la référence, sauf ceux déjà écrits par l'étudiant
function motsAttendus(attendu, reponse = "") {
  const dits = racines(reponse);
  const mots = attendu.match(/[\p{L}\d_]{5,}/gu) || [];
  return uniques(mots, (m) => [...racines(m)][0] || m).filter((m) => racines(m).size && !dits.has([...racines(m)][0])).slice(0, 5);
}

const VERDICTS = {
  juste: ["Bonne réponse", 1], incomplet: ["Réponse incomplète", 0.5], faux: ["Réponse fausse", 0],
  doute: ["Je ne peux pas confirmer ta réponse. Compare avec le cours", 0],
};

function rediger(questions) {
  let points = 0;
  const poser = (i) => {
    const q = questions[i];
    const texte = h("textarea", { id: "redaction", rows: 5, spellcheck: "true" });
    const etat = h("p", { role: "status" });
    const suite = h("div", { "aria-live": "polite" });
    const corriger = bouton("Corriger", async () => {
      const reponse = texte.value.trim();
      if (!reponse) { etat.textContent = "Écris d'abord ta réponse."; texte.focus(); return; }
      corriger.disabled = texte.readOnly = true;
      let verdict = "doute", souci = "";
      try {
        await chargerIa((message) => { etat.textContent = message; });
        etat.textContent = "L'agent compare ta réponse au cours… La première fois, c'est plus long.";
        verdict = await corrigerReponse(q.definition, reponse, partie.chapitres.flatMap((c) => c.definitions));
      } catch (e) {
        console.error(e);
        souci = ia ? "L'agent s'est arrêté pendant la correction." : e.message;
        ia = null;
      }
      if (!texte.isConnected) return; // l'étudiant a changé d'onglet
      etat.textContent = souci;
      montrer(verdict, reponse);
    });

    const montrer = (verdict, reponse) => {
      const [titre] = VERDICTS[verdict];
      const gain = verdict === "incomplet" && niveau === 3 ? 0 : VERDICTS[verdict][1];
      points += gain;
      const absents = verdict === "juste" ? [] : motsAttendus(q.attendu, reponse);
      const avancer = () => (i + 1 < questions.length ? poser(i + 1) : finir());
      const suivant = i + 1 < questions.length ? "Question suivante" : "Voir le score";
      corriger.remove();
      suite.replaceChildren(
        h("div", { class: `explication ${verdict}` }, h("b", {}, titre),
          h("p", {}, `Le cours dit : « ${q.attendu} »`),
          absents.length ? h("p", {}, `Mots du cours absents de ta réponse : ${absents.join(", ")}.`) : null,
          q.source ? h("p", { class: "source" }, q.source) : null),
        h("div", { class: "rangee" }, ...(verdict === "doute"
          ? [bouton("J'avais juste", () => { points += 1; avancer(); }), bouton("À revoir", avancer, "bouton discret")]
          : [bouton(suivant, avancer),
            // L'agent peut se tromper : l'étudiant garde le dernier mot
            verdict === "juste" ? null : bouton("Pas d'accord, j'avais juste", () => { points += 1 - gain; avancer(); }, "lien")])));
      suite.querySelector("button").focus();
    };

    $("panneau").replaceChildren(h("div", { class: "quiz" },
      h("p", { class: "score" }, h("span", {}, `Question ${i + 1} sur ${questions.length}`), h("span", {}, NIVEAUX[niveau].nom)),
      h("h2", {}, h("label", { for: "redaction" }, q.question)),
      niveau === 1 ? h("p", { class: "aide" }, `Mots utiles : ${motsAttendus(q.attendu).join(", ")}`) : null,
      texte, etat, corriger, suite));
    texte.focus();
  };
  const finir = () => {
    $("panneau").replaceChildren(h("div", { class: "quiz" },
      h("p", { class: "resultat" }, `${String(points).replace(".", ",")}/${questions.length}`),
      h("p", {}, niveau === 3 ? "Au niveau difficile, une réponse incomplète ne rapporte rien." : "Une réponse incomplète compte pour un demi-point."),
      h("div", { class: "rangee" }, bouton("Retour au quiz", () => afficherOnglet("quiz")))));
    $("panneau").querySelector("button").focus();
  };
  poser(0);
}

/* ---------- Examen ---------- */

function examen(questions) {
  const reponses = [];
  const fin = Date.now() + questions.length * SECONDES * 1000;
  const temps = h("span", { role: "timer" });

  const poser = (i) => {
    const q = questions[i];
    const dernier = i + 1 === questions.length;
    const suivant = bouton(dernier ? "Rendre la copie" : "Question suivante", () => (dernier ? corriger() : poser(i + 1)));
    const boutons = q.choix.map((c, n) => h("button", { type: "button", "aria-pressed": "false", onclick: () => choisir(n) },
      h("kbd", {}, String(n + 1)), h("span", {}, c)));
    const choisir = (n) => {
      if (!(n in q.choix)) return;
      reponses[i] = n;
      boutons.forEach((b, k) => b.setAttribute("aria-pressed", k === n));
    };
    toucheQuiz = (k) => choisir(k - 1);
    $("panneau").replaceChildren(h("div", { class: "quiz" },
      h("p", { class: "score" }, h("span", {}, `Question ${i + 1} sur ${questions.length}`), temps),
      h("div", { class: "vies", "aria-hidden": "true" }, ...questions.map((_, n) => h("i", { class: n <= i ? "actuel" : "" }))),
      h("h2", { tabindex: "-1" }, q.question), h("div", { class: "choix" }, ...boutons), suivant));
    $("panneau").querySelector("h2").focus();
  };

  const corriger = () => {
    arreter();
    const justes = questions.filter((q, i) => reponses[i] === q.reponse).length;
    questions.forEach((q, i) => noterReponse(q, reponses[i] === q.reponse, false));
    const note = Math.round((justes / questions.length) * 40) / 2; // au demi-point
    $("panneau").replaceChildren(h("div", { class: "quiz" },
      h("p", { class: "resultat", tabindex: "-1" }, `${String(note).replace(".", ",")}/20`),
      h("p", {}, `Bonnes réponses : ${justes} sur ${questions.length}. ${justes < questions.length ? "Tes erreurs reviendront demain sur l’accueil." : "Sans faute !"}`),
      h("div", { class: "rangee" }, bouton("Nouveau quiz", () => afficherOnglet("quiz"))),
      h("ol", { class: "correction" }, ...questions.map((q, i) => {
        const juste = reponses[i] === q.reponse;
        return h("li", { class: juste ? "bon" : "" }, h("b", {}, q.question),
          juste ? null : h("p", {}, `Ta réponse : ${q.choix[reponses[i]] ?? "aucune"}`),
          h("p", {}, `Bonne réponse : ${q.choix[q.reponse]}`),
          h("p", {}, q.explication));
      }))));
    $("panneau").querySelector(".resultat").focus();
  };

  const avancer = () => {
    const reste = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
    temps.textContent = `Temps restant ${formaterTemps(reste)}`;
    if (!reste) corriger();
  };
  arreter();
  chrono = setInterval(avancer, 500);
  avancer();
  poser(0);
}

/* ---------- Code à compléter ---------- */

function vueCode() {
  if (!partie.exercices.length) return vide("Aucun code trouvé dans ce cours. Ajoute un PDF qui contient des exemples de code.");
  const duNiveau = partie.exercices.filter((e) => e.niveau === niveau);
  $("panneau").append(choixNiveau(() => afficherOnglet("code")), ...(duNiveau.length ? duNiveau : partie.exercices).map(exercice));
}

function exercice(ex) {
  const trous = [];
  const pre = h("pre", {});
  ex.code.split(/(⟦[^⟦⟧\n]+⟧)/).forEach((bout) => {
    if (!/^⟦.+⟧$/.test(bout)) return pre.append(bout);
    const solution = bout.slice(1, -1);
    const champ = h("input", {
      class: "trou", type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false",
      "aria-label": `Trou ${trous.length + 1}`,
      // largeur un peu arrondie pour ne pas donner la réponse
      style: `width:${Math.max(8, Math.ceil(solution.length / 4) * 4 + 3)}ch`,
      oninput: () => champ.classList.remove("bon", "faux"),
      onkeydown: (e) => {
        if (e.key !== "Enter") return;
        const suivant = trous[trous.findIndex((t) => t.champ === champ) + 1];
        suivant ? suivant.champ.focus() : verifier();
      },
    });
    trous.push({ champ, solution });
    pre.append(champ);
  });

  const retour = h("p", { class: "retour", role: "status" });
  const erreurs = h("ul", { class: "erreurs" });
  const correction = (t) => corrigerTrou(t.champ.value, t.solution, ex.langage);
  const estJuste = (t) => correction(t).juste;
  const verifier = () => {
    const messages = [];
    const justes = trous.filter((t, i) => {
      const { juste: ok, message } = correction(t);
      if (message) messages.push(h("li", {}, `Trou ${i + 1} : ${message}`));
      t.champ.classList.toggle("bon", ok);
      t.champ.classList.toggle("faux", !ok);
      return ok;
    }).length;
    retour.textContent = justes === trous.length ? "Code complet, bravo !" : `${justes} sur ${trous.length} corrects. Corrige les cases orange.`;
    erreurs.replaceChildren(...messages);
  };
  const indice = () => {
    const t = trous.find((x) => !estJuste(x));
    if (!t) return;
    // Donne une lettre de plus à chaque clic
    let n = 0;
    while (n < t.solution.length && t.champ.value[n] === t.solution[n]) n++;
    t.champ.value = t.solution.slice(0, n + 1);
    t.champ.classList.remove("bon", "faux");
    t.champ.focus();
  };
  const montrer = () => {
    trous.forEach((t) => { t.champ.value = t.solution; t.champ.classList.remove("bon", "faux"); });
    retour.textContent = "Solution affichée.";
    erreurs.replaceChildren();
  };

  return h("article", { class: "exercice" },
    h("h2", {}, ex.titre),
    h("p", { class: "consigne" }, [ex.langage, ex.consigne].filter(Boolean).join(". ")),
    ex.niveau === 1 ? h("p", { class: "aide" }, `Mots à placer : ${melanger(trous.map((t) => t.solution)).join(", ")}`) : null,
    pre,
    h("div", { class: "rangee" },
      h("button", { type: "button", class: "bouton", onclick: verifier }, "Vérifier"),
      ex.niveau < 3 ? h("button", { type: "button", class: "bouton discret", onclick: indice }, "Une lettre de plus") : null,
      h("button", { type: "button", class: "bouton discret", onclick: montrer }, "Voir la solution"),
      retour), erreurs);
}

/* ---------- Reprise ---------- */

function afficherReprises() {
  const elements = [];
  const erreurs = lireErreurs();
  const dues = erreurs.filter((e) => e.jour <= aujourdhui()).length;
  if (dues) elements.push(bouton(`Revoir mes erreurs (${dues})`, ouvrirErreurs));
  else if (erreurs.length) {
    const jours = Math.min(...erreurs.map((e) => e.jour)) - aujourdhui();
    elements.push(h("p", {}, `${erreurs.length} erreur${erreurs.length > 1 ? "s" : ""} à revoir ${jours === 1 ? "demain" : `dans ${jours} jours`}.`));
  }
  try {
    const p = verifierPartie(JSON.parse(memoire.lire("partie")));
    elements.push(bouton(`Reprendre « ${p.titre} »`, () => ouvrirPartie(p), "lien"));
  } catch { /* aucune sauvegarde lisible */ }
  $("reprises").replaceChildren(...elements);
  $("reprendre").hidden = !elements.length;
}

/* ---------- Branchements ---------- */

$("fente").addEventListener("click", () => $("fichier-pdf").click());
$("fichier-pdf").addEventListener("change", (e) => { ajouterPdf([...e.target.files]); e.target.value = ""; });

// On peut lâcher les PDF n'importe où sur la page, ou les coller avec Ctrl+V
addEventListener("dragover", (e) => { e.preventDefault(); document.body.classList.add("survol"); });
addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("survol"); });
addEventListener("drop", (e) => {
  e.preventDefault();
  document.body.classList.remove("survol");
  recevoir([...e.dataTransfer.files]);
});
addEventListener("paste", (e) => { if (e.clipboardData.files.length) recevoir([...e.clipboardData.files]); });

function recevoir(fichiers) {
  if (!fichiers.length) return;
  if ($("vue-accueil").hidden) retourAccueil();
  ajouterPdf(fichiers);
}

$("btn-start").addEventListener("click", demarrer);
$("logo").addEventListener("click", retourAccueil);

const noms = Object.keys(VUES);
noms.forEach((n, i) => {
  $("onglet-" + n).addEventListener("click", () => afficherOnglet(n));
  $("onglet-" + n).addEventListener("keydown", (e) => {
    const pas = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!pas) return;
    const cible = noms[(i + pas + noms.length) % noms.length];
    afficherOnglet(cible);
    $("onglet-" + cible).focus();
  });
});
addEventListener("keydown", (e) => { if (toucheQuiz && /^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) toucheQuiz(Number(e.key)); });

dire("Console prête. Insère un ou plusieurs cours en PDF.");
$("avec-agent").checked = memoire.lire("avec-agent") === "oui";
$("avec-agent").addEventListener("change", (e) => memoire.ecrire("avec-agent", e.target.checked ? "oui" : "non"));
afficherEtagere();
afficherNiveau();
afficherReprises();
