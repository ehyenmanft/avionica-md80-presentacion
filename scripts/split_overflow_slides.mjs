import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SLIDES_DIR = path.join(ROOT, 'src', 'data', 'slides');
const MODULE_ORDER = ['intro', 'ata31', 'ata23', 'ata34', 'ata22', 'cierre'];

function splitHalf(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return [[], []];
  const mid = Math.ceil(arr.length / 2);
  return [arr.slice(0, mid), arr.slice(mid)];
}

function buildMetaBase(slide) {
  const base = {
    id: slide.id,
    layout: slide.layout,
    title: slide.title,
  };
  if (slide.subtitle) base.subtitle = slide.subtitle;
  for (const k of ['badge', 'kicker', 'ataRef', 'objective', 'speakerNotes', 'notes', 'style', 'hours']) {
    if (slide[k] !== undefined) base[k] = slide[k];
  }
  return base;
}

function copyCallouts(src, dest) {
  for (const k of ['callout', 'caution', 'safetyNote', 'footerNote']) {
    if (src[k] !== undefined) dest[k] = src[k];
  }
}

function hasAnyBodyContent(s) {
  const arrays = [
    s.bullets,
    s.cards,
    s.practices,
    s.steps,
    s.buses,
    s.logicPoints,
    s.signals,
    s.circuits,
    s.troubleshootingTips,
  ];
  if (arrays.some((a) => Array.isArray(a) && a.length > 0)) return true;
  if (s.callout || s.caution || s.safetyNote || s.footerNote) return true;
  if (s.left || s.right || s.leftColumn || s.rightColumn || (Array.isArray(s.columns) && s.columns.length > 0)) return true;
  return false;
}

