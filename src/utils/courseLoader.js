export const MODULE_ORDER = ['intro', 'ata31', 'ata23', 'ata34', 'ata22', 'cierre'];

export const LAYOUT_OPTIONS = [
  { value: 'cover', label: 'Portada Principal (cover)' },
  { value: 'bio', label: 'Biografía Instructor (bio)' },
  { value: 'best-practices', label: 'Buenas Prácticas / EWIS (best-practices)' },
  { value: 'section-cover', label: 'Portada de Módulo ATA (section-cover)' },
  { value: 'split-image', label: 'Texto + Imagen (split-image)' },
  { value: 'two-column', label: 'Dos Columnas (two-column)' },
  { value: 'grid-cards', label: 'Cuadrícula de Tarjetas (grid-cards)' },
  { value: 'bite-procedure', label: 'Procedimiento BITE (bite-procedure)' },
  { value: 'wiring-diagram', label: 'Diagrama WDM / SSM (wiring-diagram)' },
];

export const MODULE_DEFAULTS = {
  intro: {
    moduleId: 'intro',
    moduleCode: 'INTRO',
    moduleTitle: 'Introducción, Perfil & Buenas Prácticas',
    hours: 3,
  },
  ata31: {
    moduleId: 'ata31',
    moduleCode: 'ATA 31',
    moduleTitle: 'Sistemas de Indicación y Registro',
    hours: 9,
  },
  ata23: {
    moduleId: 'ata23',
    moduleCode: 'ATA 23',
    moduleTitle: 'Sistemas de Comunicaciones',
    hours: 8,
  },
  ata34: {
    moduleId: 'ata34',
    moduleCode: 'ATA 34',
    moduleTitle: 'Sistemas de Navegación',
    hours: 10,
  },
  ata22: {
    moduleId: 'ata22',
    moduleCode: 'ATA 22',
    moduleTitle: 'Vuelo Automático (DFGS)',
    hours: 9,
  },
  cierre: {
    moduleId: 'cierre',
    moduleCode: 'CIERRE',
    moduleTitle: 'Síntesis, Evaluación y Clausura',
    hours: 1,
  },
};

export function buildOrderedModules(globModules) {
  const byId = {};

  for (const [filePath, modExport] of Object.entries(globModules || {})) {
    const raw = modExport?.default || modExport;
    if (!raw || typeof raw !== 'object') continue;
    const match = filePath.match(/\/([^/]+)\.json$/);
    const inferredId = raw.moduleId || (match ? match[1] : null);
    if (inferredId && MODULE_ORDER.includes(inferredId)) {
      const defaults = MODULE_DEFAULTS[inferredId];
      byId[inferredId] = {
        ...defaults,
        ...raw,
        moduleId: inferredId,
        moduleCode: raw.moduleCode || defaults.moduleCode,
        moduleTitle: raw.moduleTitle || raw.title || defaults.moduleTitle,
        hours: typeof raw.hours === 'number' ? raw.hours : defaults.hours,
        slides: Array.isArray(raw.slides) ? raw.slides : [],
      };
    }
  }

  return MODULE_ORDER.map((id) => {
    if (byId[id]) return byId[id];
    return {
      ...MODULE_DEFAULTS[id],
      slides: [],
    };
  });
}

export function createNewSlide(moduleId, indexHint = 1) {
  const defaults = MODULE_DEFAULTS[moduleId] || MODULE_DEFAULTS.intro;
  const uid = `${moduleId}-custom-${Date.now().toString(36)}-${indexHint}`;
  return {
    id: uid,
    layout: 'split-image',
    badge: `${defaults.moduleCode} · TÉCNICO`,
    title: 'Nueva lámina técnica MD-80',
    subtitle: 'Subtítulo o referencia AMM / WDM / SSM',
    bullets: [
      'Descripción funcional del componente o sistema',
      'Parámetros operacionales y buses ARINC 429 asociados',
      'Criterios de inspección y prueba en línea',
    ],
    cards: [],
    steps: [],
    callout: {
      type: 'info',
      title: 'Referencia de Mantenimiento',
      text: 'Verificar aislamiento de circuitos y compatibilidad de P/N antes de energizar.',
    },
    image: null,
    speakerNotes: '',
  };
}

