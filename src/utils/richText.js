export const FONT_FAMILY_OPTIONS = [
  { label: 'Georama (Títulos)', value: "'Georama', system-ui, sans-serif" },
  { label: 'PT Sans (Cuerpo)', value: "'PT Sans', system-ui, sans-serif" },
  { label: 'Inter / System', value: "system-ui, -apple-system, 'Segoe UI', sans-serif" },
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Verdana', value: 'Verdana, Geneva, sans-serif' },
  { label: 'Trebuchet MS', value: "'Trebuchet MS', sans-serif" },
  { label: 'Georgia Serif', value: "Georgia, 'Times New Roman', serif" },
  { label: 'JetBrains Mono', value: "'JetBrains Mono', ui-monospace, monospace" },
];

export function hasRichHtml(str) {
  return Boolean(str && /<\/?(span|b|strong|i|em|u|br|font)\b/i.test(String(str)));
}

export function stripRichHtml(str) {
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

const ALLOWED_STYLE_PROPS = new Set([
  'font-family',
  'font-size',
  'color',
  'background-color',
  'font-weight',
  'font-style',
  'text-decoration',
  'text-decoration-line',
]);

const ALLOWED_INLINE_TAGS = new Set(['SPAN', 'B', 'STRONG', 'I', 'EM', 'U', 'BR']);

function sanitizeSpanStyle(el) {
  const cleaned = [];
  for (let i = 0; i < el.style.length; i += 1) {
    const prop = el.style[i].toLowerCase();
    if (ALLOWED_STYLE_PROPS.has(prop)) {
      const val = el.style.getPropertyValue(prop);
      if (val) {
        cleaned.push(`${prop}: ${val}`);
      }
    }
  }
  return cleaned.join('; ');
}

export function sanitizeRichHtml(html) {
  const raw = String(html ?? '');
  if (typeof document === 'undefined') return raw;
  if (!raw) return '';

  // Fast path: plain text with no angle brackets stays plain text
  if (!raw.includes('<') && !raw.includes('&')) {
    return raw;
  }

  const src = document.createElement('div');
  src.innerHTML = raw;

  const out = document.createElement('div');

  const walk = (node, targetParent) => {
    if (!node) return;
    if (node.nodeType === Node.TEXT_NODE) {
      targetParent.appendChild(document.createTextNode(node.nodeValue || ''));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const tag = node.tagName.toUpperCase();

    if (tag === 'BR') {
      targetParent.appendChild(document.createElement('br'));
      return;
    }

    if (tag === 'DIV' || tag === 'P') {
      if (targetParent.childNodes.length > 0) {
        const last = targetParent.lastChild;
        if (!(last?.nodeType === Node.ELEMENT_NODE && last.tagName === 'BR')) {
          targetParent.appendChild(document.createElement('br'));
        }
      }
      Array.from(node.childNodes).forEach((ch) => walk(ch, targetParent));
      return;
    }

    if (tag === 'FONT') {
      const span = document.createElement('span');
      const color = node.getAttribute('color');
      const face = node.getAttribute('face');
      if (color) span.style.color = color;
      if (face) span.style.fontFamily = face;
      Array.from(node.childNodes).forEach((ch) => walk(ch, span));
      if (span.getAttribute('style')) {
        targetParent.appendChild(span);
      } else {
        while (span.firstChild) targetParent.appendChild(span.firstChild);
      }
      return;
    }

    if (ALLOWED_INLINE_TAGS.has(tag)) {
      if (tag === 'SPAN') {
        const safeStyle = sanitizeSpanStyle(node);
        if (!safeStyle) {
          Array.from(node.childNodes).forEach((ch) => walk(ch, targetParent));
          return;
        }
        const span = document.createElement('span');
        span.setAttribute('style', safeStyle);
        Array.from(node.childNodes).forEach((ch) => walk(ch, span));
        if (span.childNodes.length > 0) {
          targetParent.appendChild(span);
        }
        return;
      }

      const cloneEl = document.createElement(tag.toLowerCase());
      Array.from(node.childNodes).forEach((ch) => walk(ch, cloneEl));
      if (cloneEl.childNodes.length > 0) {
        targetParent.appendChild(cloneEl);
      }
      return;
    }

    // Any other tag: unwrap children inline
    Array.from(node.childNodes).forEach((ch) => walk(ch, targetParent));
  };

  Array.from(src.childNodes).forEach((ch) => walk(ch, out));

  // If no element nodes remain at all, return plain text so JSON stays clean
  const hasFormattingTags = Boolean(
    out.querySelector('span, b, strong, i, em, u, br')
  );
  if (!hasFormattingTags) {
    return out.textContent || '';
  }

  return out.innerHTML;
}

// =========================================================
// REGISTRY & ACTIVE SELECTION STATE
// =========================================================

const editorRegistry = new WeakMap();
let activeSelectionState = null;
const selectionListeners = new Set();

export function registerRichEditor(el, onCommit) {
  if (!el || typeof onCommit !== 'function') return;
  editorRegistry.set(el, onCommit);
}

export function unregisterRichEditor(el) {
  if (!el) return;
  editorRegistry.delete(el);
  if (activeSelectionState?.el === el) {
    setActiveRichSelection(null);
  }
}

export function findRegisteredRichEditor(node) {
  let curr = node;
  while (curr) {
    if (curr.nodeType === Node.ELEMENT_NODE && editorRegistry.has(curr)) {
      return { el: curr, onCommit: editorRegistry.get(curr) };
    }
    curr = curr.parentNode;
  }
  return null;
}

export function getActiveRichSelection() {
  return activeSelectionState;
}

export function setActiveRichSelection(info) {
  activeSelectionState = info;
  selectionListeners.forEach((fn) => {
    try {
      fn(info);
    } catch {
      // ignore listener errors
    }
  });
}

export function subscribeRichSelection(listener) {
  if (typeof listener !== 'function') return () => {};
  selectionListeners.add(listener);
  listener(activeSelectionState);
  return () => selectionListeners.delete(listener);
}

export function readSelectionMetrics(range, fallbackEl) {
  if (!range && !fallbackEl) {
    return {
      fontSize: 24,
      fontFamily: FONT_FAMILY_OPTIONS[1].value,
      color: '#040A5B',
      backgroundColor: 'transparent',
      isBold: false,
      isItalic: false,
      isUnderline: false,
    };
  }

  let startNode = range?.startContainer || fallbackEl;
  if (startNode && startNode.nodeType !== Node.ELEMENT_NODE) {
    startNode = startNode.parentElement;
  }
  const target = startNode || fallbackEl;
  const cs = window.getComputedStyle(target);
  const fontSize = Math.round(parseFloat(cs.fontSize) || 24);
  const fontWeightNum = parseInt(cs.fontWeight, 10);
  const isBold =
    cs.fontWeight === 'bold' || (!Number.isNaN(fontWeightNum) && fontWeightNum >= 600);
  const isItalic = cs.fontStyle === 'italic';
  const dec = (cs.textDecorationLine || cs.textDecoration || '').toLowerCase();
  const isUnderline = dec.includes('underline');

  return {
    fontSize,
    fontFamily: cs.fontFamily || FONT_FAMILY_OPTIONS[1].value,
    color: rgbToHex(cs.color) || '#040A5B',
    backgroundColor: cs.backgroundColor || 'transparent',
    isBold,
    isItalic,
    isUnderline,
  };
}

function rgbToHex(rgb) {
  if (!rgb) return null;
  if (rgb.startsWith('#')) return rgb;
  const m = rgb.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!m) return null;
  const toHex = (n) => Number(n).toString(16).padStart(2, '0');
  return `#${toHex(m[1])}${toHex(m[2])}${toHex(m[3])}`.toUpperCase();
}

export function applyStyleToSelection(targetEl, savedRange, stylePatch = {}) {
  if (!targetEl || !savedRange) return null;

  const sel = window.getSelection();
  let range = savedRange;

  if (
    !targetEl.contains(range.commonAncestorContainer) &&
    range.commonAncestorContainer !== targetEl
  ) {
    return null;
  }

  if (range.collapsed) return null;

  // Compute current selection metrics BEFORE extracting contents
  const metrics = readSelectionMetrics(range, targetEl);

  const propsToClear = [];
  const nextStyles = {};

  if (typeof stylePatch.fontSizeDelta === 'number') {
    const targetPx = Math.max(
      10,
      Math.min(140, Math.round(metrics.fontSize + stylePatch.fontSizeDelta))
    );
    nextStyles.fontSize = `${targetPx}px`;
    propsToClear.push('font-size');
  } else if (stylePatch.fontSize !== undefined) {
    const targetPx = Math.max(10, Math.min(140, Math.round(Number(stylePatch.fontSize) || 24)));
    nextStyles.fontSize = `${targetPx}px`;
    propsToClear.push('font-size');
  }

  if (stylePatch.fontFamily !== undefined) {
    nextStyles.fontFamily = stylePatch.fontFamily;
    propsToClear.push('font-family');
  }

  if (stylePatch.color !== undefined) {
    nextStyles.color = stylePatch.color;
    propsToClear.push('color');
  }

  if (stylePatch.backgroundColor !== undefined) {
    nextStyles.backgroundColor = stylePatch.backgroundColor;
    propsToClear.push('background-color');
  }

  if (stylePatch.toggleBold) {
    nextStyles.fontWeight = metrics.isBold ? '400' : '800';
    propsToClear.push('font-weight');
  } else if (stylePatch.fontWeight !== undefined) {
    nextStyles.fontWeight = String(stylePatch.fontWeight);
    propsToClear.push('font-weight');
  }

  if (stylePatch.toggleItalic) {
    nextStyles.fontStyle = metrics.isItalic ? 'normal' : 'italic';
    propsToClear.push('font-style');
  } else if (stylePatch.fontStyle !== undefined) {
    nextStyles.fontStyle = stylePatch.fontStyle;
    propsToClear.push('font-style');
  }

  if (stylePatch.toggleUnderline) {
    nextStyles.textDecoration = metrics.isUnderline ? 'none' : 'underline';
    propsToClear.push('text-decoration', 'text-decoration-line');
  } else if (stylePatch.textDecoration !== undefined) {
    nextStyles.textDecoration = stylePatch.textDecoration;
    propsToClear.push('text-decoration', 'text-decoration-line');
  }

  const frag = range.extractContents();

  if (stylePatch.clearFormat) {
    const textNode = document.createTextNode(frag.textContent || '');
    range.insertNode(textNode);
    const newRange = document.createRange();
    newRange.selectNodeContents(textNode);
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(newRange);
    }
    const cleanHtml = sanitizeRichHtml(targetEl.innerHTML);
    const updatedMetrics = readSelectionMetrics(newRange, targetEl);
    const onCommit = editorRegistry.get(targetEl) || activeSelectionState?.onCommit;
    setActiveRichSelection({
      el: targetEl,
      range: newRange.cloneRange(),
      rect: newRange.getBoundingClientRect(),
      ...updatedMetrics,
      onCommit,
    });
    return { html: cleanHtml, range: newRange };
  }

  // Strip overridden inline props from nested spans inside fragment
  if (propsToClear.length > 0 && frag.querySelectorAll) {
    frag.querySelectorAll('span').forEach((innerSpan) => {
      propsToClear.forEach((p) => innerSpan.style.removeProperty(p));
    });
    if (stylePatch.toggleBold && metrics.isBold) {
      frag.querySelectorAll('b, strong').forEach((bEl) => {
        bEl.style.fontWeight = '400';
      });
    }
    if (stylePatch.toggleItalic && metrics.isItalic) {
      frag.querySelectorAll('i, em').forEach((iEl) => {
        iEl.style.fontStyle = 'normal';
      });
    }
    if (stylePatch.toggleUnderline && metrics.isUnderline) {
      frag.querySelectorAll('u').forEach((uEl) => {
        uEl.style.textDecoration = 'none';
      });
    }
  }

  const wrapper = document.createElement('span');
  Object.entries(nextStyles).forEach(([k, v]) => {
    if (v !== undefined && v !== null) {
      wrapper.style[k] = v;
    }
  });
  wrapper.appendChild(frag);
  range.insertNode(wrapper);

  const newRange = document.createRange();
  newRange.selectNodeContents(wrapper);
  if (sel) {
    sel.removeAllRanges();
    sel.addRange(newRange);
  }

  const cleanHtml = sanitizeRichHtml(targetEl.innerHTML);
  const updatedMetrics = readSelectionMetrics(newRange, targetEl);
  const onCommit = editorRegistry.get(targetEl) || activeSelectionState?.onCommit;

  setActiveRichSelection({
    el: targetEl,
    range: newRange.cloneRange(),
    rect: newRange.getBoundingClientRect(),
    ...updatedMetrics,
    onCommit,
  });

  return { html: cleanHtml, range: newRange };
}