function splitDualImageSlide(slide) {
  const base1 = buildMetaBase(slide);
  const base2 = buildMetaBase(slide);
  base2.id = `${slide.id}-cont`;
  base2.title = `${slide.title} (Cont.)`;

  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const cards = Array.isArray(slide.cards) ? slide.cards : [];
  const steps = Array.isArray(slide.steps) ? slide.steps : [];
  const practices = Array.isArray(slide.practices) ? slide.practices : [];

  switch (slide.layout) {
    case 'split-image': {
      const [b1, b2] = splitHalf(bullets);
      base1.bullets = b1;
      base1.image = { ...slide.image };

      base2.bullets = b2;
      if (cards.length > 0) base2.cards = cards;
      copyCallouts(slide, base2);
      base2.image = { ...slide.secondaryImage };
      break;
    }

    case 'two-column': {
      const leftObj = slide.left || slide.leftColumn || slide.columns?.[0] || null;
      const rightObj = slide.right || slide.rightColumn || slide.columns?.[1] || null;
      base1.layout = 'split-image';
      base2.layout = 'split-image';

      if (leftObj && rightObj) {
        const leftHeading = leftObj.heading || leftObj.title || '';
        const rightHeading = rightObj.heading || rightObj.title || '';
        if (leftHeading) base1.subtitle = leftHeading;
        base1.bullets = Array.isArray(leftObj.bullets) ? leftObj.bullets : [];
        base1.image = { ...slide.image };

        base2.subtitle = rightHeading || slide.secondaryImage?.caption || slide.subtitle || '';
        base2.bullets = [
          ...(Array.isArray(rightObj.bullets) ? rightObj.bullets : []),
          ...bullets,
        ];
        if (cards.length > 0) base2.cards = cards;
        copyCallouts(slide, base2);
        base2.image = { ...slide.secondaryImage };
      } else {
        const [b1, b2] = splitHalf(bullets);
        base1.bullets = b1;
        base1.image = { ...slide.image };

        base2.bullets = b2;
        if (cards.length > 0) base2.cards = cards;
        copyCallouts(slide, base2);
        base2.image = { ...slide.secondaryImage };
      }
      break;
    }

    case 'grid-cards': {
      const [c1, c2] = splitHalf(cards);
      base1.cards = c1;
      base1.image = { ...slide.image };

      base2.cards = c2;
      if (bullets.length > 0) base2.bullets = bullets;
      copyCallouts(slide, base2);
      base2.image = { ...slide.secondaryImage };
      break;
    }

    case 'best-practices': {
      if (practices.length > 0) {
        const [p1, p2] = splitHalf(practices);
        base1.practices = p1;
        base2.practices = p2;
      } else {
        const [c1, c2] = splitHalf(cards);
        base1.cards = c1;
        base2.cards = c2;
      }
      base1.image = { ...slide.image };

      if (bullets.length > 0) base2.bullets = bullets;
      copyCallouts(slide, base2);
      base2.image = { ...slide.secondaryImage };
      break;
    }

    case 'bite-procedure': {
      const [st1, st2] = splitHalf(steps);
      if (Array.isArray(slide.preconditions)) base1.preconditions = slide.preconditions;
      if (Array.isArray(slide.tools)) base1.tools = slide.tools;
      base1.steps = st1;
      base1.image = { ...slide.image };

      base2.steps = st2;
      if (bullets.length > 0) base2.bullets = bullets;
      copyCallouts(slide, base2);
      base2.image = { ...slide.secondaryImage };
      break;
    }

    case 'wiring-diagram': {
      const [c1, c2] = splitHalf(cards);
      const [b1, b2] = splitHalf(bullets);
      const [bus1, bus2] = splitHalf(slide.buses);
      const [lp1, lp2] = splitHalf(slide.logicPoints);
      const [sig1, sig2] = splitHalf(slide.signals);
      const [cir1, cir2] = splitHalf(slide.circuits);

      if (c1.length) base1.cards = c1;
      if (b1.length) base1.bullets = b1;
      if (bus1.length) base1.buses = bus1;
      if (lp1.length) base1.logicPoints = lp1;
      if (sig1.length) base1.signals = sig1;
      if (cir1.length) base1.circuits = cir1;
      base1.image = { ...slide.image };

      if (c2.length) base2.cards = c2;
      if (b2.length) base2.bullets = b2;
      if (bus2.length) base2.buses = bus2;
      if (lp2.length) base2.logicPoints = lp2;
      if (sig2.length) base2.signals = sig2;
      if (cir2.length) base2.circuits = cir2;
      if (Array.isArray(slide.troubleshootingTips) && slide.troubleshootingTips.length > 0) {
        base2.troubleshootingTips = slide.troubleshootingTips;
      }
      copyCallouts(slide, base2);
      base2.image = { ...slide.secondaryImage };
      break;
    }

    default: {
      const [b1, b2] = splitHalf(bullets);
      base1.bullets = b1;
      base1.image = { ...slide.image };

      base2.bullets = b2;
      copyCallouts(slide, base2);
      base2.image = { ...slide.secondaryImage };
      break;
    }
  }

  // Fallback so neither slide ends up visually blank in its text area
  if (!hasAnyBodyContent(base2)) {
    const fallbackNote =
      slide.secondaryImage?.caption ||
      slide.subtitle ||
      `Continuación visual del sistema: ${slide.title}`;
    base2.bullets = [fallbackNote];
  }
  if (!hasAnyBodyContent(base1)) {
    const fallbackNote =
      slide.image?.caption ||
      slide.subtitle ||
      `Referencia técnica: ${slide.title}`;
    base1.bullets = [fallbackNote];
  }

  return [base1, base2];
}

let splitCount = 0;
let totalBefore = 0;
let totalAfter = 0;

for (const modId of MODULE_ORDER) {
  const filePath = path.join(SLIDES_DIR, `${modId}.json`);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const origSlides = Array.isArray(data.slides) ? data.slides : [];
  totalBefore += origSlides.length;

  const nextSlides = [];
  let modSplit = 0;

  for (const slide of origSlides) {
    const hasBoth = Boolean(slide?.image?.src && slide?.secondaryImage?.src);
    if (hasBoth) {
      const [s1, s2] = splitDualImageSlide(slide);
      nextSlides.push(s1, s2);
      modSplit++;
      splitCount++;
    } else {
      nextSlides.push(slide);
    }
  }

  data.slides = nextSlides;
  totalAfter += nextSlides.length;

  if (modSplit > 0) {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  }
  console.log(`[${modId}] before=${origSlides.length}, split=${modSplit}, after=${nextSlides.length}`);
}

console.log(`Done. Split ${splitCount} dual-image slides (${totalBefore} -> ${totalAfter} total slides).`);
