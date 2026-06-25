(function () {
  'use strict';
  window.CERT = window.CERT || {};
  window.CERT.jsonData = { participants: [] };

  const inputJSON   = document.getElementById('input-json');
  const uploadLabel = document.getElementById('upload-json-label');
  const uploadText  = document.getElementById('upload-json-text');
  const previewBox  = document.getElementById('json-preview');
  const countEl     = document.getElementById('json-count');
  const listEl      = document.getElementById('json-list');

  uploadLabel.addEventListener('dragover', e => { e.preventDefault(); uploadLabel.classList.add('drag-over'); });
  uploadLabel.addEventListener('dragleave', () => uploadLabel.classList.remove('drag-over'));
  uploadLabel.addEventListener('drop', e => { e.preventDefault(); uploadLabel.classList.remove('drag-over'); if (e.dataTransfer.files[0]) handleJSON(e.dataTransfer.files[0]); });
  inputJSON.addEventListener('change', () => { if (inputJSON.files[0]) handleJSON(inputJSON.files[0]); });

  function handleJSON(file) {
    uploadText.textContent = `Chargement de "${file.name}"…`;
    uploadLabel.classList.remove('loaded');
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const raw  = JSON.parse(e.target.result);
        const list = parse(raw);
        window.CERT.jsonData.participants = list;
        countEl.textContent = `${list.length} participant(s) chargé(s)`;
        listEl.innerHTML = list.map(n => `<li>${n.replace(/</g,'&lt;')}</li>`).join('');
        previewBox.style.display = 'block';
        uploadLabel.classList.add('loaded');
        uploadText.textContent = `✓ ${file.name} — ${list.length} participant(s)`;
        updateGenerateSummary();
      } catch (err) {
        uploadText.textContent = `Erreur : ${err.message}`;
        window.CERT.jsonData.participants = [];
        previewBox.style.display = 'none';
      }
    };
    reader.readAsText(file, 'UTF-8');
  }

  function parse(raw) {
    if (!Array.isArray(raw)) throw new Error('Le JSON doit être un tableau.');
    if (raw.length === 0)    throw new Error('Le tableau est vide.');
    return raw.map((item, i) => {
      if (typeof item === 'string') return item.trim();
      if (typeof item === 'object' && item !== null) {
        const n = item.nom || item.name || item.NAME || item.NOM;
        if (!n) throw new Error(`Entrée [${i}] sans champ "nom".`);
        return String(n).trim();
      }
      throw new Error(`Entrée [${i}] invalide.`);
    }).filter(Boolean);
  }
})();
