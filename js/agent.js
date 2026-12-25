// Agent IA : lit chaque chapitre, rédige un résumé, puis vérifie son propre travail.
// Le modèle tourne dans le navigateur (WebGPU) : pas de clé, et le cours reste sur l'ordinateur.

const AGENT = {
  module: "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm",
  modele: "Qwen3-1.7B-q4f16_1-MLC",
  secours: "Qwen3-1.7B-q4f32_1-MLC", // cartes graphiques sans calcul en 16 bits
  morceau: 4500,                     // caractères lus à la fois
};

const CONSIGNE = `Tu es un professeur qui aide un étudiant à réviser. Résume l'extrait de cours donné.
Règles :
- écris dans la langue de l'extrait, avec des phrases simples et complètes ;
- explique avec tes mots, sans recopier l'extrait ;
- n'ajoute aucune information absente de l'extrait.
Réponds exactement dans ce format, sans titre :
Deux ou trois phrases qui expliquent l'idée générale.
- un point important
- un autre point important (3 à 6 points en tout)`;

let ia = null; // modèle chargé, gardé pour les chapitres suivants

async function chargerIa(surProgres) {
  if (ia) return;
  const carte = await navigator.gpu?.requestAdapter();
  if (!carte) throw new Error("Ce navigateur ne peut pas faire tourner l'agent. Essaie Chrome ou Edge à jour, sur ordinateur.");
  let webllm;
  try {
    webllm = await import(AGENT.module);
  } catch {
    throw new Error("Impossible de charger l'agent. Vérifie ta connexion.");
  }
  try {
    ia = await webllm.CreateMLCEngine(carte.features.has("shader-f16") ? AGENT.modele : AGENT.secours, {
      initProgressCallback: (p) => surProgres(p.progress, Number(p.text.match(/(\d+)MB fetched/)?.[1] ?? NaN)),
    });
  } catch (e) {
    console.error(e);
    throw new Error("Le modèle n'a pas pu être chargé. Vérifie ta connexion et l'espace libre (environ 1 Go), puis relance.");
  }
}

async function demander(consigne, texte) {
  const r = await ia.chat.completions.create({
    messages: [{ role: "system", content: consigne }, { role: "user", content: texte }],
    temperature: 0.3,
    max_tokens: 600,
    extra_body: { enable_thinking: false },
  });
  return (r.choices[0].message.content || "").replace(/<think>[\s\S]*?(<\/think>|$)/g, "").replace(/\*\*|`/g, "").trim();
}

// Tout le contenu d'un chapitre, sous forme de texte
function texteDuChapitre(c) {
  return [
    c.titre,
    ...c.definitions.map((d) => `${d.titre} : ${d.texte}`),
    ...c.points.flatMap((p) => [p.titre ? `${p.titre} : ${p.texte}` : p.texte, ...p.sous.map((x) => `- ${x}`)]),
    ...c.retenir,
    ...c.codes.map((x) => `Exemple ${x.langage} :\n${x.code}`),
  ].join("\n");
}

// Coupe un long texte entre deux lignes, sans rien perdre
function enMorceaux(texte) {
  const morceaux = [""];
  for (const ligne of texte.split("\n")) {
    if (morceaux.at(-1).length + ligne.length > AGENT.morceau && morceaux.at(-1)) morceaux.push("");
    morceaux[morceaux.length - 1] += ligne + "\n";
  }
  return morceaux;
}

// Vérification : mots techniques et nombres écrits par l'agent mais absents du cours
function inventions(phrase, source) {
  const s = source.toLowerCase();
  return [...(phrase.match(TECHNIQUE) || []), ...(phrase.match(/\d+/g) || [])].filter((m) => !s.includes(m.toLowerCase()));
}

function lireReponse(reponse) {
  const lignes = reponse.split("\n").map((l) => l.trim()).filter(Boolean);
  const puce = /^([-*•]|\d+[.)])\s+/;
  return {
    intro: lignes.filter((l) => !puce.test(l) && !/:$/.test(l)).join(" ").replace(/^résumé\s*:\s*/i, ""),
    points: lignes.filter((l) => puce.test(l)).map((l) => l.replace(puce, "")),
  };
}

// Rédige, vérifie, et recommence une fois si l'agent a inventé quelque chose
async function resumerMorceau(texte, arrete) {
  let consigne = CONSIGNE, meilleur = { intro: "", points: [] };
  for (let essai = 0; essai < 2 && !arrete(); essai++) {
    const brouillon = lireReponse(await demander(consigne, texte));
    const intrus = [brouillon.intro, ...brouillon.points].flatMap((p) => inventions(p, texte));
    const propre = {
      intro: enPhrases(brouillon.intro).filter((p) => !inventions(p, texte).length).join(" "),
      points: brouillon.points.filter((p) => !inventions(p, texte).length),
    };
    if (propre.intro.length + propre.points.join("").length > meilleur.intro.length + meilleur.points.join("").length) meilleur = propre;
    if (!intrus.length && propre.intro && propre.points.length) break;
    if (intrus.length) consigne = `${CONSIGNE}\nN'utilise pas ces mots, absents de l'extrait : ${[...new Set(intrus)].join(", ")}.`;
  }
  return meilleur;
}

// Boucle de l'agent. « suivi » reçoit l'avancement ; « arrete » dit s'il faut s'interrompre.
async function lancerAgent(p, { suivi, surChapitre, arrete }) {
  suivi("Je charge le modèle…", 0);
  await chargerIa((x, mo) => suivi(Number.isNaN(mo) ? `Je charge le modèle… ${Math.round(x * 100)} %`
    : `Je télécharge le modèle : ${mo} Mo sur environ 1000. Garde l'onglet ouvert, le compteur avance par paliers.`, x));

  // On reprend là où l'agent s'était arrêté, ou on refait tout s'il avait fini.
  // L'ancien résumé reste en place tant que le nouveau n'est pas prêt.
  const refaire = p.chapitres.every((c) => c.agent);
  const total = p.chapitres.length;
  for (const [i, c] of p.chapitres.entries()) {
    if (c.agent && !refaire) continue;
    if (arrete()) return;
    suivi(`Je lis et je résume « ${c.titre} » (${i + 1} sur ${total})`, i / total);
    const parties = [];
    for (const m of enMorceaux(texteDuChapitre(c))) parties.push(await resumerMorceau(m, arrete));
    if (arrete()) return; // chapitre interrompu : il sera refait en entier
    c.agent = { intro: parties.map((x) => x.intro).filter(Boolean).join(" "), points: parties.flatMap((x) => x.points) };
    surChapitre(i);
  }

  const intros = p.chapitres.map((c) => c.agent.intro).filter(Boolean).join("\n");
  if (total > 1 && intros) {
    suivi("Je rédige la vue d'ensemble…", 1);
    const syntheses = [];
    for (const m of enMorceaux(intros)) {
      const r = await demander("Tu es un professeur. Écris un seul paragraphe de 3 à 5 phrases qui relie les idées de ce cours. Garde sa langue. N'ajoute aucune information absente du texte.", m);
      syntheses.push(enPhrases(r.replace(/\s+/g, " ")).filter((x) => !inventions(x, m).length).join(" "));
    }
    if (arrete()) return;
    p.synthese = syntheses.join(" ").trim();
  }
}
