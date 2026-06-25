/**
 * pdf-generator.js
 * FIX FINAL : pdfDoc.registerFontkit(fontkit) requis pour embedFont TTF custom.
 * Sans ça, pdf-lib ignore silencieusement la police et utilise Helvetica.
 */
(function () {
  'use strict';

  window.CERT = window.CERT || {};
  window.CERT.pdfGenerator = {};

  const { PDFDocument, rgb, StandardFonts } = PDFLib;

  function hexToRgb(hex) {
    const c = hex.replace('#', '');
    return rgb(
      parseInt(c.substring(0,2),16)/255,
      parseInt(c.substring(2,4),16)/255,
      parseInt(c.substring(4,6),16)/255
    );
  }

  const STD_FAMILIES = new Set(['Helvetica', 'Times-Roman', 'Courier']);

  const STD_MAP = {
    'Helvetica':  { '':'Helvetica','b':'HelveticaBold','i':'HelveticaOblique','bi':'HelveticaBoldOblique' },
    'Times-Roman':{ '':'TimesRoman','b':'TimesBold','i':'TimesItalic','bi':'TimesBoldItalic' },
    'Courier':    { '':'Courier','b':'CourierBold','i':'CourierOblique','bi':'CourierBoldOblique' },
  };

  function resolveStdFont(family, bold, italic) {
    const v = (bold && italic) ? 'bi' : bold ? 'b' : italic ? 'i' : '';
    return StandardFonts[(STD_MAP[family] && STD_MAP[family][v]) || 'Helvetica'];
  }

  function getImageBytes(img) {
    return new Promise((resolve, reject) => {
      const tmp = document.createElement('canvas');
      tmp.width  = img.naturalWidth;
      tmp.height = img.naturalHeight;
      tmp.getContext('2d').drawImage(img, 0, 0);
      tmp.toBlob(blob => {
        if (!blob) { reject(new Error('Conversion image échouée.')); return; }
        const fr = new FileReader();
        fr.onload  = e => resolve(new Uint8Array(e.target.result));
        fr.onerror = () => reject(new Error('Lecture image échouée.'));
        fr.readAsArrayBuffer(blob);
      }, 'image/png');
    });
  }

  async function buildPDF(nomTexte) {
    const cs  = window.CERT.canvas;
    const cfg = window.CERT.style.getConfig();
    const p   = cs.placement;

    const pdfDoc = await PDFDocument.create();

    // ══════════════════════════════════════════════════════════
    // FIX CRITIQUE : enregistrer fontkit avant tout embedFont
    // Sans cette ligne, pdf-lib ignore les TTF custom → Helvetica
    // ══════════════════════════════════════════════════════════
    if (window.fontkit) {
      pdfDoc.registerFontkit(window.fontkit);
    } else {
      console.error('fontkit non trouvé — vérifier que js/fontkit.umd.min.js est chargé');
    }

    const imgBytes = await getImageBytes(cs.imageEl);
    const pdfImage = await pdfDoc.embedPng(imgBytes);
    const pageW    = cs.originalW;
    const pageH    = cs.originalH;
    const page     = pdfDoc.addPage([pageW, pageH]);

    page.drawImage(pdfImage, { x: 0, y: 0, width: pageW, height: pageH });

    // Mise à l'échelle taille police : canvas réduit → page réelle
    const canvasEl    = document.getElementById('cert-canvas');
    const scaleRatio  = pageW / canvasEl.offsetWidth;
    const fontSizePDF = Math.round(cfg.size * scaleRatio);

    // Embarquer la police
    let font;

    if (cfg.family === 'custom' && cfg.customFontBytes) {
      font = await pdfDoc.embedFont(cfg.customFontBytes);

    } else if (STD_FAMILIES.has(cfg.family)) {
      font = await pdfDoc.embedFont(resolveStdFont(cfg.family, cfg.bold, cfg.italic));

    } else {
      const ttfBytes = window.CERT.style.getFontBytes(cfg.family, cfg.bold, cfg.italic);
      if (ttfBytes) {
        try {
          font = await pdfDoc.embedFont(ttfBytes);
        } catch (e) {
          console.error('embedFont échoué pour', cfg.family, ':', e.message);
          font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        }
      } else {
        console.warn('Police non trouvée dans CERT_FONTS:', cfg.family);
        font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      }
    }

    // Coordonnées (pdf-lib : origine bas-gauche)
    const xPDF = p.xRatio * pageW;
    const yPDF = pageH - (p.yRatio * pageH);

    // Largeur pour alignement
    let textWidth;
    try { textWidth = font.widthOfTextAtSize(nomTexte, fontSizePDF); }
    catch (_) { textWidth = nomTexte.length * fontSizePDF * 0.5; }

    let drawX = xPDF;
    if (cfg.align === 'center') drawX = xPDF - textWidth / 2;
    if (cfg.align === 'right')  drawX = xPDF - textWidth;

    const drawY = yPDF - fontSizePDF * 0.25;

    page.drawText(nomTexte, {
      x:     drawX,
      y:     drawY,
      size:  fontSizePDF,
      font:  font,
      color: hexToRgb(cfg.colorHex),
    });

    return pdfDoc.save();
  }

  async function generate(nom) {
    if (!window.CERT.canvas.imageEl)   throw new Error('Aucun template chargé.');
    if (!window.CERT.canvas.placement) throw new Error('Position non définie.');
    return buildPDF(nom);
  }

  async function generatePreview() {
    if (!window.CERT.canvas.imageEl)   throw new Error('Aucun template chargé.');
    if (!window.CERT.canvas.placement) throw new Error('Glissez le texte pour définir sa position.');
    const cfg = window.CERT.style.getConfig();
    return buildPDF(cfg.previewText || 'Prénom Nom');
  }

  window.CERT.pdfGenerator.generate        = generate;
  window.CERT.pdfGenerator.generatePreview = generatePreview;

})();
