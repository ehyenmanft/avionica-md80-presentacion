import fs from 'node:fs';
import path from 'node:path';
import PptxGenJS from 'pptxgenjs';

const C = {
  navy: '040A5B',
  midnight: '001E50',
  blue: '0072CE',
  blueDark: '005A9E',
  sky: 'CFDEFF',
  white: 'FFFFFF',
  surface1: 'F3F4F5',
  surface2: 'E4E7E9',
  border: 'D7DADD',
  ink: '0B1633',
  muted: '4A5568',
  warnBg: 'FFFBEB',
  warnBorder: 'D97706',
  warnText: '92400E',
  biteBg: 'EFF6FF',
  biteBorder: '0072CE',
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function getBulletText(b) {
  if (typeof b === 'string') return stripHtml(b);
  if (b && typeof b === 'object') {
    const head = stripHtml(b.label || b.title);
    const tail = stripHtml(b.detail || b.text || b.description);
    if (head && tail) return `${head}: ${tail}`;
    return tail || head || '';
  }
  return '';
}

function getCallout(slide) {
  if (!slide) return null;
  const raw =
    slide.callout ||
    (slide.caution ? { type: 'warning', title: 'Precaución AMM / BITE', text: slide.caution } : null) ||
    (slide.safetyNote ? { type: 'warning', title: 'Seguridad / ESD', text: slide.safetyNote } : null) ||
    (slide.footerNote ? { type: 'info', title: 'Evaluación y Seguimiento', text: slide.footerNote } : null);
  if (!raw) return null;
  if (typeof raw === 'string') return { type: 'info', title: 'Nota Técnica', text: stripHtml(raw) };
  const text = stripHtml(raw.text || raw.body || raw.detail || '');
  const title = stripHtml(raw.title || 'Nota Técnica');
  if (!text && !title) return null;
  return { type: raw.type || 'info', title, text };
}

function getCard(c, i = 0) {
  if (!c || typeof c !== 'object') {
    return { tag: `ITEM ${i + 1}`, title: stripHtml(String(c || '')), body: '', items: [] };
  }
  const rawList = Array.isArray(c.items)
    ? c.items
    : Array.isArray(c.bullets)
    ? c.bullets
    : [];
  return {
    tag: stripHtml(c.tag || c.badge || c.standard || c.category || c.code || ''),
    title: stripHtml(c.title || c.name || c.label || ''),
    body: stripHtml(c.body || c.description || c.detail || c.text || c.subtitle || ''),
    items: rawList.map(getBulletText).filter(Boolean),
  };
}

function getStep(s, i = 0) {
  if (!s || typeof s !== 'object') {
    return { step: String(i + 1).padStart(2, '0'), title: stripHtml(String(s || '')), detail: '' };
  }
  const title = stripHtml(s.title || s.action || '');
  let detail = stripHtml(s.detail || s.body || s.description || s.text || '');
  if (!detail) {
    if (s.title && s.action && s.expected) {
      detail = stripHtml(`${s.action} — Esperado: ${s.expected}`);
    } else if (s.title && s.action) {
      detail = stripHtml(s.action);
    } else {
      detail = stripHtml(s.expected || '');
    }
  }
  return {
    step: String(s.step ?? s.number ?? i + 1).padStart(2, '0'),
    title,
    detail,
  };
}

function getWiringExtraBullets(slide) {
  const out = [];
  if (Array.isArray(slide.buses)) {
    slide.buses.forEach((b) => out.push(`BUS: ${getBulletText(b)}`));
  }
  if (Array.isArray(slide.logicPoints)) {
    slide.logicPoints.forEach((l) => out.push(`SSM: ${getBulletText(l)}`));
  }
  if (Array.isArray(slide.signals)) {
    slide.signals.forEach((sg) =>
      out.push(`${sg.type || 'SIGNAL'} · ${sg.name || ''}: ${sg.path || ''}`)
    );
  }
  if (Array.isArray(slide.circuits)) {
    slide.circuits.forEach((c) =>
      out.push(`[${c.pinsOrBuses || 'CIRCUIT'}] ${c.name || ''}: ${c.behavior || ''}`)
    );
  }
  if (Array.isArray(slide.troubleshootingTips)) {
    slide.troubleshootingTips.forEach((t) => out.push(`WDM Tip: ${getBulletText(t)}`));
  }
  return out;
}

function getTwoColumnData(slide, bullets) {
  const leftObj = slide.left || slide.leftColumn || slide.columns?.[0] || null;
  const rightObj = slide.right || slide.rightColumn || slide.columns?.[1] || null;
  const hasExplicitCols = Boolean(leftObj || rightObj);
  const cards = Array.isArray(slide.cards) ? slide.cards : [];
  const mid = Math.ceil(bullets.length / 2);
  return {
    leftHeading: stripHtml(leftObj?.heading || leftObj?.title || ''),
    rightHeading: stripHtml(rightObj?.heading || rightObj?.title || ''),
    leftBullets: leftObj?.bullets ? leftObj.bullets : cards.length > 0 ? bullets : bullets.slice(0, mid),
    rightBullets: rightObj?.bullets ? rightObj.bullets : cards.length > 0 ? [] : bullets.slice(mid),
    extraBottomBullets: hasExplicitCols && bullets.length > 0 ? bullets : [],
  };
}

function resolvePublicFile(publicDir, src) {
  if (!src || typeof src !== 'string') return null;
  const clean = src.replace(/^\/+/, '');
  const full = path.resolve(publicDir, clean);
  if (!full.startsWith(path.resolve(publicDir))) return null;
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return null;
  return full;
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.gif') return 'image/gif';
  if (ext === '.svg') return 'image/svg+xml';
  return 'application/octet-stream';
}

function addContainedImage(slideObj, publicDir, imgObj, box) {
  const full = resolvePublicFile(publicDir, imgObj?.src);
  if (!full) return false;
  const ext = path.extname(full).toLowerCase();
  if (ext === '.svg') return false;
  try {
    slideObj.addImage({
      path: full,
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
      sizing: {
        type: imgObj?.fit === 'cover' ? 'cover' : 'contain',
        w: box.w,
        h: box.h,
      },
    });
    return true;
  } catch {
    return false;
  }
}

function flattenSlides(modules) {
  const flat = [];
  for (const mod of modules || []) {
    for (const slide of mod.slides || []) {
      flat.push({
        moduleId: mod.moduleId,
        moduleCode: mod.moduleCode || mod.moduleId?.toUpperCase() || 'MD-80',
        moduleTitle: mod.moduleTitle || '',
        moduleHours: mod.hours || 0,
        slide,
      });
    }
  }
  return flat;
}

function addFooter(pptxSlide, moduleCode, index, total, isDark) {
  pptxSlide.addShape('rect', {
    x: 0,
    y: 7.12,
    w: 13.333,
    h: 0.38,
    fill: { color: isDark ? C.midnight : C.navy },
    line: { color: isDark ? C.midnight : C.navy, width: 0 },
  });
  pptxSlide.addShape('rect', {
    x: 0,
    y: 7.09,
    w: 13.333,
    h: 0.03,
    fill: { color: C.blue },
    line: { color: C.blue, width: 0 },
  });
  pptxSlide.addText(
    `AEROPOSTAL · CURSO AVIÓNICA MD-80 · 40 HORAS   |   ${moduleCode}`,
    {
      x: 0.45,
      y: 7.15,
      w: 9.5,
      h: 0.3,
      fontFace: 'Calibri',
      fontSize: 9.5,
      bold: true,
      color: C.sky,
      margin: 0,
    }
  );
  pptxSlide.addText(`${index} / ${total}`, {
    x: 11.2,
    y: 7.15,
    w: 1.7,
    h: 0.3,
    align: 'right',
    fontFace: 'Consolas',
    fontSize: 10,
    bold: true,
    color: C.white,
    margin: 0,
  });
}

function addLightHeader(pptxSlide, slide) {
  pptxSlide.addShape('rect', {
    x: 0,
    y: 0,
    w: 13.333,
    h: 0.08,
    fill: { color: C.blue },
    line: { color: C.blue, width: 0 },
  });
  const badge = slide.badge || slide.kicker || slide.ataRef || '';
  if (badge) {
    pptxSlide.addShape('roundRect', {
      x: 0.5,
      y: 0.24,
      w: Math.min(6.0, Math.max(2.6, badge.length * 0.11 + 0.6)),
      h: 0.32,
      rectRadius: 0.15,
      fill: { color: C.sky },
      line: { color: C.blue, width: 0.75 },
    });
    pptxSlide.addText(badge.toUpperCase(), {
      x: 0.62,
      y: 0.26,
      w: 5.8,
      h: 0.28,
      fontFace: 'Consolas',
      fontSize: 10,
      bold: true,
      color: C.navy,
      margin: 0,
    });
  }
  pptxSlide.addText(stripHtml(slide.title || ''), {
    x: 0.5,
    y: 0.62,
    w: 12.33,
    h: 0.55,
    fontFace: 'Calibri',
    fontSize: 24,
    bold: true,
    color: C.navy,
    margin: 0,
    shrinkText: true,
  });
  if (slide.subtitle) {
    pptxSlide.addText(stripHtml(slide.subtitle), {
      x: 0.5,
      y: 1.16,
      w: 12.33,
      h: 0.36,
      fontFace: 'Calibri',
      fontSize: 12.5,
      color: C.muted,
      margin: 0,
      shrinkText: true,
    });
  }
  pptxSlide.addShape('line', {
    x: 0.5,
    y: 1.56,
    w: 12.33,
    h: 0,
    line: { color: C.surface2, width: 1.2 },
  });
}

function addCalloutBox(pptxSlide, callout, box) {
  if (!callout) return;
  const isWarn = ['warning', 'caution', 'danger', 'ewis'].includes(
    String(callout.type || '').toLowerCase()
  );
  const bg = isWarn ? C.warnBg : C.biteBg;
  const border = isWarn ? C.warnBorder : C.blue;
  const titleColor = isWarn ? C.warnText : C.navy;

  pptxSlide.addShape('rect', {
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    fill: { color: bg },
    line: { color: border, width: 1 },
  });
  pptxSlide.addShape('rect', {
    x: box.x,
    y: box.y,
    w: 0.08,
    h: box.h,
    fill: { color: border },
    line: { color: border, width: 0 },
  });
  pptxSlide.addText(callout.title || 'Nota Técnica', {
    x: box.x + 0.18,
    y: box.y + 0.08,
    w: box.w - 0.28,
    h: 0.26,
    fontFace: 'Calibri',
    fontSize: 11.5,
    bold: true,
    color: titleColor,
    margin: 0,
  });
  pptxSlide.addText(callout.text || '', {
    x: box.x + 0.18,
    y: box.y + 0.34,
    w: box.w - 0.28,
    h: Math.max(0.4, box.h - 0.42),
    fontFace: 'Calibri',
    fontSize: 11,
    color: C.ink,
    valign: 'top',
    margin: 0,
    shrinkText: true,
  });
}

function addBulletList(pptxSlide, bullets, box, dark = false) {
  if (!Array.isArray(bullets) || bullets.length === 0) return;
  const isVeryShort = bullets.length <= 2;
  const isMedium = bullets.length === 3;
  const runs = [];
  for (const b of bullets) {
    const txt = getBulletText(b);
    if (!txt) continue;
    runs.push({
      text: txt,
      options: {
        bullet: { code: '25AA', color: dark ? C.sky : C.blue },
        paraSpaceAfter: isVeryShort || isMedium ? 10 : 6,
      },
    });
  }
  if (runs.length === 0) return;
  const autoFontSize = isVeryShort
    ? 17.5
    : isMedium
    ? 15.5
    : bullets.length <= 5
    ? 13.5
    : 12;
  pptxSlide.addText(runs, {
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    fontFace: 'Calibri',
    fontSize: autoFontSize,
    color: dark ? C.white : C.ink,
    valign: isVeryShort || isMedium ? 'middle' : 'top',
    margin: 0,
    shrinkText: true,
  });
}

function addImageFrame(pptxSlide, publicDir, imgObj, box, dark = false) {
  if (!imgObj?.src) return;
  pptxSlide.addShape('roundRect', {
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    rectRadius: 0.1,
    fill: { color: C.white },
    line: { color: dark ? C.sky : C.border, width: 1 },
  });
  const capH = imgObj.caption ? 0.42 : 0;
  addContainedImage(pptxSlide, publicDir, imgObj, {
    x: box.x + 0.1,
    y: box.y + 0.08,
    w: box.w - 0.2,
    h: Math.max(0.8, box.h - capH - 0.16),
  });
  if (imgObj.caption) {
    pptxSlide.addText(imgObj.caption, {
      x: box.x + 0.1,
      y: box.y + box.h - capH,
      w: box.w - 0.2,
      h: capH - 0.04,
      align: 'center',
      fontFace: 'Consolas',
      fontSize: 9,
      color: C.muted,
      margin: 0,
      shrinkText: true,
    });
  }
}

function addDualImages(pptxSlide, publicDir, image, secondaryImage, box, dark = false) {
  const has1 = Boolean(image?.src);
  const has2 = Boolean(secondaryImage?.src);
  if (!has1 && !has2) return;
  if (has1 && has2) {
    const gap = 0.14;
    const h1 = (box.h - gap) / 2;
    addImageFrame(pptxSlide, publicDir, image, { x: box.x, y: box.y, w: box.w, h: h1 }, dark);
    addImageFrame(
      pptxSlide,
      publicDir,
      secondaryImage,
      { x: box.x, y: box.y + h1 + gap, w: box.w, h: h1 },
      dark
    );
  } else {
    addImageFrame(pptxSlide, publicDir, has1 ? image : secondaryImage, box, dark);
  }
}

function cleanHex(val, fallback) {
  if (!val || typeof val !== 'string') return fallback;
  const m = val.trim().match(/^#([0-9a-fA-F]{6})$/);
  return m ? m[1].toUpperCase() : fallback;
}

function renderFreeElementsToPptx(pptxSlide, elements, publicDir) {
  if (!Array.isArray(elements) || elements.length === 0) return;
  const sorted = [...elements].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
  const px2in = (v) => Number((v / 144).toFixed(3));

  for (const el of sorted) {
    const x = px2in(el.x || 0);
    const y = px2in(el.y || 0);
    const w = Math.max(0.25, px2in(el.w || 220));
    const h = Math.max(0.2, px2in(el.h || 80));
    const rot = Number(el.rotation) || 0;
    const fillHex = cleanHex(el.fill, null);
    const strokeHex = cleanHex(el.stroke, C.blue);
    const txtHex = cleanHex(el.textColor, C.navy);
    const strokePt = Math.max(0.5, (Number(el.strokeWidth) || 2) * 0.75);

    if (el.type === 'image' && el.src) {
      addContainedImage(pptxSlide, publicDir, el, { x, y, w, h });
    } else if (el.type === 'line') {
      pptxSlide.addShape('line', {
        x,
        y: y + h / 2,
        w,
        h: 0,
        rotate: rot,
        line: { color: strokeHex, width: Math.max(1.5, strokePt) },
      });
    } else if (el.type === 'arrow') {
      pptxSlide.addShape('rightArrow', {
        x,
        y,
        w,
        h,
        rotate: rot,
        fill: { color: fillHex || strokeHex },
        line: { color: strokeHex, width: 0 },
      });
    } else {
      const shapeType = el.type === 'circle' ? 'ellipse' : 'roundRect';
      const hasBg = el.type !== 'text' || Boolean(fillHex);
      if (hasBg) {
        pptxSlide.addShape(shapeType, {
          x,
          y,
          w,
          h,
          rotate: rot,
          rectRadius: el.type === 'badge' ? 0.5 : 0.08,
          fill: fillHex ? { color: fillHex } : { color: C.sky },
          line:
            Number(el.strokeWidth) > 0
              ? { color: strokeHex, width: strokePt }
              : { color: fillHex || C.sky, width: 0 },
        });
      }
      if (el.text) {
        const faceRaw = String(el.fontFamily || '').split(',')[0].replace(/['"]/g, '').trim();
        const fontFace =
          faceRaw && !faceRaw.includes('system-ui') && !faceRaw.startsWith('var(')
            ? faceRaw
            : 'Calibri';
        const plainElText = stripHtml(String(el.text));
        const txtOut =
          el.textTransform === 'uppercase' ? plainElText.toUpperCase() : plainElText;
        pptxSlide.addText(txtOut, {
          x: x + 0.06,
          y: y + 0.04,
          w: Math.max(0.2, w - 0.12),
          h: Math.max(0.18, h - 0.08),
          rotate: rot,
          align: el.textAlign || 'center',
          valign: 'middle',
          fontFace,
          fontSize: Math.max(9, Math.round((Number(el.fontSize) || 26) * 0.52)),
          bold: (el.fontWeight || 700) >= 600,
          italic: el.fontStyle === 'italic',
          underline: el.textDecoration === 'underline',
          color: txtHex,
          margin: 0,
          shrinkText: true,
        });
      }
    }
  }
}

export async function generatePptxBuffer(modules, publicDir) {
  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_WIDE';
  pres.author = 'Leibis Omar Pinto Ortíz · Aeropostal';
  pres.company = 'Aeropostal';
  pres.title = 'Aviónica MD-80 · Curso Técnico (40 Horas)';
  pres.subject = 'ATA 31, ATA 23, ATA 34, ATA 22 — AMM / SSM / WDM';

  const flat = flattenSlides(modules);
  const total = flat.length;

  flat.forEach((item, idx) => {
    const { moduleCode, moduleHours, slide } = item;
    const layout = slide.layout || 'split-image';
    const styleCfg = slide.style || {};
    const isDark =
      styleCfg.theme === 'dark'
        ? true
        : styleCfg.theme === 'light'
        ? false
        : layout === 'cover' || layout === 'section-cover';
    const bgHex =
      cleanHex(styleCfg.backgroundColor, null) ||
      (styleCfg.backgroundPreset === 'sky'
        ? C.sky
        : styleCfg.backgroundPreset === 'soft'
        ? C.surface1
        : styleCfg.backgroundPreset === 'midnight'
        ? C.midnight
        : isDark
        ? C.navy
        : C.white);
    const accentHex = cleanHex(styleCfg.accentColor, C.blue);
    const titleHex = cleanHex(styleCfg.titleColor, isDark ? C.white : C.navy);
    const textHex = cleanHex(styleCfg.textColor, isDark ? C.white : C.ink);
    const subHex = cleanHex(styleCfg.textColor, isDark ? C.sky : C.muted);
    const showTopBar = styleCfg.showTopBar !== false;
    const showFooter = styleCfg.showFooter !== false;
    const headerAlign = ['left', 'center', 'right'].includes(styleCfg.headerAlign)
      ? styleCfg.headerAlign
      : 'left';

    const s = pres.addSlide();
    s.background = { color: bgHex };

    const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
    const cards = Array.isArray(slide.cards) ? slide.cards : [];
    const steps = Array.isArray(slide.steps) ? slide.steps : [];
    const callout = getCallout(slide);
    const notes = slide.speakerNotes || slide.notes || '';
    if (notes) s.addNotes(notes);

    if (layout === 'cover') {
      const meta = slide.meta || {};
      if (showTopBar) {
        s.addShape('rect', {
          x: 0,
          y: 0,
          w: 13.333,
          h: 0.1,
          fill: { color: accentHex },
          line: { color: accentHex, width: 0 },
        });
      }
      s.addShape('roundRect', {
        x: 0.6,
        y: 0.45,
        w: 4.5,
        h: 0.4,
        rectRadius: 0.2,
        fill: { color: accentHex },
        line: { color: isDark ? C.sky : accentHex, width: 1 },
      });
      s.addText(slide.badge || 'CURSO TÉCNICO · 40 HORAS', {
        x: 0.72,
        y: 0.49,
        w: 4.26,
        h: 0.32,
        fontFace: 'Consolas',
        fontSize: 11,
        bold: true,
        color: C.white,
        margin: 0,
      });
      s.addText(stripHtml(slide.title || 'Aviónica MD-80 Series'), {
        x: 0.6,
        y: 1.05,
        w: 7.1,
        h: 1.25,
        fontFace: 'Calibri',
        fontSize: 38,
        bold: true,
        color: titleHex,
        align: headerAlign,
        margin: 0,
        shrinkText: true,
      });
      s.addText(stripHtml(slide.subtitle || ''), {
        x: 0.6,
        y: 2.35,
        w: 7.1,
        h: 0.95,
        fontFace: 'Calibri',
        fontSize: 15,
        color: subHex,
        align: headerAlign,
        margin: 0,
        shrinkText: true,
      });
      s.addShape('rect', {
        x: 0.6,
        y: 3.42,
        w: 7.1,
        h: 0.88,
        fill: { color: isDark ? C.midnight : C.surface1 },
        line: { color: accentHex, width: 1 },
      });
      s.addText(
        `${meta.aircraft || 'Serie MD-80 (ATA 31 · 23 · 34 · 22)'}\n${[
          meta.duration,
          meta.reference,
          meta.instructor,
        ]
          .filter(Boolean)
          .join('  |  ')}`,
        {
          x: 0.78,
          y: 3.5,
          w: 6.75,
          h: 0.72,
          fontFace: 'Consolas',
          fontSize: 10.5,
          color: isDark ? C.sky : C.navy,
          margin: 0,
          shrinkText: true,
        }
      );

      const pills = [
        ['ATA 31', 'Instrumentos'],
        ['ATA 23', 'Comunicaciones'],
        ['ATA 34', 'Navegación'],
        ['ATA 22', 'Piloto Automático'],
      ];
      pills.forEach(([code, label], pIdx) => {
        const px = 0.6 + pIdx * 1.8;
        s.addShape('roundRect', {
          x: px,
          y: 4.55,
          w: 1.7,
          h: 0.95,
          rectRadius: 0.08,
          fill: { color: isDark ? C.midnight : C.surface1 },
          line: { color: accentHex, width: 1 },
        });
        s.addText(`${code}\n${label}`, {
          x: px + 0.08,
          y: 4.65,
          w: 1.54,
          h: 0.75,
          fontFace: 'Calibri',
          fontSize: 11.5,
          bold: true,
          color: isDark ? C.white : C.navy,
          margin: 0,
        });
      });

      if (slide.image?.src || slide.secondaryImage?.src) {
        addDualImages(
          s,
          publicDir,
          slide.image,
          slide.secondaryImage,
          { x: 8.0, y: 0.55, w: 4.75, h: 4.15 },
          isDark
        );
      }
      if (bullets.length > 0) {
        addBulletList(s, bullets, { x: 8.0, y: 4.85, w: 4.75, h: 2.0 }, isDark);
      }
    } else if (layout === 'section-cover') {
      if (showTopBar) {
        s.addShape('rect', {
          x: 0,
          y: 0,
          w: 13.333,
          h: 0.1,
          fill: { color: accentHex },
          line: { color: accentHex, width: 0 },
        });
      }
      s.addText(moduleCode, {
        x: 0.6,
        y: 0.55,
        w: 6.5,
        h: 0.9,
        fontFace: 'Calibri',
        fontSize: 44,
        bold: true,
        color: isDark ? accentHex : C.navy,
        margin: 0,
      });
      s.addShape('roundRect', {
        x: 0.6,
        y: 1.52,
        w: 3.1,
        h: 0.42,
        rectRadius: 0.15,
        fill: { color: isDark ? C.blueDark : C.sky },
        line: { color: isDark ? C.sky : accentHex, width: 1 },
      });
      s.addText(`${slide.hours ?? moduleHours} HORAS ASIGNADAS`, {
        x: 0.72,
        y: 1.58,
        w: 2.86,
        h: 0.3,
        fontFace: 'Consolas',
        fontSize: 11,
        bold: true,
        color: isDark ? C.white : C.navy,
        margin: 0,
      });
      s.addText(stripHtml(slide.title || ''), {
        x: 0.6,
        y: 2.15,
        w: slide.image?.src ? 6.8 : 12.1,
        h: 1.25,
        fontFace: 'Calibri',
        fontSize: 32,
        bold: true,
        color: titleHex,
        align: headerAlign,
        margin: 0,
        shrinkText: true,
      });
      if (slide.subtitle) {
        s.addText(stripHtml(slide.subtitle), {
          x: 0.6,
          y: 3.45,
          w: slide.image?.src ? 6.8 : 12.1,
          h: 0.9,
          fontFace: 'Calibri',
          fontSize: 15,
          color: subHex,
          align: headerAlign,
          margin: 0,
          shrinkText: true,
        });
      }
      const secBullets =
        bullets.length > 0
          ? bullets
          : Array.isArray(slide.objectives) && slide.objectives.length > 0
          ? slide.objectives
          : Array.isArray(slide.topics)
          ? slide.topics
          : [];
      if (secBullets.length > 0) {
        addBulletList(
          s,
          secBullets,
          { x: 0.6, y: 4.45, w: slide.image?.src ? 6.8 : 12.1, h: 2.4 },
          isDark
        );
      }
      if (slide.image?.src || slide.secondaryImage?.src) {
        addDualImages(
          s,
          publicDir,
          slide.image,
          slide.secondaryImage,
          { x: 7.75, y: 0.7, w: 5.0, h: 5.9 },
          isDark
        );
      }
    } else if (layout === 'bio') {
      addLightHeader(s, slide);
      s.addShape('roundRect', {
        x: 0.5,
        y: 1.72,
        w: 3.9,
        h: 5.15,
        rectRadius: 0.12,
        fill: { color: C.navy },
        line: { color: C.blue, width: 1.2 },
      });
      if (slide.image?.src) {
        addContainedImage(s, publicDir, slide.image, { x: 1.15, y: 1.9, w: 2.6, h: 2.2 });
      }
      const sp = slide.speaker || null;
      if (sp) {
        if (sp.role) {
          s.addText(sp.role, {
            x: 0.68,
            y: 4.18,
            w: 3.54,
            h: 0.48,
            align: 'center',
            fontFace: 'Calibri',
            fontSize: 12,
            bold: true,
            color: C.sky,
            margin: 0,
          });
        }
        const licList = (sp.licenses || []).slice(0, 4).join('\n• ');
        if (licList) {
          s.addText(`• ${licList}`, {
            x: 0.68,
            y: 4.72,
            w: 3.54,
            h: 2.0,
            fontFace: 'Calibri',
            fontSize: 10.5,
            color: C.white,
            valign: 'top',
            margin: 0,
            shrinkText: true,
          });
        }
        if (sp.summary) {
          s.addShape('rect', {
            x: 4.65,
            y: 1.72,
            w: 8.18,
            h: 0.95,
            fill: { color: C.surface1 },
            line: { color: C.blue, width: 1 },
          });
          s.addText(sp.summary, {
            x: 4.82,
            y: 1.8,
            w: 7.84,
            h: 0.8,
            fontFace: 'Calibri',
            fontSize: 12,
            color: C.ink,
            margin: 0,
            shrinkText: true,
          });
        }
        s.addShape('roundRect', {
          x: 4.65,
          y: 2.82,
          w: 3.98,
          h: 4.05,
          rectRadius: 0.08,
          fill: { color: C.surface1 },
          line: { color: C.border, width: 1 },
        });
        s.addText('Experiencia Operacional', {
          x: 4.82,
          y: 2.94,
          w: 3.64,
          h: 0.34,
          fontFace: 'Calibri',
          fontSize: 13.5,
          bold: true,
          color: C.navy,
          margin: 0,
        });
        addBulletList(s, sp.experience || [], { x: 4.82, y: 3.35, w: 3.64, h: 3.4 }, false);

        s.addShape('roundRect', {
          x: 8.85,
          y: 2.82,
          w: 3.98,
          h: 4.05,
          rectRadius: 0.08,
          fill: { color: C.surface1 },
          line: { color: C.border, width: 1 },
        });
        s.addText('Formación & Equipos de Prueba', {
          x: 9.02,
          y: 2.94,
          w: 3.64,
          h: 0.34,
          fontFace: 'Calibri',
          fontSize: 13.5,
          bold: true,
          color: C.navy,
          margin: 0,
        });
        addBulletList(s, sp.training || [], { x: 9.02, y: 3.35, w: 3.64, h: 3.4 }, false);
      } else {
        const leftItems = cards.slice(0, 4).map((c, ci) => {
          const cf = getCard(c, ci);
          return `${cf.title}: ${cf.body || cf.tag}`;
        });
        if (leftItems.length > 0) {
          addBulletList(s, leftItems, { x: 0.68, y: 4.25, w: 3.54, h: 2.45 }, true);
        }
        s.addShape('roundRect', {
          x: 4.65,
          y: 1.72,
          w: 8.18,
          h: callout ? 3.7 : 5.15,
          rectRadius: 0.1,
          fill: { color: C.surface1 },
          line: { color: C.border, width: 1 },
        });
        s.addText('Trayectoria Técnica & Clausura', {
          x: 4.88,
          y: 1.9,
          w: 7.7,
          h: 0.38,
          fontFace: 'Calibri',
          fontSize: 16,
          bold: true,
          color: C.navy,
          margin: 0,
        });
        addBulletList(
          s,
          bullets,
          { x: 4.88, y: 2.38, w: 7.7, h: callout ? 2.9 : 4.2 },
          false
        );
        if (callout) {
          addCalloutBox(s, callout, { x: 4.65, y: 5.58, w: 8.18, h: 1.28 });
        }
      }
    } else if (layout === 'best-practices' || layout === 'grid-cards') {
      addLightHeader(s, slide);
      const rawCards =
        layout === 'best-practices' && Array.isArray(slide.practices) && slide.practices.length > 0
          ? slide.practices.map((p) => ({
              tag: p.standard || p.category,
              title: p.title,
              body: p.description,
            }))
          : cards;
      const hasImg = Boolean(slide.image?.src);
      const contentW = hasImg ? 8.3 : 12.33;
      const cols = rawCards.length <= 3 ? 1 : rawCards.length >= 5 && !hasImg ? 3 : 2;
      const rows = Math.max(1, Math.ceil(rawCards.length / cols));
      const reservedBottom = (bullets.length > 0 ? 1.15 : 0) + (callout ? 1.05 : 0);
      const gridH = Math.max(2.2, 5.15 - reservedBottom);
      const gap = 0.16;
      const cardW = (contentW - gap * (cols - 1)) / cols;
      const cardH = (gridH - gap * (rows - 1)) / rows;
      const isSparseCard = rawCards.length <= 3;

      rawCards.forEach((c, ci) => {
        const cf = getCard(c, ci);
        const col = ci % cols;
        const row = Math.floor(ci / cols);
        const cx = 0.5 + col * (cardW + gap);
        const cy = 1.72 + row * (cardH + gap);

        s.addShape('roundRect', {
          x: cx,
          y: cy,
          w: cardW,
          h: cardH,
          rectRadius: 0.08,
          fill: { color: C.surface1 },
          line: { color: C.border, width: 1 },
        });
        if (cf.tag) {
          s.addText(cf.tag.toUpperCase(), {
            x: cx + 0.15,
            y: cy + 0.08,
            w: cardW - 0.3,
            h: 0.22,
            fontFace: 'Consolas',
            fontSize: isSparseCard ? 10 : 9,
            bold: true,
            color: C.blue,
            margin: 0,
          });
        }
        s.addText(cf.title || '', {
          x: cx + 0.15,
          y: cy + (cf.tag ? 0.3 : 0.12),
          w: cardW - 0.3,
          h: 0.34,
          fontFace: 'Calibri',
          fontSize: rawCards.length <= 2 ? 16 : isSparseCard ? 14.5 : 13.5,
          bold: true,
          color: C.navy,
          margin: 0,
          shrinkText: true,
        });
        const bodyTxt = cf.items.length > 0 ? `• ${cf.items.join('\n• ')}` : cf.body;
        s.addText(bodyTxt || '', {
          x: cx + 0.15,
          y: cy + (cf.tag ? 0.66 : 0.48),
          w: cardW - 0.3,
          h: Math.max(0.4, cardH - (cf.tag ? 0.74 : 0.56)),
          fontFace: 'Calibri',
          fontSize: rawCards.length <= 2 ? 13 : isSparseCard ? 11.5 : 10.5,
          color: C.ink,
          valign: isSparseCard ? 'middle' : 'top',
          margin: 0,
          shrinkText: true,
        });
      });

      let cursorY = 1.72 + gridH + 0.14;
      if (bullets.length > 0) {
        addBulletList(s, bullets, { x: 0.5, y: cursorY, w: contentW, h: 1.05 }, false);
        cursorY += 1.1;
      }
      if (callout) {
        addCalloutBox(s, callout, { x: 0.5, y: Math.min(cursorY, 5.9), w: contentW, h: 0.98 });
      }
      if (slide.image?.src || slide.secondaryImage?.src) {
        addDualImages(
          s,
          publicDir,
          slide.image,
          slide.secondaryImage,
          { x: 9.0, y: 1.72, w: 3.83, h: 5.15 },
          isDark
        );
      }
    } else if (layout === 'bite-procedure') {
      addLightHeader(s, slide);
      const hasImg = Boolean(slide.image?.src || slide.secondaryImage?.src);
      const listW = hasImg ? 7.5 : 12.33;
      const preList = Array.isArray(slide.preconditions)
        ? slide.preconditions
        : Array.isArray(slide.tools)
        ? slide.tools
        : [];
      let topY = 1.72;
      if (preList.length > 0) {
        const preH = Math.min(1.15, 0.35 + preList.length * 0.24);
        addCalloutBox(
          s,
          {
            type: 'info',
            title: 'Condiciones Previas / Equipos',
            text: preList.map(getBulletText).join(' · '),
          },
          { x: 0.5, y: topY, w: listW, h: preH }
        );
        topY += preH + 0.1;
      }
      const maxSteps = steps.slice(0, 6);
      const bottomLimit = callout ? 5.75 : 6.9;
      const listH = Math.max(1.8, bottomLimit - topY);
      const gap = 0.08;
      const stepH = Math.min(
        maxSteps.length <= 2 ? 1.8 : maxSteps.length === 3 ? 1.35 : 0.95,
        (listH - gap * Math.max(0, maxSteps.length - 1)) / Math.max(1, maxSteps.length)
      );
      const isSparseSteps = maxSteps.length <= 3;

      maxSteps.forEach((st, si) => {
        const sf = getStep(st, si);
        const sy = topY + si * (stepH + gap);
        s.addShape('roundRect', {
          x: 0.5,
          y: sy,
          w: listW,
          h: stepH,
          rectRadius: 0.08,
          fill: { color: C.surface1 },
          line: { color: C.border, width: 1 },
        });
        s.addShape('roundRect', {
          x: 0.64,
          y: sy + 0.1,
          w: 0.52,
          h: Math.min(0.42, stepH - 0.18),
          rectRadius: 0.08,
          fill: { color: C.navy },
          line: { color: C.navy, width: 0 },
        });
        s.addText(sf.step, {
          x: 0.64,
          y: sy + 0.1,
          w: 0.52,
          h: Math.min(0.42, stepH - 0.18),
          align: 'center',
          valign: 'middle',
          fontFace: 'Consolas',
          fontSize: 11.5,
          bold: true,
          color: C.white,
          margin: 0,
        });
        s.addText(sf.title, {
          x: 1.28,
          y: sy + 0.06,
          w: listW - 0.9,
          h: isSparseSteps ? 0.3 : 0.25,
          fontFace: 'Calibri',
          fontSize: isSparseSteps ? 14 : 12,
          bold: true,
          color: C.navy,
          margin: 0,
          shrinkText: true,
        });
        s.addText(sf.detail, {
          x: 1.28,
          y: sy + (isSparseSteps ? 0.38 : 0.3),
          w: listW - 0.9,
          h: Math.max(0.24, stepH - (isSparseSteps ? 0.44 : 0.34)),
          fontFace: 'Calibri',
          fontSize: isSparseSteps ? 12 : 10,
          color: C.ink,
          valign: 'top',
          margin: 0,
          shrinkText: true,
        });
      });

      if (callout) {
        addCalloutBox(s, callout, { x: 0.5, y: 5.82, w: listW, h: 1.05 });
      }
      if (hasImg) {
        addDualImages(
          s,
          publicDir,
          slide.image,
          slide.secondaryImage,
          { x: 8.2, y: 1.72, w: 4.63, h: 5.15 },
          isDark
        );
      }
    } else if (layout === 'wiring-diagram') {
      addLightHeader(s, slide);
      const hasImg = Boolean(slide.image?.src || slide.secondaryImage?.src);
      if (hasImg) {
        addDualImages(
          s,
          publicDir,
          slide.image,
          slide.secondaryImage,
          { x: 0.5, y: 1.72, w: 7.4, h: 5.15 },
          isDark
        );
      }
      const rightX = hasImg ? 8.1 : 0.5;
      const rightW = hasImg ? 4.73 : 12.33;
      const panelH = callout ? 3.85 : 5.15;
      const wiringLines = [
        ...bullets.map(getBulletText),
        ...cards.map((c, ci) => {
          const cf = getCard(c, ci);
          return `${cf.title}: ${cf.body || cf.items.join('; ')}`;
        }),
        ...getWiringExtraBullets(slide),
      ].filter(Boolean);

      s.addShape('roundRect', {
        x: rightX,
        y: 1.72,
        w: rightW,
        h: panelH,
        rectRadius: 0.1,
        fill: { color: C.midnight },
        line: { color: C.blue, width: 1 },
      });
      s.addText('LEYENDA DE PINES, BUSES & SEÑALES WDM / SSM', {
        x: rightX + 0.16,
        y: 1.82,
        w: rightW - 0.32,
        h: 0.28,
        fontFace: 'Consolas',
        fontSize: 9.5,
        bold: true,
        color: C.sky,
        margin: 0,
      });
      if (wiringLines.length > 0) {
        addBulletList(
          s,
          wiringLines,
          { x: rightX + 0.16, y: 2.16, w: rightW - 0.32, h: panelH - 0.52 },
          true
        );
      }
      if (callout) {
        addCalloutBox(s, callout, { x: rightX, y: 5.68, w: rightW, h: 1.18 });
      }
    } else if (layout === 'two-column') {
      addLightHeader(s, slide);
      const {
        leftHeading,
        rightHeading,
        leftBullets,
        rightBullets,
        extraBottomBullets,
      } = getTwoColumnData(slide, bullets);
      const hasImg = Boolean(slide.image?.src);
      const hasRightContent = rightBullets.length > 0 || cards.length > 0;
      const bottomReserved =
        (extraBottomBullets.length > 0 ? 0.92 : 0) + (callout ? 1.12 : 0);
      const colH = Math.max(2.6, 5.15 - bottomReserved);

      const drawRightColumnContent = (rx, rw) => {
        s.addShape('roundRect', {
          x: rx,
          y: 1.72,
          w: rw,
          h: colH,
          rectRadius: 0.1,
          fill: { color: C.surface1 },
          line: { color: C.border, width: 1 },
        });
        if (rightHeading) {
          s.addText(rightHeading, {
            x: rx + 0.2,
            y: 1.82,
            w: rw - 0.4,
            h: 0.34,
            fontFace: 'Calibri',
            fontSize: 13.5,
            bold: true,
            color: C.navy,
            margin: 0,
          });
        }
        const rightItems = [
          ...rightBullets,
          ...cards.map((c, ci) => {
            const cf = getCard(c, ci);
            const body = cf.body || cf.items.join('; ');
            return `${cf.title}: ${body}`;
          }),
        ];
        if (rightItems.length > 0) {
          addBulletList(
            s,
            rightItems,
            {
              x: rx + 0.2,
              y: rightHeading ? 2.2 : 1.9,
              w: rw - 0.4,
              h: colH - (rightHeading ? 0.62 : 0.35),
            },
            false
          );
        }
      };

      if (hasImg && hasRightContent) {
        s.addShape('roundRect', {
          x: 0.5,
          y: 1.72,
          w: 3.95,
          h: colH,
          rectRadius: 0.1,
          fill: { color: C.surface1 },
          line: { color: C.border, width: 1 },
        });
        if (leftHeading) {
          s.addText(leftHeading, {
            x: 0.7,
            y: 1.82,
            w: 3.55,
            h: 0.34,
            fontFace: 'Calibri',
            fontSize: 13.5,
            bold: true,
            color: C.navy,
            margin: 0,
          });
        }
        addBulletList(
          s,
          leftBullets,
          {
            x: 0.7,
            y: leftHeading ? 2.2 : 1.9,
            w: 3.55,
            h: colH - (leftHeading ? 0.62 : 0.35),
          },
          false
        );

        drawRightColumnContent(4.65, 3.95);

        addImageFrame(
          s,
          publicDir,
          slide.image,
          { x: 8.8, y: 1.72, w: 4.03, h: colH },
          false
        );
      } else {
        s.addShape('roundRect', {
          x: 0.5,
          y: 1.72,
          w: 6.0,
          h: colH,
          rectRadius: 0.1,
          fill: { color: C.surface1 },
          line: { color: C.border, width: 1 },
        });
        if (leftHeading) {
          s.addText(leftHeading, {
            x: 0.72,
            y: 1.82,
            w: 5.56,
            h: 0.34,
            fontFace: 'Calibri',
            fontSize: 13.5,
            bold: true,
            color: C.navy,
            margin: 0,
          });
        }
        addBulletList(
          s,
          leftBullets,
          {
            x: 0.72,
            y: leftHeading ? 2.2 : 1.9,
            w: 5.56,
            h: colH - (leftHeading ? 0.62 : 0.35),
          },
          false
        );

        if (hasImg) {
          addImageFrame(
            s,
            publicDir,
            slide.image,
            { x: 6.75, y: 1.72, w: 6.08, h: colH },
            false
          );
        } else {
          drawRightColumnContent(6.75, 6.08);
        }
      }

      if (extraBottomBullets.length > 0) {
        const extraY = 1.72 + colH + 0.12;
        s.addShape('roundRect', {
          x: 0.5,
          y: extraY,
          w: 12.33,
          h: 0.8,
          rectRadius: 0.08,
          fill: { color: C.sky },
          line: { color: C.blue, width: 1 },
        });
        addBulletList(
          s,
          extraBottomBullets,
          { x: 0.68, y: extraY + 0.08, w: 11.97, h: 0.66 },
          false
        );
      }

      if (callout) {
        const calloutY = 1.72 + colH + (extraBottomBullets.length > 0 ? 1.02 : 0.14);
        addCalloutBox(s, callout, { x: 0.5, y: calloutY, w: 12.33, h: 1.02 });
      }
    } else {
      // split-image (default)
      addLightHeader(s, slide);
      const hasImg = Boolean(slide.image?.src || slide.secondaryImage?.src);
      const leftW = hasImg ? 6.6 : 12.33;
      const combinedBullets = [
        ...bullets.map(getBulletText),
        ...cards.map((c, ci) => {
          const cf = getCard(c, ci);
          const body = cf.body || cf.items.join('; ');
          return `${cf.title}: ${body}`;
        }),
      ].filter(Boolean);
      if (combinedBullets.length > 0) {
        addBulletList(
          s,
          combinedBullets,
          { x: 0.5, y: 1.72, w: leftW, h: callout ? 3.85 : 5.15 },
          isDark
        );
      }
      if (callout) {
        addCalloutBox(s, callout, { x: 0.5, y: 5.72, w: leftW, h: 1.15 });
      }
      if (hasImg) {
        addDualImages(
          s,
          publicDir,
          slide.image,
          slide.secondaryImage,
          { x: 7.35, y: 1.72, w: 5.48, h: 5.15 },
          isDark
        );
      }
    }

    renderFreeElementsToPptx(s, slide.elements, publicDir);
    if (showFooter) {
      addFooter(s, moduleCode, idx + 1, total, isDark);
    }
  });

  return await pres.write({ outputType: 'nodebuffer' });
}

export async function generateExactPptxBuffer(capturedSlides) {
  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_WIDE';
  pres.author = 'Leibis Omar Pinto Ortíz · Aeropostal';
  pres.company = 'Aeropostal';
  pres.title = 'Aviónica MD-80 · Curso Técnico (40 Horas) · Copia Fiel 1:1';
  pres.subject = 'ATA 31, ATA 23, ATA 34, ATA 22 — AMM / SSM / WDM';

  for (const item of capturedSlides || []) {
    const s = pres.addSlide();
    if (item?.dataUrl) {
      s.addImage({
        data: item.dataUrl,
        x: 0,
        y: 0,
        w: 13.333,
        h: 7.5,
      });
    }
    if (item?.notes) {
      s.addNotes(item.notes);
    }
  }

  return await pres.write({ outputType: 'nodebuffer' });
}

export function generateExactStandaloneHtml(renderedSlides, publicDir, cssText) {
  const dataUriCache = new Map();
  function toDataUri(src) {
    if (!src) return '';
    if (dataUriCache.has(src)) return dataUriCache.get(src);
    const full = resolvePublicFile(publicDir, src);
    if (!full) {
      dataUriCache.set(src, src);
      return src;
    }
    const mime = getMimeType(full);
    const uri = `data:${mime};base64,${fs.readFileSync(full).toString('base64')}`;
    dataUriCache.set(src, uri);
    return uri;
  }

  const total = renderedSlides.length;
  const slideBlocks = renderedSlides
    .map((item, idx) => {
      let html = String(item.html || '')
        .replace(/src="(\/assets\/[^"]+)"/g, (_, p) => `src="${toDataUri(p)}"`)
        .replace(/transform:\s*scale\([^)]*\)\s*;?/g, '');
      return `<section class="exact-slide-slot" data-idx="${idx}" data-title="${escapeHtml(
        item.title || ''
      )}" data-mod="${escapeHtml(item.moduleCode || '')}" data-notes="${escapeHtml(
        item.notes || ''
      )}">${html}</section>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Aviónica MD-80 · Curso Técnico 40 Horas (Copia Fiel Offline)</title>
<style>
${cssText}
  html, body { background: #00112e !important; height: 100vh; overflow: hidden; display: flex; flex-direction: column; }
  .exact-toolbar { height: 52px; background: #040A5B; border-bottom: 2px solid #0072CE; color: #fff; display: flex; align-items: center; justify-content: space-between; padding: 0 18px; flex-shrink: 0; font-family: var(--font-body); }
  .exact-brand { font-weight: 800; display: flex; align-items: center; gap: 10px; font-size: 14px; }
  .exact-pill { background: #0072CE; padding: 4px 10px; border-radius: 6px; font-size: 12px; }
  .exact-controls { display: flex; align-items: center; gap: 8px; }
  .exact-controls button, .exact-controls select { background: #001E50; color: #fff; border: 1px solid #0072CE; border-radius: 6px; padding: 6px 12px; font-size: 13px; cursor: pointer; }
  .exact-controls button:hover { background: #0072CE; }
  .exact-stage { flex: 1; display: flex; align-items: center; justify-content: center; padding: 14px; overflow: hidden; min-height: 0; }
  .exact-wrap { width: 1920px; height: 1080px; transform-origin: center center; flex-shrink: 0; box-shadow: 0 24px 60px rgba(0,0,0,0.55); border-radius: 10px; overflow: hidden; }
  .exact-slide-slot { display: none; width: 1920px; height: 1080px; }
  .exact-slide-slot.active { display: block; }
  .exact-notes { background: #040A5B; color: #CFDEFF; border-top: 2px solid #0072CE; padding: 10px 20px; font-size: 13.5px; display: none; }
  .exact-notes.open { display: block; }
  .canvas-grid-overlay, .canvas-guides-overlay, .canvas-el-coords, .canvas-el-resize, .movable-handle-bar, .movable-resize-se, .movable-resize-e, .movable-resize-s { display: none !important; }
  @media print {
    html, body { background: #fff !important; height: auto !important; overflow: visible !important; }
    .exact-toolbar, .exact-notes { display: none !important; }
    .exact-stage { padding: 0; display: block; overflow: visible; }
    .exact-wrap { width: auto; height: auto; transform: none !important; box-shadow: none; }
    .exact-slide-slot { display: block !important; page-break-after: always; zoom: 0.8; }
  }
</style>
</head>
<body>
  <div class="exact-toolbar">
    <div class="exact-brand">
      <span class="exact-pill">AEROPOSTAL</span>
      <span>Aviónica MD-80 · Curso 40 Horas (Copia Fiel Offline)</span>
    </div>
    <div class="exact-controls">
      <select id="slideSelect"></select>
      <button id="prevBtn">◀ Anterior</button>
      <span id="counter">1 / ${total}</span>
      <button id="nextBtn">Siguiente ▶</button>
      <button id="notesBtn">Notas</button>
      <button id="fsBtn">Pantalla Completa</button>
    </div>
  </div>
  <div class="exact-stage" id="stage">
    <div class="exact-wrap" id="wrap">
      ${slideBlocks}
    </div>
  </div>
  <div class="exact-notes" id="notesBar"></div>
  <script>
    (function(){
      const slots = Array.from(document.querySelectorAll('.exact-slide-slot'));
      const wrap = document.getElementById('wrap');
      const stage = document.getElementById('stage');
      const select = document.getElementById('slideSelect');
      const counter = document.getElementById('counter');
      const notesBar = document.getElementById('notesBar');
      let current = 0;

      slots.forEach((s, i) => {
        const opt = document.createElement('option');
        opt.value = i;
        opt.textContent = (i + 1) + '. [' + s.dataset.mod + '] ' + s.dataset.title;
        select.appendChild(opt);
      });

      function fit() {
        const r = stage.getBoundingClientRect();
        const scale = Math.min((r.width - 20) / 1920, (r.height - 20) / 1080);
        wrap.style.transform = 'scale(' + Math.max(0.1, scale) + ')';
      }

      function show(idx) {
        current = Math.max(0, Math.min(slots.length - 1, idx));
        slots.forEach((s, i) => s.classList.toggle('active', i === current));
        select.value = current;
        counter.textContent = (current + 1) + ' / ' + slots.length;
        notesBar.textContent = 'Notas del ponente: ' + (slots[current].dataset.notes || 'Sin notas.');
      }

      document.getElementById('prevBtn').onclick = () => show(current - 1);
      document.getElementById('nextBtn').onclick = () => show(current + 1);
      document.getElementById('notesBtn').onclick = () => { notesBar.classList.toggle('open'); fit(); };
      document.getElementById('fsBtn').onclick = () => {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
        else document.exitFullscreen?.();
      };
      select.onchange = () => show(Number(select.value));
      window.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') show(current + 1);
        else if (e.key === 'ArrowLeft' || e.key === 'PageUp') show(current - 1);
        else if (e.key === 'Home') show(0);
        else if (e.key === 'End') show(slots.length - 1);
        else if (e.key.toLowerCase() === 'f') document.getElementById('fsBtn').click();
      });
      window.addEventListener('resize', fit);
      fit();
      show(0);
    })();
  </script>
</body>
</html>`;
}

export function generateStandaloneHtml(modules, publicDir) {
  const flat = flattenSlides(modules);
  const total = flat.length;
  const dataUriCache = new Map();

  function toDataUri(src) {
    if (!src) return '';
    if (dataUriCache.has(src)) return dataUriCache.get(src);
    const full = resolvePublicFile(publicDir, src);
    if (!full) {
      dataUriCache.set(src, '');
      return '';
    }
    const mime = getMimeType(full);
    const b64 = fs.readFileSync(full).toString('base64');
    const uri = `data:${mime};base64,${b64}`;
    dataUriCache.set(src, uri);
    return uri;
  }

  function renderImgHtml(img) {
    if (!img?.src) return '';
    const uri = toDataUri(img.src);
    if (!uri) return '';
    return `<figure class="img-box"><img src="${uri}" alt="${escapeHtml(
      img.caption || ''
    )}" style="object-fit:${img.fit === 'cover' ? 'cover' : 'contain'}" />${
      img.caption ? `<figcaption>${escapeHtml(img.caption)}</figcaption>` : ''
    }</figure>`;
  }

  function renderBulletsHtml(bullets = [], dark = false) {
    if (!Array.isArray(bullets) || bullets.length === 0) return '';
    return `<ul class="bullets ${dark ? 'dark' : ''}">${bullets
      .map((b) => `<li><span></span><div>${escapeHtml(getBulletText(b))}</div></li>`)
      .join('')}</ul>`;
  }

  function renderCalloutHtml(callout) {
    if (!callout) return '';
    const isWarn = ['warning', 'caution', 'danger', 'ewis'].includes(
      String(callout.type || '').toLowerCase()
    );
    return `<div class="callout ${isWarn ? 'warn' : 'info'}"><strong>${escapeHtml(
      callout.title
    )}</strong><p>${escapeHtml(callout.text)}</p></div>`;
  }

  const slidesHtml = flat
    .map((item, idx) => {
      const { moduleCode, moduleHours, slide } = item;
      const layout = slide.layout || 'split-image';
      const styleCfg = slide.style || {};
      const isDark =
        styleCfg.theme === 'dark'
          ? true
          : styleCfg.theme === 'light'
          ? false
          : layout === 'cover' || layout === 'section-cover';
      const bgStyle = styleCfg.backgroundColor ? ` style="background:${escapeHtml(styleCfg.backgroundColor)}"` : '';
      const badge = slide.badge || slide.kicker || slide.ataRef || '';
      const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
      const cards = Array.isArray(slide.cards) ? slide.cards : [];
      const steps = Array.isArray(slide.steps) ? slide.steps : [];
      const callout = getCallout(slide);
      const notes = slide.speakerNotes || slide.notes || '';

      let body = '';
      if (layout === 'cover') {
        const meta = slide.meta || {};
        body = `<div class="cover-grid">
          <div class="cover-left">
            <div class="pill">${escapeHtml(badge || 'CURSO TÉCNICO · 40 HORAS')}</div>
            <h1>${escapeHtml(slide.title)}</h1>
            <p class="sub-dark">${escapeHtml(slide.subtitle || '')}</p>
            <div class="meta-box">${escapeHtml(
              meta.aircraft || 'Serie MD-80 (ATA 31 · 23 · 34 · 22)'
            )}<br><small>${escapeHtml(
          [meta.duration, meta.reference, meta.instructor].filter(Boolean).join(' | ')
        )}</small></div>
            <div class="ata-row">
              <div><b>ATA 31</b><span>Instrumentos</span></div>
              <div><b>ATA 23</b><span>Comunicaciones</span></div>
              <div><b>ATA 34</b><span>Navegación</span></div>
              <div><b>ATA 22</b><span>Piloto Automático</span></div>
            </div>
          </div>
          <div class="cover-right">${renderImgHtml(slide.image)}${renderBulletsHtml(
          bullets,
          true
        )}</div>
        </div>`;
      } else if (layout === 'section-cover') {
        const secBullets =
          bullets.length > 0
            ? bullets
            : Array.isArray(slide.objectives) && slide.objectives.length > 0
            ? slide.objectives
            : Array.isArray(slide.topics)
            ? slide.topics
            : [];
        body = `<div class="sec-grid">
          <div class="sec-left">
            <div class="sec-code">${escapeHtml(moduleCode)}</div>
            <div class="pill">${escapeHtml(String(slide.hours ?? moduleHours))} HORAS ASIGNADAS</div>
            <h1>${escapeHtml(slide.title)}</h1>
            <p class="sub-dark">${escapeHtml(slide.subtitle || '')}</p>
            ${renderBulletsHtml(secBullets, true)}
          </div>
          <div class="sec-right">${renderImgHtml(slide.image)}</div>
        </div>`;
      } else {
        const header = `<div class="hdr">${
          badge ? `<div class="badge">${escapeHtml(badge)}</div>` : ''
        }<h2>${escapeHtml(slide.title)}</h2>${
          slide.subtitle ? `<p class="sub">${escapeHtml(slide.subtitle)}</p>` : ''
        }</div>`;

        if (layout === 'bio') {
          const sp = slide.speaker || null;
          const leftCards = sp
            ? (sp.licenses || []).map((l) => `<div class="bio-lic">${escapeHtml(l)}</div>`).join('')
            : cards
                .map((c, ci) => {
                  const cf = getCard(c, ci);
                  return `<div class="bio-lic"><b>${escapeHtml(cf.title)}</b><br><small>${escapeHtml(
                    cf.body || cf.tag
                  )}</small></div>`;
                })
                .join('');
          const rightPanel = sp
            ? `${
                sp.summary
                  ? `<div class="callout info"><p>${escapeHtml(sp.summary)}</p></div>`
                  : ''
              }<div class="cols-2"><div class="panel"><h3>Experiencia Operacional</h3>${renderBulletsHtml(
                sp.experience
              )}</div><div class="panel"><h3>Formación & Equipos de Prueba</h3>${renderBulletsHtml(
                sp.training
              )}</div></div>`
            : `<div class="panel"><h3>Trayectoria Técnica & Clausura</h3>${renderBulletsHtml(
                bullets
              )}</div>${renderCalloutHtml(callout)}`;
          body = `${header}<div class="bio-grid"><div class="bio-card">${renderImgHtml(
            slide.image
          )}<div class="bio-lics">${leftCards}</div></div><div class="bio-right">${rightPanel}</div></div>`;
        } else if (layout === 'best-practices' || layout === 'grid-cards') {
          const rawCards =
            layout === 'best-practices' && Array.isArray(slide.practices) && slide.practices.length > 0
              ? slide.practices.map((p) => ({
                  tag: p.standard || p.category,
                  title: p.title,
                  body: p.description,
                }))
              : cards;
          const cardsHtml = rawCards
            .map((c, ci) => {
              const cf = getCard(c, ci);
              return `<div class="card">${
                cf.tag ? `<div class="tag">${escapeHtml(cf.tag)}</div>` : ''
              }<h3>${escapeHtml(cf.title)}</h3>${
                cf.items.length > 0
                  ? renderBulletsHtml(cf.items)
                  : `<p>${escapeHtml(cf.body)}</p>`
              }</div>`;
            })
            .join('');
          const hasImg = Boolean(slide.image?.src);
          body = `${header}<div class="${hasImg ? 'split-grid' : 'stack'}">
            <div class="stack"><div class="cards-grid cols-${
              rawCards.length >= 5 && !hasImg ? 3 : 2
            }">${cardsHtml}</div>${renderBulletsHtml(bullets)}${renderCalloutHtml(callout)}</div>
            ${hasImg ? `<div class="stack">${renderImgHtml(slide.image)}</div>` : ''}
          </div>`;
        } else if (layout === 'bite-procedure') {
          const preList = Array.isArray(slide.preconditions)
            ? slide.preconditions
            : Array.isArray(slide.tools)
            ? slide.tools
            : [];
          const preHtml =
            preList.length > 0
              ? `<div class="callout info"><strong>Condiciones Previas / Equipos</strong>${renderBulletsHtml(
                  preList
                )}</div>`
              : '';
          const stepsHtml = steps
            .map((st, si) => {
              const sf = getStep(st, si);
              return `<div class="step-row"><div class="step-num">${escapeHtml(
                sf.step
              )}</div><div><h4>${escapeHtml(sf.title)}</h4><p>${escapeHtml(
                sf.detail
              )}</p></div></div>`;
            })
            .join('');
          const hasImg = Boolean(slide.image?.src);
          body = `${header}<div class="${
            hasImg ? 'split-grid' : 'stack'
          }"><div class="stack">${preHtml}${stepsHtml}${renderCalloutHtml(callout)}</div>${
            hasImg ? `<div class="stack">${renderImgHtml(slide.image)}</div>` : ''
          }</div>`;
        } else if (layout === 'wiring-diagram') {
          const wiringLines = [
            ...bullets.map(getBulletText),
            ...cards.map((c, ci) => {
              const cf = getCard(c, ci);
              return `${cf.title}: ${cf.body || cf.items.join('; ')}`;
            }),
            ...getWiringExtraBullets(slide),
          ].filter(Boolean);
          body = `${header}<div class="wiring-grid">
            <div class="stack">${renderImgHtml(slide.image)}${renderImgHtml(
            slide.secondaryImage
          )}</div>
            <div class="stack">${renderBulletsHtml(wiringLines)}${renderCalloutHtml(
            callout
          )}</div>
          </div>`;
        } else if (layout === 'two-column') {
          const { leftHeading, rightHeading, leftBullets, rightBullets } = getTwoColumnData(
            slide,
            bullets
          );
          body = `${header}<div class="stack"><div class="cols-2">
            <div class="panel">${
              leftHeading ? `<h3>${escapeHtml(leftHeading)}</h3>` : ''
            }${renderBulletsHtml(leftBullets)}</div>
            <div class="panel">${
              rightHeading ? `<h3>${escapeHtml(rightHeading)}</h3>` : ''
            }${renderBulletsHtml(rightBullets)}${renderImgHtml(slide.image)}</div>
          </div>${renderCalloutHtml(callout)}</div>`;
        } else {
          const hasImg = Boolean(slide.image?.src || slide.secondaryImage?.src);
          body = `${header}<div class="${hasImg ? 'split-grid' : 'stack'}">
            <div class="stack">${renderBulletsHtml(bullets)}${renderCalloutHtml(callout)}</div>
            ${
              hasImg
                ? `<div class="stack">${renderImgHtml(slide.image)}${renderImgHtml(
                    slide.secondaryImage
                  )}</div>`
                : ''
            }
          </div>`;
        }
      }

      return `<section class="slide ${isDark ? 'dark-slide' : 'light-slide'}"${bgStyle} data-idx="${idx}" data-title="${escapeHtml(
        slide.title || ''
      )}" data-mod="${escapeHtml(moduleCode)}" data-notes="${escapeHtml(notes)}">
        <div class="slide-body">${body}</div>
        <footer class="slide-footer">
          <span>AEROPOSTAL · CURSO AVIÓNICA MD-80 · 40 HORAS | ${escapeHtml(moduleCode)}</span>
          <span>${idx + 1} / ${total}</span>
        </footer>
      </section>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Aviónica MD-80 · Curso Técnico 40 Horas (Aeropostal)</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #00112e; color: #0B1633; font-family: "Segoe UI", system-ui, -apple-system, sans-serif; height: 100vh; overflow: hidden; display: flex; flex-direction: column; }
  .toolbar { height: 52px; background: #040A5B; border-bottom: 2px solid #0072CE; color: #fff; display: flex; align-items: center; justify-content: space-between; padding: 0 18px; flex-shrink: 0; }
  .toolbar .brand { font-weight: 800; letter-spacing: 0.04em; display: flex; align-items: center; gap: 10px; font-size: 14px; }
  .toolbar .pill-aero { background: #0072CE; padding: 4px 10px; border-radius: 6px; font-size: 12px; }
  .toolbar .controls { display: flex; align-items: center; gap: 8px; }
  .toolbar button, .toolbar select { background: #001E50; color: #fff; border: 1px solid #0072CE; border-radius: 6px; padding: 6px 12px; font-size: 13px; cursor: pointer; }
  .toolbar button:hover { background: #0072CE; }
  .stage { flex: 1; display: flex; align-items: center; justify-content: center; padding: 16px; position: relative; overflow: hidden; }
  .slide-wrap { width: 1920px; height: 1080px; transform-origin: center center; flex-shrink: 0; box-shadow: 0 24px 60px rgba(0,0,0,0.55); border-radius: 10px; overflow: hidden; }
  .slide { width: 1920px; height: 1080px; display: none; flex-direction: column; justify-content: space-between; }
  .slide.active { display: flex; }
  .light-slide { background: #FFFFFF; color: #0B1633; }
  .dark-slide { background: linear-gradient(135deg, #040A5B 0%, #001E50 65%, #005A9E 100%); color: #FFFFFF; }
  .slide-body { flex: 1; padding: 42px 58px 26px; display: flex; flex-direction: column; min-height: 0; gap: 18px; }
  .slide-footer { height: 52px; background: #040A5B; border-top: 4px solid #0072CE; color: #CFDEFF; display: flex; align-items: center; justify-content: space-between; padding: 0 58px; font-size: 18px; font-weight: 700; flex-shrink: 0; }
  .hdr { border-bottom: 3px solid #E4E7E9; padding-bottom: 14px; }
  .badge { display: inline-block; background: #CFDEFF; color: #040A5B; border: 1px solid #0072CE; font-weight: 800; font-size: 16px; padding: 4px 14px; border-radius: 999px; margin-bottom: 8px; }
  .hdr h2 { font-size: 44px; color: #040A5B; line-height: 1.12; }
  .hdr .sub { font-size: 22px; color: #4A5568; margin-top: 6px; }
  .cover-grid, .sec-grid { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 40px; flex: 1; min-height: 0; align-items: center; }
  .cover-left h1, .sec-left h1 { font-size: 62px; line-height: 1.08; margin: 14px 0; }
  .sub-dark { font-size: 25px; color: #CFDEFF; line-height: 1.35; margin-bottom: 18px; }
  .pill { display: inline-block; background: #0072CE; color: #fff; border: 1px solid #CFDEFF; padding: 8px 18px; border-radius: 999px; font-weight: 800; font-size: 18px; }
  .sec-code { font-size: 74px; font-weight: 900; color: #0072CE; line-height: 1; margin-bottom: 10px; }
  .meta-box { background: rgba(255,255,255,0.08); border-left: 6px solid #0072CE; padding: 14px 20px; border-radius: 8px; font-size: 20px; color: #CFDEFF; margin-bottom: 20px; }
  .ata-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
  .ata-row div { background: rgba(255,255,255,0.1); border: 1px solid #0072CE; border-radius: 10px; padding: 14px; display: flex; flex-direction: column; gap: 4px; }
  .ata-row b { color: #CFDEFF; font-size: 20px; }
  .ata-row span { font-size: 17px; color: #fff; }
  .split-grid { display: grid; grid-template-columns: 1.08fr 0.92fr; gap: 30px; flex: 1; min-height: 0; }
  .wiring-grid { display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 28px; flex: 1; min-height: 0; }
  .bio-grid { display: grid; grid-template-columns: 460px 1fr; gap: 28px; flex: 1; min-height: 0; }
  .bio-card { background: #040A5B; color: #fff; border-radius: 16px; padding: 22px; display: flex; flex-direction: column; gap: 14px; min-height: 0; }
  .bio-card .img-box { max-height: 360px; }
  .bio-lics { display: flex; flex-direction: column; gap: 8px; overflow: hidden; }
  .bio-lic { background: rgba(255,255,255,0.1); border-left: 4px solid #0072CE; padding: 8px 12px; border-radius: 6px; font-size: 17px; }
  .bio-right { display: flex; flex-direction: column; gap: 16px; min-height: 0; }
  .cols-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; flex: 1; min-height: 0; }
  .panel { background: #F3F4F5; border: 1.5px solid #D7DADD; border-radius: 14px; padding: 22px; display: flex; flex-direction: column; gap: 12px; min-height: 0; }
  .panel h3 { font-size: 24px; color: #040A5B; border-bottom: 3px solid #0072CE; padding-bottom: 6px; }
  .stack { display: flex; flex-direction: column; gap: 16px; min-height: 0; flex: 1; }
  .cards-grid { display: grid; gap: 16px; flex: 1; min-height: 0; }
  .cards-grid.cols-2 { grid-template-columns: 1fr 1fr; }
  .cards-grid.cols-3 { grid-template-columns: 1fr 1fr 1fr; }
  .card { background: #F3F4F5; border: 1.5px solid #D7DADD; border-top: 5px solid #0072CE; border-radius: 12px; padding: 18px 20px; display: flex; flex-direction: column; gap: 6px; }
  .card .tag { font-size: 14px; font-weight: 800; color: #0072CE; }
  .card h3 { font-size: 22px; color: #040A5B; }
  .card p { font-size: 18px; line-height: 1.35; color: #0B1633; }
  .bullets { list-style: none; display: flex; flex-direction: column; gap: 11px; }
  .bullets li { display: flex; gap: 12px; align-items: flex-start; font-size: 21px; line-height: 1.35; }
  .bullets li span { width: 11px; height: 11px; border-radius: 3px; background: #0072CE; margin-top: 9px; flex-shrink: 0; }
  .bullets.dark li { color: #FFFFFF; }
  .bullets.dark li span { background: #CFDEFF; }
  .step-row { background: #F3F4F5; border: 1.5px solid #D7DADD; border-radius: 12px; padding: 14px 18px; display: flex; gap: 16px; align-items: flex-start; }
  .step-num { background: #040A5B; color: #fff; font-weight: 800; font-size: 20px; padding: 6px 12px; border-radius: 8px; flex-shrink: 0; }
  .step-row h4 { font-size: 21px; color: #040A5B; margin-bottom: 3px; }
  .step-row p { font-size: 18px; line-height: 1.32; }
  .callout { padding: 14px 20px; border-radius: 10px; border-left: 6px solid #0072CE; background: #EFF6FF; }
  .callout.warn { border-left-color: #D97706; background: #FFFBEB; }
  .callout strong { display: block; font-size: 19px; color: #040A5B; margin-bottom: 4px; }
  .callout.warn strong { color: #92400E; }
  .callout p { font-size: 18px; line-height: 1.32; }
  .img-box { flex: 1; min-height: 0; background: #fff; border: 1.5px solid #D7DADD; border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 8px; align-items: center; justify-content: center; overflow: hidden; }
  .img-box img { width: 100%; height: 100%; min-height: 0; flex: 1; }
  .img-box figcaption { font-size: 15px; color: #4A5568; text-align: center; flex-shrink: 0; }
  .notes-bar { background: #040A5B; color: #CFDEFF; border-top: 1px solid #0072CE; padding: 10px 20px; font-size: 13.5px; display: none; }
  .notes-bar.open { display: block; }
  @media print {
    body { background: #fff; height: auto; overflow: visible; }
    .toolbar, .notes-bar { display: none !important; }
    .stage { padding: 0; display: block; }
    .slide-wrap { width: auto; height: auto; transform: none !important; box-shadow: none; }
    .slide { display: flex !important; page-break-after: always; zoom: 0.8; }
  }
</style>
</head>
<body>
  <div class="toolbar">
    <div class="brand">
      <span class="pill-aero">AEROPOSTAL</span>
      <span>Aviónica MD-80 · Curso 40 Horas (Versión Offline Portable)</span>
    </div>
    <div class="controls">
      <select id="slideSelect"></select>
      <button id="prevBtn">◀ Anterior</button>
      <span id="counter">1 / ${total}</span>
      <button id="nextBtn">Siguiente ▶</button>
      <button id="notesBtn">Notas</button>
      <button id="fsBtn">Pantalla Completa</button>
    </div>
  </div>
  <div class="stage" id="stage">
    <div class="slide-wrap" id="wrap">
      ${slidesHtml}
    </div>
  </div>
  <div class="notes-bar" id="notesBar"></div>
  <script>
    (function(){
      const slides = Array.from(document.querySelectorAll('.slide'));
      const wrap = document.getElementById('wrap');
      const stage = document.getElementById('stage');
      const select = document.getElementById('slideSelect');
      const counter = document.getElementById('counter');
      const notesBar = document.getElementById('notesBar');
      let current = 0;

      slides.forEach((s, i) => {
        const opt = document.createElement('option');
        opt.value = i;
        opt.textContent = (i + 1) + '. [' + s.dataset.mod + '] ' + s.dataset.title;
        select.appendChild(opt);
      });

      function fit() {
        const r = stage.getBoundingClientRect();
        const scale = Math.min((r.width - 24) / 1920, (r.height - 24) / 1080);
        wrap.style.transform = 'scale(' + Math.max(0.1, scale) + ')';
      }

      function show(idx) {
        current = Math.max(0, Math.min(slides.length - 1, idx));
        slides.forEach((s, i) => s.classList.toggle('active', i === current));
        select.value = current;
        counter.textContent = (current + 1) + ' / ' + slides.length;
        const notes = slides[current].dataset.notes || 'Sin notas del ponente en esta lámina.';
        notesBar.textContent = 'Notas del ponente: ' + notes;
      }

      document.getElementById('prevBtn').onclick = () => show(current - 1);
      document.getElementById('nextBtn').onclick = () => show(current + 1);
      document.getElementById('notesBtn').onclick = () => { notesBar.classList.toggle('open'); fit(); };
      document.getElementById('fsBtn').onclick = () => {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
        else document.exitFullscreen?.();
      };
      select.onchange = () => show(Number(select.value));
      window.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') show(current + 1);
        else if (e.key === 'ArrowLeft' || e.key === 'PageUp') show(current - 1);
        else if (e.key === 'Home') show(0);
        else if (e.key === 'End') show(slides.length - 1);
        else if (e.key.toLowerCase() === 'f') document.getElementById('fsBtn').click();
      });
      window.addEventListener('resize', fit);
      fit();
      show(0);
    })();
  </script>
</body>
</html>`;
}

export function generateMarkdownDoc(modules) {
  const lines = [
    '# Curso Técnico de Aviónica MD-80 (40 Horas)',
    '',
    '- **Instructor**: Leibis Omar Pinto Ortíz (TMA & Especialista en Aviónica)',
    '- **Referencia**: Manual de Mantenimiento del Fabricante (AMM / SSM / WDM / FIM / EWIS)',
    '',
  ];

  let slideNo = 0;
  for (const mod of modules || []) {
    lines.push(`---`, ``, `## ${mod.moduleCode} — ${mod.moduleTitle} (${mod.hours} h)`, ``);
    for (const s of mod.slides || []) {
      slideNo++;
      lines.push(`### Lámina ${slideNo}: ${stripHtml(s.title || '')}`);
      if (s.subtitle) lines.push(`*${stripHtml(s.subtitle)}*`);
      lines.push('');

      if (s.speaker) {
        if (s.speaker.summary) lines.push(`> ${s.speaker.summary}`, '');
        if (s.speaker.licenses?.length) {
          lines.push('**Licencias y Habilitaciones:**');
          s.speaker.licenses.forEach((l) => lines.push(`- ${l}`));
          lines.push('');
        }
        if (s.speaker.experience?.length) {
          lines.push('**Experiencia Operacional:**');
          s.speaker.experience.forEach((l) => lines.push(`- ${l}`));
          lines.push('');
        }
        if (s.speaker.training?.length) {
          lines.push('**Formación & Equipos de Prueba:**');
          s.speaker.training.forEach((l) => lines.push(`- ${l}`));
          lines.push('');
        }
      }

      if (Array.isArray(s.bullets) && s.bullets.length) {
        s.bullets.forEach((b) => lines.push(`- ${getBulletText(b)}`));
        lines.push('');
      }
      if (Array.isArray(s.objectives) && s.objectives.length) {
        s.objectives.forEach((b) => lines.push(`- ${getBulletText(b)}`));
        lines.push('');
      }
      if (Array.isArray(s.topics) && s.topics.length) {
        s.topics.forEach((b) => lines.push(`- ${getBulletText(b)}`));
        lines.push('');
      }
      if (Array.isArray(s.elements) && s.elements.length) {
        const elTexts = s.elements.map((el) => stripHtml(el.text)).filter(Boolean);
        if (elTexts.length) {
          lines.push('**Anotaciones / Objetos en lámina:**');
          elTexts.forEach((t) => lines.push(`- ${t}`));
          lines.push('');
        }
      }
      const twoCol = s.layout === 'two-column' ? getTwoColumnData(s, s.bullets || []) : null;
      if (twoCol && (s.left || s.leftColumn || s.columns)) {
        if (twoCol.leftHeading) lines.push(`**${twoCol.leftHeading}**`);
        twoCol.leftBullets.forEach((b) => lines.push(`- ${getBulletText(b)}`));
        if (twoCol.rightHeading) lines.push('', `**${twoCol.rightHeading}**`);
        twoCol.rightBullets.forEach((b) => lines.push(`- ${getBulletText(b)}`));
        lines.push('');
      }
      const preList = Array.isArray(s.preconditions)
        ? s.preconditions
        : Array.isArray(s.tools)
        ? s.tools
        : [];
      if (preList.length) {
        lines.push('**Condiciones previas / Equipos:**');
        preList.forEach((p) => lines.push(`- ${getBulletText(p)}`));
        lines.push('');
      }
      const wiringExtras = getWiringExtraBullets(s);
      if (wiringExtras.length) {
        wiringExtras.forEach((w) => lines.push(`- ${w}`));
        lines.push('');
      }
      if (Array.isArray(s.practices) && s.practices.length) {
        s.practices.forEach((p) =>
          lines.push(`- **[${p.standard || p.category}] ${p.title}**: ${p.description}`)
        );
        lines.push('');
      }
      if (Array.isArray(s.cards) && s.cards.length) {
        s.cards.forEach((c, ci) => {
          const cf = getCard(c, ci);
          lines.push(`- **${cf.tag ? `[${cf.tag}] ` : ''}${cf.title}**: ${cf.body}`);
          cf.items.forEach((it) => lines.push(`  - ${it}`));
        });
        lines.push('');
      }
      if (Array.isArray(s.steps) && s.steps.length) {
        s.steps.forEach((st, si) => {
          const sf = getStep(st, si);
          lines.push(`${sf.step}. **${sf.title}**: ${sf.detail}`);
        });
        lines.push('');
      }
      const co = getCallout(s);
      if (co) {
        lines.push(`> **${co.title}**: ${co.text}`, '');
      }
      if (s.image?.src) {
        lines.push(`- Figura: \`${s.image.src}\`${s.image.caption ? ` — ${s.image.caption}` : ''}`);
      }
      if (s.secondaryImage?.src) {
        lines.push(
          `- Figura secundaria: \`${s.secondaryImage.src}\`${
            s.secondaryImage.caption ? ` — ${s.secondaryImage.caption}` : ''
          }`
        );
      }
      const notes = s.speakerNotes || s.notes;
      if (notes) {
        lines.push('', `**Notas del ponente:** ${notes}`);
      }
      lines.push('');
    }
  }
  return lines.join('\n');
}
