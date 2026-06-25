/**
 * app.js — Orchestration principale.
 * Gère le bouton "Générer ZIP", "Tester un certificat" et "Aperçu PDF".
 */
(function () {
  'use strict';

  const btnGenerate     = document.getElementById('btn-generate');
  const btnPreviewPDF   = document.getElementById('btn-preview-pdf');
  const btnTestOne      = document.getElementById('btn-test-one');
  const progressWrapper = document.getElementById('progress-bar-wrapper');
  const progressFill    = document.getElementById('progress-fill');
  const progressLabel   = document.getElementById('progress-label');
  const errorBox        = document.getElementById('generate-error');
  const summary         = document.getElementById('generate-summary');

  // ── Vérification librairies ───────────────────────────────────────────────
  window.addEventListener('load', () => {
    const missing = [];
    if (typeof PDFLib === 'undefined') missing.push('pdf-lib');
    if (typeof JSZip  === 'undefined') missing.push('JSZip');
    if (typeof saveAs === 'undefined') missing.push('FileSaver');
    if (missing.length) {
      showError(`Librairies manquantes : ${missing.join(', ')}. Vérifiez votre connexion internet.`);
      btnGenerate.disabled   = true;
      btnPreviewPDF.disabled = true;
      if (btnTestOne) btnTestOne.disabled = true;
    }
  });

  // ── Bouton : Aperçu PDF ───────────────────────────────────────────────────
  btnPreviewPDF.addEventListener('click', async () => {
    const cs = window.CERT.canvas;
    if (!cs.imageEl) { showError("Importez d'abord un template de certificat."); return; }
    hideError();
    btnPreviewPDF.disabled = true;
    btnPreviewPDF.textContent = '⏳ Génération…';
    try {
      const pdfBytes = await window.CERT.pdfGenerator.generatePreview();
      const blob     = new Blob([pdfBytes], { type: 'application/pdf' });
      saveAs(blob, 'apercu-certificat.pdf');
    } catch (err) {
      showError('Erreur aperçu PDF : ' + err.message);
      console.error(err);
    } finally {
      btnPreviewPDF.disabled    = false;
      btnPreviewPDF.textContent = '👁 Télécharger aperçu PDF';
    }
  });

  // ── Bouton : Tester un certificat (premier participant) ───────────────────
  if (btnTestOne) {
    btnTestOne.addEventListener('click', async () => {
      hideError();
      const cs    = window.CERT.canvas;
      const parts = window.CERT.jsonData.participants;
      if (!cs.imageEl)        return showError("Importez d'abord un template de certificat.");
      if (!cs.placement)      return showError("Glissez le texte pour définir sa position.");
      if (parts.length === 0) return showError('Importez un fichier JSON avec les participants.');

      btnTestOne.disabled    = true;
      btnTestOne.textContent = '⏳ Test en cours…';
      try {
        const nom      = parts[0];
        const pdfBytes = await window.CERT.pdfGenerator.generate(nom);
        const blob     = new Blob([pdfBytes], { type: 'application/pdf' });
        const safe     = window.CERT.zipExport.toSafeFilename(nom);
        saveAs(blob, safe + '_TEST.pdf');
      } catch (err) {
        showError('Erreur test : ' + err.message);
        console.error(err);
      } finally {
        btnTestOne.disabled    = false;
        btnTestOne.textContent = '🧪 Tester avec le 1er participant';
      }
    });
  }

  // ── Bouton : Générer ZIP ──────────────────────────────────────────────────
  btnGenerate.addEventListener('click', async () => {
    hideError();
    const cs    = window.CERT.canvas;
    const parts = window.CERT.jsonData.participants;

    if (!cs.imageEl)        return showError("Importez d'abord un template de certificat.");
    if (!cs.placement)      return showError("Glissez le texte pour définir sa position.");
    if (parts.length === 0) return showError('Importez un fichier JSON avec les participants.');

    btnGenerate.disabled          = true;
    progressWrapper.style.display = 'block';
    progressFill.style.width      = '0%';

    try {
      await window.CERT.zipExport.run((cur, tot, nom) => {
        const pct = Math.round(cur / tot * 100);
        progressFill.style.width  = pct + '%';
        progressLabel.textContent = `[${cur}/${tot}] Génération de "${nom}"…`;
      });
      progressFill.style.width  = '100%';
      progressLabel.textContent = `✅ ${parts.length} certificat(s) généré(s) — téléchargement en cours…`;
    } catch (err) {
      showError('Erreur : ' + err.message);
      console.error(err);
    } finally {
      btnGenerate.disabled = false;
    }
  });

  // ── Résumé dynamique ─────────────────────────────────────────────────────
  window.updateGenerateSummary = function () {
    const cs    = window.CERT?.canvas;
    const cfg   = window.CERT?.style?.getConfig?.();
    const parts = window.CERT?.jsonData?.participants || [];

    const hasTemplate     = !!cs?.imageEl;
    const hasPlacement    = !!cs?.placement;
    const hasParticipants = parts.length > 0;

    const check = ok => ok ? '✅' : '⬜';
    let html = '';

    html += `<div>${check(hasTemplate)} Template : ${
      hasTemplate
        ? `<span>${Math.round(cs.originalW)} × ${Math.round(cs.originalH)} px</span>`
        : '<em>non chargé</em>'
    }</div>`;

    html += `<div>${check(hasPlacement)} Position : ${
      hasPlacement
        ? `<span>x=${Math.round(cs.placement.xRatio*100)}%,  y=${Math.round(cs.placement.yRatio*100)}%</span>`
        : '<em>glissez le texte sur le certificat</em>'
    }</div>`;

    if (cfg) {
      const fl = cfg.family === 'custom' && cfg.customFontName ? cfg.customFontName : cfg.family;
      html += `<div>✅ Style : <span>${fl}, ${cfg.size}pt, ${cfg.colorHex}</span>`;
      if (cfg.bold)   html += ' <strong>Gras</strong>';
      if (cfg.italic) html += ' <em>Italique</em>';
      html += '</div>';
    }

    html += `<div>${check(hasParticipants)} Participants : ${
      hasParticipants
        ? `<span>${parts.length} personne(s)</span>`
        : '<em>aucun JSON importé</em>'
    }</div>`;

    summary.innerHTML = html;
    btnGenerate.disabled = !(hasTemplate && hasPlacement && hasParticipants);
    if (btnTestOne) btnTestOne.disabled = !(hasTemplate && hasPlacement && hasParticipants);
    if (btnPreviewPDF) btnPreviewPDF.disabled = !hasTemplate;
  };

  // ── Utilitaires ───────────────────────────────────────────────────────────
  function showError(msg) {
    errorBox.textContent   = msg;
    errorBox.style.display = 'block';
  }
  function hideError() {
    errorBox.style.display        = 'none';
    errorBox.textContent          = '';
    progressWrapper.style.display = 'none';
    progressFill.style.width      = '0%';
  }

})();
