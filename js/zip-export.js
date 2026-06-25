(function () {
  'use strict';
  window.CERT = window.CERT || {};
  window.CERT.zipExport = {};

  function toSafeFilename(nom) {
    return nom
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_')
      .replace(/_+/g, '_').replace(/^_|_$/g, '') || 'participant';
  }

  async function run(onProgress) {
    const participants = window.CERT.jsonData.participants;
    const total = participants.length;
    if (total === 0) throw new Error('Aucun participant chargé.');
    const zip = new JSZip();
    for (let i = 0; i < total; i++) {
      const nom = participants[i];
      if (typeof onProgress === 'function') onProgress(i + 1, total, nom);
      await new Promise(r => setTimeout(r, 0));
      const bytes = await window.CERT.pdfGenerator.generate(nom);
      zip.file(toSafeFilename(nom) + '.pdf', bytes, { binary: true });
    }
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    saveAs(blob, 'certificats.zip');
  }

  window.CERT.zipExport.run = run;
  window.CERT.zipExport.toSafeFilename = toSafeFilename;
})();
