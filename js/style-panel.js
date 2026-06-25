/**
 * style-panel.js
 * Gère le panneau de style et met à jour le texte draggable en temps réel.
 * Les polices sont embarquées localement dans fonts-data.js (base64 TTF).
 * Aucun fetch réseau — fonctionne hors ligne et en file://.
 */
(function () {
  'use strict';

  window.CERT = window.CERT || {};
  window.CERT.style = {};

  const selFamily     = document.getElementById('font-family');
  const inputFont     = document.getElementById('input-font');
  const inputSize     = document.getElementById('font-size');
  const inputColor    = document.getElementById('font-color');
  const cbBold        = document.getElementById('font-bold');
  const cbItalic      = document.getElementById('font-italic');
  const selAlign      = document.getElementById('text-align');
  const previewInput  = document.getElementById('preview-text');
  const dragTextInner = document.getElementById('drag-text-inner');
  const colorHexDisp  = document.getElementById('color-hex-display');
  const optCustom     = document.getElementById('opt-custom-font');

  let customFontBytes = null;
  let customFontName  = null;

  // Polices standard pdf-lib (pas besoin de TTF)
  const STD_FAMILIES = new Set(['Helvetica', 'Times-Roman', 'Courier']);

  // ── Convertir base64 → Uint8Array ─────────────────────────────────────────
  function b64ToBytes(b64) {
    const bin = atob(b64);
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return buf;
  }

  // ── Résoudre la clé dans CERT_FONTS ───────────────────────────────────────
  function resolveFontKey(family, bold, italic) {
    const candidates = [];
    if (bold && italic) candidates.push(family + '-bolditalic');
    if (bold)           candidates.push(family + '-bold');
    if (italic)         candidates.push(family + '-italic');
    candidates.push(family + '-normal');

    for (const k of candidates) {
      if (window.CERT_FONTS && window.CERT_FONTS[k]) return k;
    }
    return null;
  }

  // ── Obtenir les bytes TTF depuis CERT_FONTS ────────────────────────────────
  function getFontBytes(family, bold, italic) {
    const key = resolveFontKey(family, bold, italic);
    if (!key) return null;
    return b64ToBytes(window.CERT_FONTS[key]);
  }

  // Exposer pour pdf-generator.js
  window.CERT.style.getFontBytes = getFontBytes;

  // ── Injecter @font-face data: dans le DOM pour le preview CSS ─────────────
  function injectFontFace(family) {
    const styleId = 'cert-ff-' + family;
    if (document.getElementById(styleId)) return; // déjà injecté

    const variants = [
      { key: family + '-normal',     weight: '400', style: 'normal'  },
      { key: family + '-bold',       weight: '700', style: 'normal'  },
      { key: family + '-italic',     weight: '400', style: 'italic'  },
      { key: family + '-bolditalic', weight: '700', style: 'italic'  },
    ];

    let css = '';
    for (const v of variants) {
      if (!window.CERT_FONTS || !window.CERT_FONTS[v.key]) continue;
      css += `@font-face{`
           + `font-family:'${family}';`
           + `font-weight:${v.weight};`
           + `font-style:${v.style};`
           + `src:url('data:font/ttf;base64,${window.CERT_FONTS[v.key]}') format('truetype');`
           + `}\n`;
    }

    if (!css) return; // police absente de CERT_FONTS

    const el = document.createElement('style');
    el.id = styleId;
    el.textContent = css;
    document.head.appendChild(el);
  }

  // ── Police personnalisée (TTF uploadé par l'utilisateur) ──────────────────
  inputFont.addEventListener('change', () => {
    const file = inputFont.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      customFontBytes = new Uint8Array(e.target.result);
      customFontName  = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
      const cssURL = URL.createObjectURL(new Blob([customFontBytes]));
      let styleEl  = document.getElementById('custom-font-face');
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'custom-font-face';
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = `@font-face{font-family:'${customFontName}';src:url('${cssURL}');}`;
      optCustom.style.display = '';
      optCustom.textContent   = file.name + ' ✓';
      optCustom.value         = 'custom';
      selFamily.value         = 'custom';
      applyStyle();
      updateGenerateSummary();
    };
    reader.readAsArrayBuffer(file);
  });

  // ── Couleurs rapides ──────────────────────────────────────────────────────
  document.querySelectorAll('.qc').forEach(btn => {
    btn.addEventListener('click', () => {
      inputColor.value = btn.dataset.color;
      colorHexDisp.textContent = btn.dataset.color;
      document.querySelectorAll('.qc').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      applyStyle();
      updateGenerateSummary();
    });
  });

  // ── Listeners style ───────────────────────────────────────────────────────
  [selFamily, inputSize, cbBold, cbItalic, selAlign].forEach(el => {
    el.addEventListener('change', () => { applyStyle(); updateGenerateSummary(); });
    el.addEventListener('input',  () => { applyStyle(); updateGenerateSummary(); });
  });
  inputColor.addEventListener('input', () => {
    colorHexDisp.textContent = inputColor.value;
    document.querySelectorAll('.qc').forEach(b => b.classList.remove('active'));
    applyStyle();
  });
  previewInput.addEventListener('input', () => {
    dragTextInner.textContent = previewInput.value || 'Prénom Nom';
  });

  // ── Appliquer le style sur le texte draggable (live preview) ──────────────
  function applyStyle() {
    const cfg = getConfig();
    let cssFontFamily;

    if (cfg.family === 'custom' && customFontName) {
      cssFontFamily = `'${customFontName}', sans-serif`;
    } else if (STD_FAMILIES.has(cfg.family)) {
      // Polices système natives — utiliser le nom CSS standard
      const CSS_NAMES = {
        'Helvetica':  'Arial, Helvetica, sans-serif',
        'Times-Roman':'Times New Roman, Times, serif',
        'Courier':    'Courier New, Courier, monospace',
      };
      cssFontFamily = CSS_NAMES[cfg.family];
    } else {
      // Google Font embarquée → injecter @font-face data: puis utiliser le nom family
      injectFontFace(cfg.family);
      cssFontFamily = `'${cfg.family}', sans-serif`;
    }

    dragTextInner.style.fontFamily = cssFontFamily;
    dragTextInner.style.fontSize   = cfg.size + 'pt';
    dragTextInner.style.color      = cfg.colorHex;
    dragTextInner.style.fontWeight = cfg.bold   ? '700' : '400';
    dragTextInner.style.fontStyle  = cfg.italic ? 'italic' : 'normal';
    dragTextInner.style.textAlign  = cfg.align;
    colorHexDisp.textContent = cfg.colorHex;
  }

  function getConfig() {
    return {
      family:          selFamily.value,
      size:            parseInt(inputSize.value, 10) || 36,
      colorHex:        inputColor.value,
      bold:            cbBold.checked,
      italic:          cbItalic.checked,
      align:           selAlign.value,
      previewText:     previewInput.value || 'Prénom Nom',
      customFontBytes: customFontBytes,
      customFontName:  customFontName,
    };
  }

  window.CERT.style.getConfig  = getConfig;
  window.CERT.style.applyStyle = applyStyle;

  applyStyle();
})();