export function getSlideBadge(slide) {
  if (!slide) return '';
  return slide.badge || slide.kicker || slide.ataRef || '';
}

export function getSlideNotes(slide) {
  if (!slide) return '';
  return slide.speakerNotes || slide.notes || '';
}

export function getBulletText(bullet) {
  if (typeof bullet === 'string') return bullet;
  if (bullet && typeof bullet === 'object') {
    const head = bullet.label || bullet.title;
    const tail = bullet.detail || bullet.text || bullet.description;
    if (head && tail) return `${head}: ${tail}`;
    return tail || head || '';
  }
  return '';
}

export function normalizeCallout(callout, fallbackTitle = 'Nota Técnica', fallbackType = 'info') {
  if (!callout) return null;
  if (typeof callout === 'string') {
    return { type: fallbackType, title: fallbackTitle, text: callout };
  }
  if (typeof callout === 'object') {
    const text = callout.text || callout.body || callout.detail || '';
    const title = callout.title || fallbackTitle;
    if (!text && !callout.title) return null;
    return {
      type: callout.type || fallbackType,
      title,
      text,
    };
  }
  return null;
}

export function getSlideCallout(slide) {
  if (!slide) return null;
  if (slide.callout) return normalizeCallout(slide.callout, 'Nota Técnica', 'info');
  if (slide.caution) return normalizeCallout(slide.caution, 'Precaución AMM / BITE', 'warning');
  if (slide.safetyNote) return normalizeCallout(slide.safetyNote, 'Seguridad / ESD', 'warning');
  if (slide.footerNote) return normalizeCallout(slide.footerNote, 'Evaluación y Seguimiento', 'info');
  return null;
}

export function getCardFields(card, index = 0) {
  if (!card || typeof card !== 'object') {
    return { tag: `ITEM ${index + 1}`, title: String(card || ''), body: '', items: [] };
  }
  const rawList = Array.isArray(card.items)
    ? card.items
    : Array.isArray(card.bullets)
    ? card.bullets
    : [];
  const items = rawList.map(getBulletText).filter(Boolean);
  return {
    tag: card.tag || card.badge || card.standard || card.category || card.code || '',
    title: card.title || card.name || card.label || '',
    body:
      card.body ||
      card.description ||
      card.detail ||
      card.text ||
      card.subtitle ||
      '',
    items,
  };
}

export function resolveAssetUrl(src) {
  if (!src || typeof src !== 'string') return '';
  if (/^(https?:|data:|blob:)/i.test(src)) return src;
  const base =
    typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : '/';
  const normBase = base.endsWith('/') ? base : `${base}/`;
  if (src.startsWith('/assets/')) {
    return `${normBase}${src.slice(1)}`;
  }
  return src;
}

export function getStepFields(stepItem, index = 0) {
  if (!stepItem || typeof stepItem !== 'object') {
    return { step: String(index + 1).padStart(2, '0'), title: String(stepItem || ''), detail: '' };
  }
  const title = stepItem.title || stepItem.action || '';
  let detail =
    stepItem.detail ||
    stepItem.body ||
    stepItem.description ||
    stepItem.text ||
    '';
  if (!detail) {
    if (stepItem.title && stepItem.action && stepItem.expected) {
      detail = `${stepItem.action} — Esperado: ${stepItem.expected}`;
    } else if (stepItem.title && stepItem.action) {
      detail = stepItem.action;
    } else {
      detail = stepItem.expected || '';
    }
  }
  return {
    step: String(stepItem.step ?? stepItem.number ?? index + 1).padStart(2, '0'),
    title,
    detail,
  };
}
