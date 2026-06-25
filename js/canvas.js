/**
 * canvas.js
 * Affiche le template image sur le canvas et gère le texte draggable.
 */
(function () {
  'use strict';

  window.CERT = window.CERT || {};
  window.CERT.canvas = {
    imageEl:   null,
    originalW: 0,
    originalH: 0,
    placement: { xRatio: 0.5, yRatio: 0.45 },
  };

  const inputTemplate = document.getElementById('input-template');
  const uploadLabel   = document.getElementById('upload-template-label');
  const uploadText    = document.getElementById('upload-template-text');
  const canvasEl      = document.getElementById('cert-canvas');
  const wrapper       = document.getElementById('canvas-wrapper');
  const dragText      = document.getElementById('drag-text');
  const canvasHint    = document.getElementById('canvas-hint');
  const coordsDisplay = document.getElementById('coords-display');
  const ctx           = canvasEl.getContext('2d');

  // ── Upload drag & drop ────────────────────────────────────────────────────
  uploadLabel.addEventListener('dragover', e => { e.preventDefault(); uploadLabel.classList.add('drag-over'); });
  uploadLabel.addEventListener('dragleave', () => uploadLabel.classList.remove('drag-over'));
  uploadLabel.addEventListener('drop', e => {
    e.preventDefault(); uploadLabel.classList.remove('drag-over');
    if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
  });
  inputTemplate.addEventListener('change', () => {
    if (inputTemplate.files[0]) handleFile(inputTemplate.files[0]);
  });

  function handleFile(file) {
    if (!file.type.match(/image\/(png|jpeg)/)) {
      alert('Veuillez importer une image PNG ou JPG.'); return;
    }
    uploadText.textContent = `Chargement de "${file.name}"…`;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      window.CERT.canvas.imageEl   = img;
      window.CERT.canvas.originalW = img.naturalWidth;
      window.CERT.canvas.originalH = img.naturalHeight;
      renderCanvas();
      URL.revokeObjectURL(url);
      uploadLabel.classList.add('loaded');
      uploadText.textContent = `✓ ${file.name}`;
      showEditor();
      updateGenerateSummary();
    };
    img.onerror = () => { uploadText.textContent = 'Erreur : impossible de charger l\'image.'; };
    img.src = url;
  }

  // ── Rendu canvas ──────────────────────────────────────────────────────────
  function renderCanvas() {
    const img  = window.CERT.canvas.imageEl;
    if (!img) return;
    const MAX_W = (wrapper.clientWidth || 760);
    const MAX_H = 560;
    const ratio = Math.min(MAX_W / img.naturalWidth, MAX_H / img.naturalHeight, 1);
    canvasEl.width  = Math.round(img.naturalWidth  * ratio);
    canvasEl.height = Math.round(img.naturalHeight * ratio);
    ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
    ctx.drawImage(img, 0, 0, canvasEl.width, canvasEl.height);
  }

  // ── Afficher l'éditeur ────────────────────────────────────────────────────
  function showEditor() {
    document.getElementById('section-canvas').style.display   = 'block';
    document.getElementById('section-json').style.display     = 'block';
    document.getElementById('section-generate').style.display = 'block';
    // Petit délai pour que le canvas soit rendu avant de positionner le texte
    setTimeout(() => {
      placeDragText(window.CERT.canvas.placement.xRatio, window.CERT.canvas.placement.yRatio);
      updateCoords();
      updateGenerateSummary();
    }, 50);
  }

  // ── Positionner le div draggable ──────────────────────────────────────────
  function placeDragText(xRatio, yRatio) {
    const cRect = canvasEl.getBoundingClientRect();
    const wRect = wrapper.getBoundingClientRect();
    const x = (cRect.left - wRect.left) + xRatio * canvasEl.offsetWidth;
    const y = (cRect.top  - wRect.top)  + yRatio * canvasEl.offsetHeight;
    dragText.style.left    = x + 'px';
    dragText.style.top     = y + 'px';
    dragText.style.display = 'block';
  }

  // ── Drag ─────────────────────────────────────────────────────────────────
  let isDragging = false, dragOffX = 0, dragOffY = 0;

  dragText.addEventListener('mousedown', startDrag);
  dragText.addEventListener('touchstart', e => startDrag(e.touches[0]), { passive: true });

  function startDrag(e) {
    isDragging = true;
    dragText.classList.add('dragging');
    const r  = dragText.getBoundingClientRect();
    dragOffX = (e.clientX || e.pageX) - r.left - r.width  / 2;
    dragOffY = (e.clientY || e.pageY) - r.top  - r.height / 2;
  }

  document.addEventListener('mousemove', onDrag);
  document.addEventListener('touchmove', e => onDrag(e.touches[0]), { passive: false });

  function onDrag(e) {
    if (!isDragging) return;
    if (e.preventDefault) e.preventDefault();
    const wRect = wrapper.getBoundingClientRect();
    const cRect = canvasEl.getBoundingClientRect();
    const mx    = (e.clientX || e.pageX) - wRect.left - dragOffX;
    const my    = (e.clientY || e.pageY) - wRect.top  - dragOffY;
    const cLeft = cRect.left - wRect.left;
    const cTop  = cRect.top  - wRect.top;
    const cx    = Math.max(cLeft, Math.min(cLeft + canvasEl.offsetWidth,  mx));
    const cy    = Math.max(cTop,  Math.min(cTop  + canvasEl.offsetHeight, my));
    dragText.style.left = cx + 'px';
    dragText.style.top  = cy + 'px';
    window.CERT.canvas.placement.xRatio = (cx - cLeft) / canvasEl.offsetWidth;
    window.CERT.canvas.placement.yRatio = (cy - cTop)  / canvasEl.offsetHeight;
    updateCoords();
    updateGenerateSummary();
  }

  document.addEventListener('mouseup',  endDrag);
  document.addEventListener('touchend', endDrag);

  function endDrag() {
    if (!isDragging) return;
    isDragging = false;
    dragText.classList.remove('dragging');
    canvasHint.classList.add('hidden');
  }

  function updateCoords() {
    const p    = window.CERT.canvas.placement;
    const docX = Math.round(p.xRatio * window.CERT.canvas.originalW);
    const docY = Math.round(p.yRatio * window.CERT.canvas.originalH);
    coordsDisplay.textContent =
      `📍 x=${Math.round(p.xRatio*100)}%  y=${Math.round(p.yRatio*100)}%` +
      `  →  (${docX} × ${docY}) px`;
  }

  document.getElementById('btn-reset-pos').addEventListener('click', () => {
    window.CERT.canvas.placement = { xRatio: 0.5, yRatio: 0.45 };
    placeDragText(0.5, 0.45);
    updateCoords();
  });

  window.addEventListener('resize', () => {
    if (window.CERT.canvas.imageEl) {
      renderCanvas();
      setTimeout(() => placeDragText(
        window.CERT.canvas.placement.xRatio,
        window.CERT.canvas.placement.yRatio
      ), 30);
    }
  });

  window.CERT.canvas.renderCanvas  = renderCanvas;
  window.CERT.canvas.placeDragText = placeDragText;

})();
