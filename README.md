# 🎓 Générateur de Certificats — MVP

Application 100% locale (HTML/CSS/JS), sans serveur, sans coût.

## Utilisation

1. Ouvrir `index.html` dans un navigateur (Chrome recommandé)
2. Importer un template PNG ou JPG
3. Glisser le texte d'aperçu à l'emplacement voulu
4. Configurer la police, la taille, la couleur, le style
5. Importer le fichier JSON des participants
6. Cliquer **🧪 Tester** pour valider un certificat avant la génération complète
7. Cliquer **⚡ Générer le ZIP** → téléchargement de `certificats.zip`

## Format JSON participants

```json
[
  { "nom": "Ahmed Benali" },
  { "nom": "Sara El Idrissi" },
  { "nom": "Youssef Amrani" }
]
```

Champs acceptés : `nom`, `name`, `NAME`, `NOM`, ou chaîne directe.

## Corrections apportées (v2)

### Bug principal corrigé : police, taille, gras/italique non appliqués dans le PDF

**Cause 1 — Taille mal mise à l'échelle**  
Le canvas est réduit pour tenir dans l'écran (ex: image 1200px affichée en 760px).  
La taille saisie en `pt` était utilisée telle quelle dans le PDF pleine résolution, ce qui donnait un texte trop petit.  
→ Fix : `fontSizePDF = cfg.size × (largeurRéelle / largeurCanvas)`

**Cause 2 — Google Fonts non embarquées dans le PDF**  
pdf-lib ne peut pas utiliser les Google Fonts chargées par CSS dans le navigateur.  
Il fallait embarquer le fichier `.woff2`/`.ttf` directement dans le document PDF.  
Avant : toutes les Google Fonts retombaient sur `Helvetica` → police, gras, italique ignorés.  
→ Fix : `style-panel.js` charge les bytes TTF via `fetch()` depuis `fonts.gstatic.com`  
et les stocke en cache. `pdf-generator.js` appelle `pdfDoc.embedFont(ttfBytes)`.

**Cause 3 — Seule la couleur passait**  
`hexToRgb()` fonctionnait correctement, d'où la couleur visible. Mais la police embarquée était toujours Helvetica → taille apparente et style différents.

### Ajout : bouton "Tester avec le 1er participant"
Génère un seul PDF (le premier du JSON) pour validation rapide avant de lancer la génération complète.

## Technologies (0 coût)

| Rôle | Outil |
|---|---|
| Génération PDF | pdf-lib 1.17 (CDN) |
| Embedder les polices TTF | pdf-lib embedFont + fetch gstatic |
| Packaging ZIP | JSZip 3.10 (CDN) |
| Téléchargement | FileSaver.js (CDN) |
| Polices gratuites | Google Fonts (fetch TTF direct) |
| Hébergement (optionnel) | GitHub Pages / Netlify Drop |
