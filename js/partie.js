// Format d'une révision : contrôle de la sauvegarde gardée dans le navigateur.

// Ne garde que les données attendues, avec le bon type
function verifierPartie(d) {
  const t = (v) => (typeof v === "string" ? v.trim() : "");
  const tab = (v) => (Array.isArray(v) ? v : []);
  const objets = (v) => tab(v).filter((x) => x && typeof x === "object");
  const textes = (v) => tab(v).map(t).filter(Boolean);
  const points = (v) => objets(v).map((p) => ({ titre: t(p.titre), texte: t(p.texte), sous: textes(p.sous) })).filter((p) => p.texte);

  const niveau = (v) => (v in NIVEAUX ? Number(v) : 2);

  const partie = {
    titre: t(d?.titre) || "Révision",
    chapitres: objets(d?.chapitres).map((c) => ({
      titre: t(c.titre) || "Chapitre",
      source: t(c.source),
      definitions: points(c.definitions),
      points: points(c.points),
      retenir: textes(c.retenir),
      // Chaque point de l'agent est gardé avec la phrase du cours qui le prouve
      agent: c.agent && typeof c.agent === "object" ? {
        points: tab(c.agent.points).map((p) => ({ texte: t(p?.texte ?? p), preuve: t(p?.preuve) })).filter((p) => p.texte),
      } : null,
      codes: objets(c.codes).filter((x) => t(x.code)).map((x) => ({
        langage: t(x.langage) || "Code",
        code: x.code.trimEnd(),
        notes: objets(x.notes).map((n) => ({ mot: t(n.mot), sens: t(n.sens) })).filter((n) => n.mot && n.sens),
      })),
    })).filter((c) => c.definitions.length || c.points.length || c.retenir.length || c.codes.length),
    quiz: objets(d?.quiz).map((q) => ({
      niveau: niveau(q.niveau), ia: q.ia === true, chapitre: t(q.chapitre),
      question: t(q.question), choix: textes(q.choix), reponse: q.reponse, explication: t(q.explication),
    })).filter((q) => q.question && q.choix.length >= 2 && Number.isInteger(q.reponse) && q.reponse in q.choix),
    exercices: objets(d?.exercices).map((e) => ({
      niveau: niveau(e.niveau), titre: t(e.titre) || "Exercice", langage: t(e.langage), consigne: t(e.consigne),
      code: typeof e.code === "string" ? e.code : "",
    })).filter((e) => /⟦[^⟦⟧\n]+⟧/.test(e.code)),
  };
  if (!partie.chapitres.length && !partie.quiz.length && !partie.exercices.length) {
    throw new Error("Aucune révision trouvée.");
  }
  return partie;
}
