// Lecture d'un PDF : transforme chaque page en lignes de texte.
if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

// Renvoie { nom, pages, lignes: [{ texte, taille, mono, page, x, y, droite }] }
async function lirePdf(fichier) {
  if (!window.pdfjsLib) throw new Error("Le lecteur PDF n'est pas chargé. Vérifie ta connexion et recharge la page.");

  let doc;
  try {
    // isEvalSupported: false évite d'exécuter du code caché dans une police du PDF
    doc = await pdfjsLib.getDocument({ data: await fichier.arrayBuffer(), isEvalSupported: false }).promise;
  } catch (e) {
    throw new Error(e.name === "PasswordException"
      ? "Ce PDF est protégé par un mot de passe."
      : "Ce fichier n'est pas un PDF lisible.");
  }

  const lignes = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const contenu = await (await doc.getPage(n)).getTextContent();
    let ligne = null;
    for (const item of contenu.items) {
      if (!item.str) continue;
      const taille = Math.round(Math.hypot(item.transform[2], item.transform[3])) || 10;
      const [x, y] = [item.transform[4], item.transform[5]];

      // Même hauteur et plus à droite : c'est la suite de la ligne
      if (ligne && Math.abs(ligne.y - y) < taille * 0.4 && x >= ligne.droite - taille) {
        if (x - ligne.droite > taille * 0.2 && !/\s$/.test(ligne.texte)) ligne.texte += " ";
        ligne.texte += item.str;
        ligne.droite = x + item.width;
        ligne.taille = Math.max(ligne.taille, taille);
      } else {
        if (!item.str.trim()) continue;
        ligne = {
          texte: item.str, taille, page: n, x, y, droite: x + item.width,
          mono: /mono/i.test(contenu.styles[item.fontName]?.fontFamily || ""),
        };
        lignes.push(ligne);
      }
    }
  }
  const pages = doc.numPages;
  doc.destroy();
  return { nom: fichier.name.replace(/\.pdf$/i, ""), pages, lignes: nettoyer(lignes, pages) };
}

// Enlève les numéros de page et les en-têtes répétés sur presque toutes les pages
function nettoyer(lignes, pages) {
  const cle = (l) => l.texte.replace(/\d+/g, "#").trim() + "@" + Math.round(l.y / 5);
  const vues = {};
  for (const l of lignes) (vues[cle(l)] ??= new Set()).add(l.page);
  return lignes.filter((l) => {
    if (/^(page\s*)?\d+(\s*(\/|sur|of)\s*\d+)?$/i.test(l.texte.trim())) return false;
    return pages < 4 || vues[cle(l)].size < pages * 0.5;
  });
}
