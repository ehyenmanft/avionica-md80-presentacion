import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bold, Highlighter, Italic, RemoveFormatting, Underline } from 'lucide-react';
import {
  FONT_FAMILY_OPTIONS,
  applyStyleToSelection,
  findRegisteredRichEditor,
  readSelectionMetrics,
  setActiveRichSelection,
  subscribeRichSelection,
} from '../utils/richText.js';

const QUICK_TEXT_COLORS = [
  '#040A5B',
  '#0072CE',
  '#FFFFFF',
  '#DC2626',
  '#D97706',
  '#059669',
];

function matchFontValue(computedFont = '') {
  const lower = String(computedFont).toLowerCase();
  const found = FONT_FAMILY_OPTIONS.find((opt) => {
    const primary = opt.value.split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
    return lower.includes(primary);
  });
  return found ? found.value : FONT_FAMILY_OPTIONS[1].value;
}

export default function RichTextToolbar({ enabled = false }) {
  const [active, setActive] = useState(null);

  useEffect(() => {
    return subscribeRichSelection(setActive);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setActiveRichSelection(null);
      return undefined;
    }

    const syncSelection = () => {
      const activeElem = document.activeElement;
      if (activeElem?.closest?.('.rich-text-floating-bar, .editor-ribbon')) {
        return;
      }

      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
        if (!activeElem?.closest?.('[contenteditable="true"]')) {
          return;
        }
        setActiveRichSelection(null);
        return;
      }

      const range = sel.getRangeAt(0);
      const selectedStr = range.toString();
      if (!selectedStr || selectedStr.length === 0) {
        setActiveRichSelection(null);
        return;
      }

      const found = findRegisteredRichEditor(range.commonAncestorContainer);
      if (!found) {
        setActiveRichSelection(null);
        return;
      }

      const rect = range.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) return;

      const metrics = readSelectionMetrics(range, found.el);
      setActiveRichSelection({
        el: found.el,
        range: range.cloneRange(),
        rect,
        ...metrics,
        onCommit: found.onCommit,
      });
    };

    const handlePointerDownOutside = (e) => {
      const target = e.target;
      if (
        target?.closest?.('.rich-text-floating-bar, .editor-ribbon, [contenteditable="true"]')
      ) {
        return;
      }
      setActiveRichSelection(null);
    };

    document.addEventListener('selectionchange', syncSelection);
    document.addEventListener('mouseup', syncSelection);
    document.addEventListener('keyup', syncSelection);
    document.addEventListener('pointerdown', handlePointerDownOutside);

    return () => {
      document.removeEventListener('selectionchange', syncSelection);
      document.removeEventListener('mouseup', syncSelection);
      document.removeEventListener('keyup', syncSelection);
      document.removeEventListener('pointerdown', handlePointerDownOutside);
    };
  }, [enabled]);

  if (!enabled || !active || !active.rect) return null;

  const barWidth = 560;
  const barHeight = 46;
  const margin = 10;

  let left = active.rect.left + active.rect.width / 2 - barWidth / 2;
  left = Math.max(margin, Math.min(window.innerWidth - barWidth - margin, left));

  let top = active.rect.top - barHeight - 10;
  if (top < margin) {
    top = Math.min(window.innerHeight - barHeight - margin, active.rect.bottom + 10);
  }

  const applyFormat = (patch) => {
    const res = applyStyleToSelection(active.el, active.range, patch);
    if (res && typeof active.onCommit === 'function') {
      active.onCommit(res.html);
    }
  };

  const currentFontVal = matchFontValue(active.fontFamily);

  return createPortal(
    <div
      className="rich-text-floating-bar no-print"
      style={{ top: `${Math.round(top)}px`, left: `${Math.round(left)}px` }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <select
        className="rtf-select"
        value={currentFontVal}
        title="Fuente del texto seleccionado"
        onChange={(e) => applyFormat({ fontFamily: e.target.value })}
      >
        {FONT_FAMILY_OPTIONS.map((opt) => (
          <option key={opt.label} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      <div className="rtf-sep" />

      <button
        type="button"
        className="rtf-btn"
        title="Reducir tamaño (-2px)"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => applyFormat({ fontSizeDelta: -2 })}
      >
        A-
      </button>
      <span className="rtf-size-readout" title="Tamaño actual">
        {active.fontSize}px
      </span>
      <button
        type="button"
        className="rtf-btn"
        title="Aumentar tamaño (+2px)"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => applyFormat({ fontSizeDelta: 2 })}
      >
        A+
      </button>

      <div className="rtf-sep" />

      <button
        type="button"
        className={`rtf-btn ${active.isBold ? 'active' : ''}`}
        title="Negrita"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => applyFormat({ toggleBold: true })}
      >
        <Bold size={13} />
      </button>
      <button
        type="button"
        className={`rtf-btn ${active.isItalic ? 'active' : ''}`}
        title="Cursiva"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => applyFormat({ toggleItalic: true })}
      >
        <Italic size={13} />
      </button>
      <button
        type="button"
        className={`rtf-btn ${active.isUnderline ? 'active' : ''}`}
        title="Subrayado"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => applyFormat({ toggleUnderline: true })}
      >
        <Underline size={13} />
      </button>

      <div className="rtf-sep" />

      <label className="rtf-color-label" title="Color de texto">
        <span>A</span>
        <input
          type="color"
          value={active.color || '#040A5B'}
          onChange={(e) => applyFormat({ color: e.target.value })}
        />
      </label>

      {QUICK_TEXT_COLORS.map((hex) => (
        <button
          key={hex}
          type="button"
          className="rtf-swatch"
          style={{ background: hex }}
          title={`Color ${hex}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => applyFormat({ color: hex })}
        />
      ))}

      <div className="rtf-sep" />

      <label className="rtf-color-label rtf-hl-label" title="Resaltador (color de fondo)">
        <Highlighter size={12} />
        <input
          type="color"
          defaultValue="#FEF08A"
          onChange={(e) => applyFormat({ backgroundColor: e.target.value })}
        />
      </label>

      <button
        type="button"
        className="rtf-btn"
        title="Quitar resaltado"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => applyFormat({ backgroundColor: 'transparent' })}
      >
        ∅
      </button>

      <button
        type="button"
        className="rtf-btn"
        title="Limpiar formato de la selección"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => applyFormat({ clearFormat: true })}
      >
        <RemoveFormatting size={13} />
      </button>
    </div>,
    document.body
  );
}
