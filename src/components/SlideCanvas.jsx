import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Cpu,
  GraduationCap,
  Image as ImageIcon,
  Plane,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import {
  getBulletText,
  getCardFields,
  getSlideBadge,
  getSlideCallout,
  getStepFields,
  resolveAssetUrl,
} from '../utils/courseLoader.js';
import {
  hasRichHtml,
  registerRichEditor,
  sanitizeRichHtml,
  unregisterRichEditor,
} from '../utils/richText.js';

const BASE_W = 1920;
const BASE_H = 1080;

const BACKGROUND_PRESETS = {
  white: '#FFFFFF',
  soft: 'linear-gradient(180deg, #FFFFFF 0%, #EDF2F9 100%)',
  sky: 'linear-gradient(135deg, #F5F9FF 0%, #CFDEFF 100%)',
  navy: 'linear-gradient(135deg, #040A5B 0%, #001E50 55%, #0072CE 100%)',
  midnight: 'linear-gradient(160deg, #020636 0%, #040A5B 60%, #005A9E 100%)',
};

const PADDING_MAP = {
  compact: '34px 52px 20px 52px',
  normal: '52px 76px 26px 76px',
  spacious: '68px 96px 34px 96px',
};

function FreeRichEditor({
  initialHtml,
  fill,
  textColor,
  onLiveCommit,
  onFinish,
  onCancel,
}) {
  const editorRef = useRef(null);

  useEffect(() => {
    const node = editorRef.current;
    if (!node) return undefined;
    node.innerHTML = sanitizeRichHtml(initialHtml || '');
    registerRichEditor(node, (html) => onLiveCommit?.(html));
    node.focus();
    try {
      const range = document.createRange();
      range.selectNodeContents(node);
      range.collapse(false);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    } catch {
      // ignore caret placement errors
    }
    return () => unregisterRichEditor(node);
  }, []);

  return (
    <div
      ref={editorRef}
      contentEditable
      suppressContentEditableWarning
      className="free-richtext-editor"
      data-placeholder="Escribe aquí..."
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onInput={() => {
        const html = sanitizeRichHtml(editorRef.current?.innerHTML || '');
        onLiveCommit?.(html);
      }}
      onBlur={(e) => {
        if (e.relatedTarget?.closest?.('.rich-text-floating-bar, .editor-ribbon')) {
          return;
        }
        const html = sanitizeRichHtml(editorRef.current?.innerHTML || '');
        onFinish?.(html);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onCancel?.();
        } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.stopPropagation();
          const html = sanitizeRichHtml(editorRef.current?.innerHTML || '');
          onFinish?.(html);
        }
      }}
      style={{
        width: '100%',
        height: '100%',
        font: 'inherit',
        textAlign: 'inherit',
        textTransform: 'inherit',
        textDecoration: 'inherit',
        color: textColor || '#040A5B',
        background:
          fill && fill !== 'transparent'
            ? fill
            : 'rgba(255,255,255,0.92)',
        border: '2px dashed #0072CE',
        borderRadius: 6,
        padding: '2px 6px',
        outline: 'none',
        overflowY: 'auto',
        whiteSpace: 'pre-wrap',
      }}
    />
  );
}

function FreeElementsLayer({
  elements = [],
  scale = 1,
  editable = false,
  selectedElementId = null,
  autoEditElementId = null,
  snapToGrid = false,
  onSelectElement,
  onClearAutoEdit,
  onChangeElement,
  onDeleteElement,
}) {
  const [editingId, setEditingId] = useState(null);
  const [draftText, setDraftText] = useState('');

  useEffect(() => {
    if (!editable || !autoEditElementId) return;
    const target = (elements || []).find((item) => item.id === autoEditElementId);
    if (target) {
      setEditingId(target.id);
      setDraftText(target.text === 'Doble clic para editar texto' ? '' : target.text || '');
      onClearAutoEdit?.();
    }
  }, [editable, autoEditElementId, elements, onClearAutoEdit]);

  if (!Array.isArray(elements) || elements.length === 0) return null;

  const snapVal = (v) => (snapToGrid ? Math.round(v / 20) * 20 : Math.round(v));

  const startDrag = (e, el, mode) => {
    if (!editable || el.locked || editingId === el.id) return;
    e.stopPropagation();
    e.preventDefault();
    onSelectElement?.(el.id);

    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { x: el.x || 0, y: el.y || 0, w: el.w || 220, h: el.h || 80 };
    const safeScale = scale || 1;

    const onMove = (ev) => {
      const dx = (ev.clientX - startX) / safeScale;
      const dy = (ev.clientY - startY) / safeScale;
      if (mode === 'move') {
        onChangeElement?.(el.id, {
          x: Math.max(0, Math.min(BASE_W - 40, snapVal(orig.x + dx))),
          y: Math.max(0, Math.min(BASE_H - 40, snapVal(orig.y + dy))),
        });
      } else {
        onChangeElement?.(el.id, {
          w: Math.max(40, snapVal(orig.w + dx)),
          h: Math.max(24, snapVal(orig.h + dy)),
        });
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const sorted = [...elements].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

  return (
    <div className="slide-elements-layer">
      {sorted.map((el) => {
        const isSel = editable && selectedElementId === el.id;
        const isEditing = editable && editingId === el.id;
        const w = el.w || 240;
        const h = el.h || 90;
        const rot = el.rotation || 0;
        const opacity = el.opacity ?? 1;

        return (
          <div
            key={el.id}
            className={`canvas-el-item ${editable ? 'editable' : ''} ${isSel ? 'selected' : ''}`}
            style={{
              left: el.x || 0,
              top: el.y || 0,
              width: w,
              height: h,
              opacity,
              transform: rot ? `rotate(${rot}deg)` : undefined,
              zIndex: el.zIndex || 1,
            }}
            onPointerDown={(e) => startDrag(e, el, 'move')}
            onClick={(e) => {
              if (!editable) return;
              e.stopPropagation();
              onSelectElement?.(el.id);
            }}
            onDoubleClick={(e) => {
              if (!editable || el.locked) return;
              if (el.type === 'text' || el.type === 'badge' || el.type === 'rect' || el.type === 'circle') {
                e.stopPropagation();
                setEditingId(el.id);
                setDraftText(el.text || '');
              }
            }}
          >
            {isSel && (
              <div className="canvas-el-coords">
                {Math.round(el.x || 0)}, {Math.round(el.y || 0)} · {Math.round(w)}×{Math.round(h)}
                {el.locked ? ' 🔒' : ''}
              </div>
            )}

            {el.type === 'image' ? (
              <img
                src={resolveAssetUrl(el.src)}
                alt={el.text || 'Objeto imagen'}
                draggable={false}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: el.fit === 'cover' ? 'cover' : 'contain',
                  borderRadius: el.radius || 8,
                  border: el.strokeWidth ? `${el.strokeWidth}px solid ${el.stroke || '#0072CE'}` : undefined,
                  display: 'block',
                }}
              />
            ) : el.type === 'line' ? (
              <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
                <line
                  x1="0"
                  y1={h / 2}
                  x2={w}
                  y2={h / 2}
                  stroke={el.stroke || el.fill || '#0072CE'}
                  strokeWidth={Math.max(2, el.strokeWidth || 6)}
                  strokeLinecap="round"
                />
              </svg>
            ) : el.type === 'arrow' ? (
              <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
                <line
                  x1="4"
                  y1={h / 2}
                  x2={Math.max(12, w - 26)}
                  y2={h / 2}
                  stroke={el.stroke || el.fill || '#0072CE'}
                  strokeWidth={Math.max(2, el.strokeWidth || 6)}
                  strokeLinecap="round"
                />
                <polygon
                  points={`${Math.max(12, w - 28)},${Math.max(4, h / 2 - 14)} ${w - 2},${h / 2} ${Math.max(12, w - 28)},${Math.min(h - 4, h / 2 + 14)}`}
                  fill={el.stroke || el.fill || '#0072CE'}
                />
              </svg>
            ) : (
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  background:
                    el.type === 'text'
                      ? el.fill && el.fill !== 'transparent'
                        ? el.fill
                        : 'transparent'
                      : el.fill || '#CFDEFF',
                  border:
                    el.strokeWidth > 0
                      ? `${el.strokeWidth}px solid ${el.stroke || '#0072CE'}`
                      : undefined,
                  borderRadius: el.type === 'circle' ? '9999px' : el.radius ?? (el.type === 'badge' ? 999 : 12),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent:
                    el.textAlign === 'left'
                      ? 'flex-start'
                      : el.textAlign === 'right'
                      ? 'flex-end'
                      : 'center',
                  padding: '8px 14px',
                  color: el.textColor || '#040A5B',
                  fontSize: el.fontSize || 28,
                  fontWeight: el.fontWeight || 700,
                  fontStyle: el.fontStyle || 'normal',
                  textDecoration: el.textDecoration || 'none',
                  textTransform: el.textTransform || 'none',
                  fontFamily: el.fontFamily || 'var(--font-display)',
                  textAlign: el.textAlign || 'center',
                  overflow: 'hidden',
                  lineHeight: 1.25,
                }}
              >
                {isEditing ? (
                  <FreeRichEditor
                    initialHtml={draftText}
                    fill={el.fill}
                    textColor={el.textColor}
                    onLiveCommit={(html) => {
                      setDraftText(html);
                      onChangeElement?.(el.id, { text: html });
                    }}
                    onFinish={(html) => {
                      setEditingId(null);
                      const tmp = html.replace(/<[^>]+>/g, '').trim();
                      if (el.type === 'text' && !tmp) {
                        onDeleteElement?.(el.id);
                      } else {
                        onChangeElement?.(el.id, { text: html });
                      }
                    }}
                    onCancel={() => setEditingId(null)}
                  />
                ) : hasRichHtml(el.text) ? (
                  <span
                    style={{ whiteSpace: 'pre-wrap', width: '100%' }}
                    dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(el.text) }}
                  />
                ) : (
                  <span style={{ whiteSpace: 'pre-wrap', width: '100%' }}>
                    {el.text || ''}
                  </span>
                )}
              </div>
            )}

            {isSel && !el.locked && (
              <div
                className="canvas-el-resize"
                onPointerDown={(e) => startDrag(e, el, 'resize')}
                title="Arrastrar para redimensionar"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function MovableBlock({
  blockKey,
  label = 'Bloque',
  transform = null,
  editable = false,
  canMove = true,
  scale = 1,
  snapToGrid = false,
  selected = false,
  onSelect,
  onChange,
  onReset,
  className = '',
  style = {},
  children,
}) {
  const blockRef = useRef(null);
  const justDraggedRef = useRef(false);

  const dx = Number(transform?.dx) || 0;
  const dy = Number(transform?.dy) || 0;
  const w = Number(transform?.w) > 0 ? Number(transform.w) : null;
  const h = Number(transform?.h) > 0 ? Number(transform.h) : null;
  const z = Number.isFinite(Number(transform?.z)) ? Number(transform.z) : null;
  const hasCustomTransform = dx !== 0 || dy !== 0 || w !== null || h !== null || z !== null;

  const snap = (val) => (snapToGrid ? Math.round(val / 20) * 20 : Math.round(val));

  const startDrag = (e, mode, forceImmediate = false) => {
    if (!editable || !canMove || e.button !== 0) return;
    if (!forceImmediate) {
      const target = e.target;
      if (
        target?.closest?.(
          'input, textarea, select, option, button, a, [contenteditable="true"], .inline-richtext-editor, .free-richtext-editor, .canvas-el-item, .movable-handle-bar, .movable-resize-se, .movable-resize-e, .movable-resize-s'
        )
      ) {
        return;
      }
    } else {
      e.preventDefault();
    }
    e.stopPropagation();

    const safeScale = scale || 1;
    const startX = e.clientX;
    const startY = e.clientY;
    const initDx = dx;
    const initDy = dy;
    const el = blockRef.current;
    const initW = w ?? (el ? el.offsetWidth : 400);
    const initH = h ?? (el ? el.offsetHeight : 200);
    let moved = forceImmediate;

    if (forceImmediate) {
      onSelect?.(blockKey);
    }

    const onMove = (mv) => {
      const dist = Math.hypot(mv.clientX - startX, mv.clientY - startY);
      if (!moved && dist < 4) return;
      if (!moved) {
        moved = true;
        onSelect?.(blockKey);
      }
      justDraggedRef.current = true;
      const dScreenX = (mv.clientX - startX) / safeScale;
      const dScreenY = (mv.clientY - startY) / safeScale;

      if (mode === 'move') {
        onChange?.({
          dx: snap(initDx + dScreenX),
          dy: snap(initDy + dScreenY),
        });
      } else if (mode === 'resize-se') {
        onChange?.({
          w: Math.max(160, snap(initW + dScreenX)),
          h: Math.max(48, snap(initH + dScreenY)),
        });
      } else if (mode === 'resize-e') {
        onChange?.({
          w: Math.max(160, snap(initW + dScreenX)),
        });
      } else if (mode === 'resize-s') {
        onChange?.({
          h: Math.max(48, snap(initH + dScreenY)),
        });
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (moved) {
        setTimeout(() => {
          justDraggedRef.current = false;
        }, 50);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const mergedStyle = {
    ...style,
    ...(dx !== 0 || dy !== 0 ? { transform: `translate(${dx}px, ${dy}px)` } : {}),
    ...(w !== null ? { width: `${w}px`, maxWidth: 'none', flex: '0 0 auto' } : {}),
    ...(h !== null ? { height: `${h}px`, minHeight: 0, flex: '0 0 auto' } : {}),
    ...(z !== null ? { zIndex: z } : {}),
    ...(selected && editable && canMove && z === null ? { zIndex: 25 } : {}),
  };

  if (!editable) {
    return (
      <div className={className} style={mergedStyle}>
        {children}
      </div>
    );
  }

  return (
    <div
      ref={blockRef}
      data-block-key={blockKey}
      className={`movable-block ${canMove ? 'is-editable' : ''} ${
        selected && canMove ? 'is-selected' : ''
      } ${className}`.trim()}
      style={mergedStyle}
      onPointerDown={(e) => startDrag(e, 'move', false)}
      onClickCapture={(e) => {
        if (justDraggedRef.current) {
          e.stopPropagation();
          e.preventDefault();
          justDraggedRef.current = false;
        }
      }}
      onClick={(e) => {
        if (!canMove) return;
        e.stopPropagation();
        onSelect?.(blockKey);
      }}
      onDoubleClick={(e) => {
        if (canMove) e.stopPropagation();
      }}
    >
      {canMove && (
        <div
          className="movable-handle-bar"
          onPointerDown={(e) => startDrag(e, 'move', true)}
          title="Arrastrar para mover · Doble clic para restablecer posición"
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (hasCustomTransform) onReset?.(blockKey);
          }}
        >
          <span style={{ opacity: 0.85 }}>⠿</span>
          <span>{label}</span>
          {hasCustomTransform && (
            <span style={{ opacity: 0.75, fontSize: 10, fontFamily: 'var(--font-mono)' }}>
              {dx !== 0 || dy !== 0 ? `${dx},${dy}` : ''}
              {w || h ? ` ${w || 'auto'}×${h || 'auto'}` : ''}
            </span>
          )}
        </div>
      )}

      {children}

      {canMove && selected && (
        <>
          <div
            className="movable-resize-e"
            onPointerDown={(e) => startDrag(e, 'resize-e', true)}
            title="Arrastrar para cambiar ancho"
          />
          <div
            className="movable-resize-s"
            onPointerDown={(e) => startDrag(e, 'resize-s', true)}
            title="Arrastrar para cambiar alto"
          />
          <div
            className="movable-resize-se"
            onPointerDown={(e) => startDrag(e, 'resize-se', true)}
            title="Arrastrar para redimensionar"
          />
        </>
      )}
    </div>
  );
}

const ATA_SYSTEM_PILLS = [
  { code: 'ATA 31', name: 'Indicación y Registro', sub: 'EFIS · DFDR · CAWS' },
  { code: 'ATA 23', name: 'Comunicaciones', sub: 'VHF · HF · SELCAL · CVR' },
  { code: 'ATA 34', name: 'Navegación', sub: 'IRS · VOR/ILS · TCAS · GPWS' },
  { code: 'ATA 22', name: 'Vuelo Automático', sub: 'DFGC · Autoland · A/T' },
];

function InlineText({
  value,
  editable,
  onCommit,
  multiline = false,
  className = '',
  style = {},
  placeholder = 'Clic para editar...',
  as: Tag = 'span',
}) {
  const [editing, setEditing] = useState(false);
  const editorRef = useRef(null);
  const valueRef = useRef(value ?? '');

  useEffect(() => {
    valueRef.current = value ?? '';
  }, [value]);

  useEffect(() => {
    if (!editing || !editorRef.current) return undefined;
    const node = editorRef.current;
    node.innerHTML = sanitizeRichHtml(valueRef.current);
    registerRichEditor(node, (html) => {
      valueRef.current = html;
      onCommit?.(html);
    });
    node.focus();
    try {
      const range = document.createRange();
      range.selectNodeContents(node);
      if (node.textContent && node.textContent.trim().length > 0) {
        range.collapse(false);
      }
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    } catch {
      // ignore caret placement errors
    }
    return () => unregisterRichEditor(node);
  }, [editing]);

  if (!editable) {
    if (hasRichHtml(value)) {
      return (
        <Tag
          className={className}
          style={style}
          dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(value) }}
        />
      );
    }
    return (
      <Tag className={className} style={style}>
        {value || ''}
      </Tag>
    );
  }

  if (editing) {
    const commit = () => {
      const html = sanitizeRichHtml(editorRef.current?.innerHTML || '');
      setEditing(false);
      if (html !== (value ?? '')) {
        onCommit?.(html);
      }
    };
    const cancel = () => {
      setEditing(false);
    };

    return (
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        className="inline-richtext-editor"
        style={{
          ...style,
          display: multiline ? 'block' : 'inline-block',
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onBlur={(e) => {
          if (e.relatedTarget?.closest?.('.rich-text-floating-bar, .editor-ribbon')) {
            return;
          }
          commit();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            cancel();
          } else if (e.key === 'Enter' && !multiline && !e.shiftKey) {
            e.preventDefault();
            e.stopPropagation();
            commit();
          } else if (e.key === 'Enter' && multiline && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            e.stopPropagation();
            commit();
          }
        }}
      />
    );
  }

  if (hasRichHtml(value)) {
    return (
      <Tag
        className={`${className} inline-editable`}
        style={style}
        title="Clic para editar directamente (sombrea texto para cambiar fuente, tamaño o color)"
        onClick={(e) => {
          e.stopPropagation();
          setEditing(true);
        }}
        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(value) }}
      />
    );
  }

  return (
    <Tag
      className={`${className} inline-editable`}
      style={style}
      title="Clic para editar directamente (sombrea texto para cambiar fuente, tamaño o color)"
      onClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
    >
      {value || <span style={{ opacity: 0.45 }}>{placeholder}</span>}
    </Tag>
  );
}

function SlideImageBox({
  image,
  emptyLabel = 'Sin imagen asignada',
  defaultFit = 'contain',
  compact = false,
}) {
  if (!image?.src) {
    return (
      <div className="slide-image-frame" style={compact ? { padding: 10 } : undefined}>
        <div className="slide-image-placeholder" style={compact ? { minHeight: 140 } : undefined}>
          <ImageIcon size={compact ? 36 : 54} strokeWidth={1.6} />
          <span style={compact ? { fontSize: 17 } : undefined}>{emptyLabel}</span>
        </div>
      </div>
    );
  }

  const fit = image.fit === 'cover' ? 'cover' : defaultFit;

  return (
    <div
      className="slide-image-frame"
      style={compact ? { padding: 10, gap: 8 } : undefined}
    >
      <div className="slide-image-inner">
        <img
          src={resolveAssetUrl(image.src)}
          alt={image.alt || image.caption || 'Diagrama técnico MD-80'}
          style={{ objectFit: fit }}
        />
      </div>
      {image.caption && (
        <div
          className="slide-image-caption"
          style={compact ? { fontSize: 14.5, lineHeight: 1.25 } : undefined}
        >
          {image.caption}
        </div>
      )}
    </div>
  );
}

function DualImageStack({
  image,
  secondaryImage,
  emptyLabel,
  horizontal = false,
  getBlockProps,
}) {
  const hasPrimary = Boolean(image?.src);
  const hasSecondary = Boolean(secondaryImage?.src);

  const wrap = (key, label, child) =>
    getBlockProps ? (
      <MovableBlock {...getBlockProps(key, label)} style={{ height: '100%', minHeight: 0 }}>
        {child}
      </MovableBlock>
    ) : (
      child
    );

  if (!hasPrimary && !hasSecondary) {
    return wrap('image-primary', 'Imagen', <SlideImageBox image={null} emptyLabel={emptyLabel} />);
  }

  if (hasPrimary && hasSecondary) {
    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: horizontal ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)',
          gridTemplateRows: horizontal ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 1fr)',
          gap: 16,
          minHeight: 0,
          height: '100%',
        }}
      >
        {wrap('image-primary', 'Imagen 1', <SlideImageBox image={image} compact />)}
        {wrap('image-secondary', 'Imagen 2', <SlideImageBox image={secondaryImage} compact />)}
      </div>
    );
  }

  return wrap(
    hasPrimary ? 'image-primary' : 'image-secondary',
    'Imagen',
    <SlideImageBox image={hasPrimary ? image : secondaryImage} />
  );
}

function CalloutBlock({ slide, editable, onUpdateCallout, wrapProps }) {
  const norm = getSlideCallout(slide);
  if (!norm) return null;

  const typeKey = String(norm.type || 'info').toLowerCase();
  const typeClass =
    typeKey === 'warning' || typeKey === 'caution'
      ? 'type-warning'
      : typeKey === 'danger' || typeKey === 'ewis'
      ? 'type-danger'
      : typeKey === 'bite' || typeKey === 'tip'
      ? 'type-bite'
      : '';

  const IconComp =
    typeClass === 'type-danger'
      ? ShieldAlert
      : typeClass === 'type-warning'
      ? AlertTriangle
      : typeClass === 'type-bite'
      ? Wrench
      : BookOpen;

  const inner = (
    <>
      <div
        className="slide-callout-title"
        style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 19 }}
      >
        <IconComp size={20} />
        <InlineText
          value={norm.title}
          editable={editable}
          onCommit={(val) => onUpdateCallout?.('title', val)}
        />
      </div>
      <div className="slide-callout-text" style={{ fontSize: 19.5 }}>
        <InlineText
          value={norm.text}
          editable={editable}
          multiline
          onCommit={(val) => onUpdateCallout?.('text', val)}
        />
      </div>
    </>
  );

  if (wrapProps) {
    return (
      <MovableBlock
        {...wrapProps}
        className={`slide-callout ${typeClass}`}
        style={{ padding: '16px 22px' }}
      >
        {inner}
      </MovableBlock>
    );
  }

  return (
    <div className={`slide-callout ${typeClass}`} style={{ padding: '16px 22px' }}>
      {inner}
    </div>
  );
}

function BulletsList({
  bullets = [],
  editable,
  onUpdateBullet,
  compact = false,
  density = 'normal',
  dark = false,
}) {
  if (!Array.isArray(bullets) || bullets.length === 0) return null;

  const effDensity = compact ? 'compact' : density;
  const totalChars = bullets.reduce((sum, b) => sum + getBulletText(b).length, 0);

  const autoSize =
    effDensity === 'spacious'
      ? 27
      : effDensity === 'compact' || bullets.length > 5 || totalChars > 620
      ? 19.5
      : totalChars > 420
      ? 21.5
      : 23.5;

  const lineHeight = effDensity === 'spacious' ? 1.48 : effDensity === 'compact' ? 1.34 : 1.42;
  const gap =
    effDensity === 'spacious'
      ? 24
      : effDensity === 'compact' || bullets.length > 4
      ? 11
      : 18;

  return (
    <ul className="slide-bullets-list" style={{ gap }}>
      {bullets.map((b, idx) => {
        const text = getBulletText(b);
        return (
          <li
            key={idx}
            className="slide-bullet-item"
            style={{
              fontSize: autoSize,
              lineHeight,
              color: dark ? '#FFFFFF' : undefined,
            }}
          >
            <span className="slide-bullet-marker" style={{ marginTop: effDensity === 'spacious' ? 11 : 8 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <InlineText
                value={text}
                editable={editable}
                multiline
                onCommit={(val) => onUpdateBullet?.(idx, val)}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function CardRenderer({
  card,
  idx,
  editable,
  onPatchCard,
  compact = false,
  density = 'normal',
  wrapProps = null,
}) {
  const cf = getCardFields(card, idx);
  const effDensity = compact ? 'compact' : density;
  const cardStyle =
    effDensity === 'large'
      ? { padding: '26px 30px', gap: 12, justifyContent: 'center' }
      : effDensity === 'medium'
      ? { padding: '22px 26px', gap: 10, justifyContent: 'center' }
      : effDensity === 'compact'
      ? { padding: '16px 20px', gap: 8 }
      : undefined;
  const tagSize =
    effDensity === 'large' ? 16 : effDensity === 'medium' ? 15 : effDensity === 'compact' ? 14 : undefined;
  const titleSize =
    effDensity === 'large' ? 28 : effDensity === 'medium' ? 25 : effDensity === 'compact' ? 22 : 24;
  const bodyStyle =
    effDensity === 'large'
      ? { fontSize: 23, lineHeight: 1.45 }
      : effDensity === 'medium'
      ? { fontSize: 20.5, lineHeight: 1.42 }
      : effDensity === 'compact'
      ? { fontSize: 18 }
      : { fontSize: 19.5 };

  const content = (
    <>
      {cf.tag && (
        <div className="tech-card-tag" style={tagSize ? { fontSize: tagSize } : undefined}>
          <InlineText
            value={cf.tag}
            editable={editable}
            onCommit={(val) => onPatchCard(idx, 'tag', val)}
          />
        </div>
      )}
      <div className="tech-card-title" style={{ fontSize: titleSize }}>
        <InlineText
          value={cf.title}
          editable={editable}
          onCommit={(val) => onPatchCard(idx, 'title', val)}
        />
      </div>
      {cf.body && (
        <div className="tech-card-body" style={bodyStyle}>
          <InlineText
            value={cf.body}
            editable={editable}
            multiline
            onCommit={(val) => onPatchCard(idx, 'body', val)}
          />
        </div>
      )}
      {cf.items.length > 0 && (
        <ul
          style={{
            margin: '4px 0 0 0',
            padding: 0,
            listStyle: 'none',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          {cf.items.map((itemText, itemIdx) => (
            <li
              key={itemIdx}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                fontSize: 18,
                lineHeight: 1.32,
                color: 'var(--aero-ink)',
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 2,
                  background: 'var(--aero-blue)',
                  marginTop: 7,
                  flexShrink: 0,
                }}
              />
              <span style={{ flex: 1, minWidth: 0 }}>
                <InlineText
                  value={itemText}
                  editable={editable}
                  multiline
                  onCommit={(val) => {
                    const nextItems = [...cf.items];
                    nextItems[itemIdx] = val;
                    onPatchCard(idx, 'items', nextItems);
                  }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );

  if (wrapProps) {
    return (
      <MovableBlock {...wrapProps} className="tech-card" style={cardStyle}>
        {content}
      </MovableBlock>
    );
  }

  return (
    <div className="tech-card" style={cardStyle}>
      {content}
    </div>
  );
}

export default function SlideCanvas({
  slide,
  moduleCode = 'MD-80',
  moduleHours = 0,
  slideIndex = 1,
  totalSlides = 1,
  editable = false,
  onUpdateSlide,
  fixedScale = null,
  zoomFactor = null,
  selectedElementId = null,
  onSelectElement,
  selectedBlockKey = null,
  onSelectBlock,
  activeTool = 'select',
  autoEditElementId = null,
  onClearAutoEdit,
  onCreateTextAt,
  showGrid = false,
  showGuides = false,
  snapToGrid = false,
}) {
  const containerRef = useRef(null);
  const frameRef = useRef(null);
  const [measuredScale, setMeasuredScale] = useState(0.5);

  useEffect(() => {
    if (fixedScale !== null) return undefined;
    const el = containerRef.current;
    if (!el) return undefined;

    const computeScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const s = Math.min(rect.width / BASE_W, rect.height / BASE_H);
      setMeasuredScale(s);
    };

    computeScale();
    const observer = new ResizeObserver(computeScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, [fixedScale]);

  const scale =
    fixedScale !== null
      ? fixedScale
      : zoomFactor
      ? measuredScale * zoomFactor
      : measuredScale;

  if (!slide) {
    return (
      <div
        ref={containerRef}
        className="slide-scale-root"
        style={{ width: '100%', height: '100%', color: '#CFDEFF' }}
      >
        <div style={{ textAlign: 'center', fontFamily: 'var(--font-display)' }}>
          <Plane size={48} style={{ opacity: 0.7, marginBottom: 10 }} />
          <div style={{ fontSize: 18, fontWeight: 700 }}>
            No hay lámina seleccionada en este módulo
          </div>
        </div>
      </div>
    );
  }

  const layout = slide.layout || 'split-image';
  const styleCfg = slide.style || {};
  const isDarkTheme =
    styleCfg.theme === 'dark'
      ? true
      : styleCfg.theme === 'light'
      ? false
      : layout === 'cover' || layout === 'section-cover';
  const headerAlign = ['left', 'center', 'right'].includes(styleCfg.headerAlign)
    ? styleCfg.headerAlign
    : 'left';
  const fontScale = Number(styleCfg.fontScale) || 1;
  const showTopBar = styleCfg.showTopBar !== false;
  const showFooter = styleCfg.showFooter !== false;

  const customFrameVars = {
    transform: `scale(${scale})`,
    ...(styleCfg.backgroundPreset && BACKGROUND_PRESETS[styleCfg.backgroundPreset]
      ? { background: BACKGROUND_PRESETS[styleCfg.backgroundPreset] }
      : {}),
    ...(styleCfg.backgroundColor ? { background: styleCfg.backgroundColor } : {}),
    ...(styleCfg.accentColor ? { '--slide-accent': styleCfg.accentColor } : {}),
    ...(styleCfg.titleColor ? { '--slide-title-color': styleCfg.titleColor } : {}),
    ...(styleCfg.textColor ? { '--slide-text-color': styleCfg.textColor } : {}),
    ...(styleCfg.fontFamily ? { '--slide-font-body': styleCfg.fontFamily } : {}),
    ...(styleCfg.cardRadius !== undefined
      ? { '--slide-card-radius': `${styleCfg.cardRadius}px` }
      : {}),
    ...(styleCfg.padding && PADDING_MAP[styleCfg.padding]
      ? { '--slide-body-pad': PADDING_MAP[styleCfg.padding] }
      : {}),
  };

  const titleStyle = {
    fontSize: 48,
    fontWeight: styleCfg.titleBold === false ? 600 : 800,
    fontStyle: styleCfg.titleItalic ? 'italic' : 'normal',
    textDecoration: styleCfg.titleUnderline ? 'underline' : 'none',
    textTransform: styleCfg.titleUppercase ? 'uppercase' : 'none',
    ...(styleCfg.fontFamily ? { fontFamily: styleCfg.fontFamily } : {}),
  };

  const badgeText = getSlideBadge(slide);
  const badgeKey =
    'badge' in slide
      ? 'badge'
      : 'kicker' in slide
      ? 'kicker'
      : 'ataRef' in slide
      ? 'ataRef'
      : 'badge';

  const patchField = (field, value) => {
    onUpdateSlide?.({ ...slide, [field]: value });
  };

  const patchBullet = (idx, value) => {
    const next = Array.isArray(slide.bullets) ? [...slide.bullets] : [];
    next[idx] = value;
    onUpdateSlide?.({ ...slide, bullets: next });
  };

  const patchCard = (idx, key, value) => {
    const next = Array.isArray(slide.cards) ? [...slide.cards] : [];
    const current = next[idx] && typeof next[idx] === 'object' ? { ...next[idx] } : {};
    if (key === 'body') {
      current.body = value;
      if ('detail' in current) delete current.detail;
      if ('text' in current) delete current.text;
    } else if (key === 'items') {
      current.items = value;
      if ('bullets' in current) delete current.bullets;
    } else {
      current[key] = value;
    }
    next[idx] = current;
    onUpdateSlide?.({ ...slide, cards: next });
  };

  const patchPractice = (idx, key, value) => {
    const next = Array.isArray(slide.practices) ? [...slide.practices] : [];
    const current = next[idx] && typeof next[idx] === 'object' ? { ...next[idx] } : {};
    current[key] = value;
    next[idx] = current;
    onUpdateSlide?.({ ...slide, practices: next });
  };

  const patchColumnSide = (side, patch) => {
    if (slide.left || slide.right) {
      const k = side === 'left' ? 'left' : 'right';
      onUpdateSlide?.({ ...slide, [k]: { ...(slide[k] || {}), ...patch } });
    } else if (slide.leftColumn || slide.rightColumn) {
      const k = side === 'left' ? 'leftColumn' : 'rightColumn';
      onUpdateSlide?.({ ...slide, [k]: { ...(slide[k] || {}), ...patch } });
    } else if (Array.isArray(slide.columns)) {
      const nextCols = [...slide.columns];
      const ci = side === 'left' ? 0 : 1;
      nextCols[ci] = { ...(nextCols[ci] || {}), ...patch };
      onUpdateSlide?.({ ...slide, columns: nextCols });
    }
  };

  const patchStep = (idx, key, value) => {
    const next = Array.isArray(slide.steps) ? [...slide.steps] : [];
    const current = next[idx] && typeof next[idx] === 'object' ? { ...next[idx] } : {};
    if (key === 'title') {
      if ('action' in current && !('title' in current)) current.action = value;
      else current.title = value;
    } else if (key === 'detail') {
      if ('expected' in current && !('detail' in current)) current.expected = value;
      else current.detail = value;
    } else {
      current[key] = value;
    }
    next[idx] = current;
    onUpdateSlide?.({ ...slide, steps: next });
  };

  const patchCallout = (key, value) => {
    const norm = getSlideCallout(slide) || {
      type: 'info',
      title: 'Nota Técnica',
      text: '',
    };
    onUpdateSlide?.({
      ...slide,
      callout: {
        ...norm,
        [key]: value,
      },
    });
  };

  const blockTransforms =
    slide.blockTransforms && typeof slide.blockTransforms === 'object'
      ? slide.blockTransforms
      : {};

  const patchBlockTransform = (blockKey, patch) => {
    const current = blockTransforms[blockKey] || {};
    const nextMap = {
      ...blockTransforms,
      [blockKey]: { ...current, ...patch },
    };
    onUpdateSlide?.({ ...slide, blockTransforms: nextMap });
  };

  const resetBlockTransform = (blockKey) => {
    if (!blockTransforms[blockKey]) return;
    const nextMap = { ...blockTransforms };
    delete nextMap[blockKey];
    onUpdateSlide?.({ ...slide, blockTransforms: nextMap });
  };

  const mbProps = (blockKey, label) => ({
    blockKey,
    label,
    transform: blockTransforms[blockKey] || null,
    editable,
    canMove: editable && activeTool === 'select',
    scale,
    snapToGrid,
    selected: selectedBlockKey === blockKey,
    onSelect: (k) => onSelectBlock?.(k),
    onChange: (patch) => patchBlockTransform(blockKey, patch),
    onReset: (k) => resetBlockTransform(k),
  });

  const renderHeader = () => (
    <MovableBlock
      {...mbProps('header', 'Encabezado')}
      className="slide-header-row"
      style={{
        marginBottom: 20,
        textAlign: headerAlign,
        alignItems: headerAlign === 'center' ? 'center' : undefined,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent:
            headerAlign === 'center'
              ? 'center'
              : headerAlign === 'right'
              ? 'flex-end'
              : 'space-between',
          gap: 16,
          width: '100%',
        }}
      >
        {(badgeText || editable) && (
          <div className="slide-badge-pill">
            <InlineText
              value={badgeText}
              editable={editable}
              placeholder="BADGE DEL MÓDULO"
              onCommit={(val) => patchField(badgeKey, val)}
            />
          </div>
        )}
        {slide.objective && (
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 16,
              color: isDarkTheme ? '#CFDEFF' : 'var(--aero-blue-dark)',
              background: isDarkTheme ? 'rgba(255,255,255,0.1)' : 'var(--aero-surface-1)',
              border: '1px solid rgba(0, 114, 206, 0.25)',
              borderRadius: 999,
              padding: '5px 14px',
              maxWidth: 720,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {slide.objective}
          </div>
        )}
      </div>

      <h1 className="slide-main-title" style={titleStyle}>
        <InlineText
          value={slide.title}
          editable={editable}
          onCommit={(val) => patchField('title', val)}
        />
      </h1>
      {(slide.subtitle || editable) && (
        <p className="slide-main-subtitle" style={{ fontSize: 23.5 }}>
          <InlineText
            value={slide.subtitle || ''}
            editable={editable}
            placeholder="Subtítulo técnico..."
            onCommit={(val) => patchField('subtitle', val)}
          />
        </p>
      )}
    </MovableBlock>
  );

  const renderBody = () => {
    const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
    const cards = Array.isArray(slide.cards) ? slide.cards : [];
    const steps = Array.isArray(slide.steps) ? slide.steps : [];

    switch (layout) {
      case 'cover': {
        const meta = slide.meta || {};
        return (
          <div className="layout-cover-grid">
            <div className="cover-hero-stack">
              <MovableBlock
                {...mbProps('cover-badge', 'Insignia')}
                style={{ display: 'flex', alignItems: 'center', gap: 14 }}
              >
                <div
                  className="slide-badge-pill"
                  style={{
                    background: '#0072CE',
                    color: '#FFFFFF',
                    borderColor: '#CFDEFF',
                  }}
                >
                  <Plane size={20} />
                  <InlineText
                    value={badgeText || 'AEROPOSTAL · PROGRAMA DE AVIÓNICA · 40 HORAS'}
                    editable={editable}
                    onCommit={(val) => patchField(badgeKey, val)}
                  />
                </div>
              </MovableBlock>

              <MovableBlock {...mbProps('cover-title', 'Título Portada')}>
                <h1 className="cover-title">
                  <InlineText
                    value={slide.title}
                    editable={editable}
                    onCommit={(val) => patchField('title', val)}
                  />
                </h1>
              </MovableBlock>

              <MovableBlock {...mbProps('cover-subtitle', 'Subtítulo')}>
                <p className="cover-subtitle" style={{ fontSize: 27 }}>
                  <InlineText
                    value={slide.subtitle || ''}
                    editable={editable}
                    multiline
                    placeholder="Subtítulo del curso..."
                    onCommit={(val) => patchField('subtitle', val)}
                  />
                </p>
              </MovableBlock>

              <MovableBlock {...mbProps('cover-meta', 'Metadatos')} className="cover-meta-box">
                <div>
                  {meta.aircraft ||
                    slide.manufacturer ||
                    'McDonnell Douglas / Boeing · Serie MD-80 (ATA 31 · 23 · 34 · 22)'}
                </div>
                <div style={{ opacity: 0.9, fontSize: 16 }}>
                  {[meta.duration, meta.reference, meta.instructor]
                    .filter(Boolean)
                    .join('  |  ') || 'Referencias: AMM / SSM / WDM / FIM / EWIS'}
                </div>
              </MovableBlock>

              <MovableBlock {...mbProps('cover-ata-pills', 'Bloques ATA')} className="cover-ata-pills">
                {ATA_SYSTEM_PILLS.map((ata) => (
                  <div key={ata.code} className="cover-ata-pill">
                    <span className="cover-ata-code">{ata.code}</span>
                    <span className="cover-ata-name">{ata.name}</span>
                    <span className="cover-ata-sub">{ata.sub}</span>
                  </div>
                ))}
              </MovableBlock>
            </div>

            <div className="cover-right-panel">
              {slide.image?.src && (
                <MovableBlock
                  {...mbProps('image-primary', 'Imagen Portada')}
                  style={{
                    flex: 1,
                    minHeight: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      flex: 1,
                      minHeight: 0,
                      borderRadius: 14,
                      overflow: 'hidden',
                      background: '#FFFFFF',
                      padding: 10,
                      border: isDarkTheme ? 'none' : '1px solid var(--aero-surface-3)',
                    }}
                  >
                    <img
                      src={resolveAssetUrl(slide.image.src)}
                      alt={slide.image.caption || slide.title}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: slide.image.fit === 'cover' ? 'cover' : 'contain',
                      }}
                    />
                  </div>
                  {slide.image.caption && (
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 15.5,
                        color: isDarkTheme ? '#CFDEFF' : 'var(--aero-midnight)',
                        textAlign: 'center',
                      }}
                    >
                      {slide.image.caption}
                    </div>
                  )}
                </MovableBlock>
              )}

              {bullets.length > 0 && (
                <MovableBlock {...mbProps('bullets', 'Lista de Puntos')} style={{ flexShrink: 0 }}>
                  <BulletsList
                    bullets={bullets}
                    editable={editable}
                    onUpdateBullet={patchBullet}
                    compact
                    dark={isDarkTheme}
                  />
                </MovableBlock>
              )}

              {getSlideCallout(slide) && (
                <CalloutBlock
                  slide={slide}
                  editable={editable}
                  onUpdateCallout={patchCallout}
                  wrapProps={mbProps('callout', 'Nota / Callout')}
                />
              )}
            </div>
          </div>
        );
      }

      case 'bio': {
        const sp = slide.speaker || null;
        const bioLicenses = sp?.licenses || [];
        return (
          <>
            {renderHeader()}
            <div className="layout-bio-grid">
              <MovableBlock
                {...mbProps('bio-profile', 'Tarjeta Perfil')}
                className="bio-left-card"
                style={{ padding: 26, gap: 16 }}
              >
                <div className="bio-portrait-ring" style={{ width: 250, height: 250 }}>
                  {slide.image?.src ? (
                    <img
                      src={resolveAssetUrl(slide.image.src)}
                      alt={slide.image.caption || slide.title}
                      style={{
                        objectFit: slide.image.fit === 'contain' ? 'contain' : 'cover',
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: '999px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: '#001E50',
                        color: '#CFDEFF',
                      }}
                    >
                      <Award size={82} />
                    </div>
                  )}
                </div>

                {sp?.role && (
                  <div
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontWeight: 700,
                      fontSize: 21,
                      color: '#CFDEFF',
                      textAlign: 'center',
                    }}
                  >
                    {sp.role}
                  </div>
                )}

                <div className="bio-certs-grid">
                  {bioLicenses.length > 0
                    ? bioLicenses.map((lic, idx) => (
                        <div key={idx} className="bio-cert-badge" style={{ padding: '9px 13px' }}>
                          <div className="bio-cert-title" style={{ fontSize: 17 }}>
                            {lic}
                          </div>
                        </div>
                      ))
                    : cards.map((c, idx) => {
                        const cf = getCardFields(c, idx);
                        return (
                          <div key={idx} className="bio-cert-badge">
                            <div className="bio-cert-title">
                              <InlineText
                                value={cf.title}
                                editable={editable}
                                onCommit={(val) => patchCard(idx, 'title', val)}
                              />
                            </div>
                            {(cf.body || cf.tag) && (
                              <div className="bio-cert-sub">
                                <InlineText
                                  value={cf.body || cf.tag}
                                  editable={editable}
                                  onCommit={(val) =>
                                    patchCard(idx, cf.body ? 'body' : 'tag', val)
                                  }
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                </div>
              </MovableBlock>

              <div className="bio-right-col" style={{ gap: 18 }}>
                {sp ? (
                  <>
                    {sp.summary && (
                      <MovableBlock
                        {...mbProps('bio-summary', 'Resumen Instructor')}
                        className="slide-callout"
                        style={{ padding: '16px 24px', borderLeftColor: 'var(--aero-navy)' }}
                      >
                        <div className="slide-callout-text" style={{ fontSize: 21 }}>
                          {sp.summary}
                        </div>
                      </MovableBlock>
                    )}

                    <div
                      style={{
                        flex: 1,
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: 22,
                        minHeight: 0,
                      }}
                    >
                      <MovableBlock
                        {...mbProps('bio-exp', 'Experiencia Operacional')}
                        className="two-col-panel"
                        style={{ padding: '22px 24px' }}
                      >
                        <div
                          style={{
                            fontFamily: 'var(--font-display)',
                            fontWeight: 800,
                            fontSize: 23,
                            color: 'var(--aero-navy)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            borderBottom: '3px solid var(--aero-blue)',
                            paddingBottom: 8,
                          }}
                        >
                          <Briefcase size={22} color="#0072CE" />
                          Experiencia Operacional
                        </div>
                        <BulletsList bullets={sp.experience || []} compact />
                      </MovableBlock>

                      <MovableBlock
                        {...mbProps('bio-training', 'Formación y Equipos')}
                        className="two-col-panel"
                        style={{ padding: '22px 24px' }}
                      >
                        <div
                          style={{
                            fontFamily: 'var(--font-display)',
                            fontWeight: 800,
                            fontSize: 23,
                            color: 'var(--aero-navy)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            borderBottom: '3px solid var(--aero-blue)',
                            paddingBottom: 8,
                          }}
                        >
                          <GraduationCap size={22} color="#0072CE" />
                          Formación & Equipos de Prueba
                        </div>
                        <BulletsList bullets={sp.training || []} compact />
                      </MovableBlock>
                    </div>
                  </>
                ) : (
                  <MovableBlock
                    {...mbProps('bullets', 'Trayectoria Técnica')}
                    style={{
                      background: 'var(--aero-surface-1)',
                      border: '1.5px solid var(--aero-surface-3)',
                      borderRadius: 18,
                      padding: '28px 32px',
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 18,
                      minHeight: 0,
                    }}
                  >
                    <div
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontWeight: 800,
                        fontSize: 27,
                        color: 'var(--aero-navy)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                      }}
                    >
                      <Award size={26} color="#0072CE" />
                      Trayectoria Técnica & Especialización
                    </div>
                    <BulletsList
                      bullets={bullets}
                      editable={editable}
                      onUpdateBullet={patchBullet}
                    />
                  </MovableBlock>
                )}

                <CalloutBlock
                  slide={slide}
                  editable={editable}
                  onUpdateCallout={patchCallout}
                  wrapProps={mbProps('callout', 'Nota / Callout')}
                />
              </div>
            </div>
          </>
        );
      }

      case 'best-practices': {
        const practiceCards =
          Array.isArray(slide.practices) && slide.practices.length > 0
            ? slide.practices.map((p) => ({
                tag: p.standard || p.category,
                title: p.title,
                body: p.description,
              }))
            : cards;
        const hasImages = Boolean(slide.image?.src || slide.secondaryImage?.src);
        const isSparseBp = practiceCards.length <= 3;
        const bpCardStyle =
          practiceCards.length <= 2
            ? { padding: '26px 30px', gap: 12, justifyContent: 'center' }
            : practiceCards.length === 3
            ? { padding: '20px 26px', gap: 8, justifyContent: 'center' }
            : { padding: '16px 20px', gap: 6 };

        return (
          <>
            {renderHeader()}
            <div className="layout-best-practices" style={{ gap: 18 }}>
              <div
                style={{
                  flex: 1,
                  display: 'grid',
                  gridTemplateColumns: hasImages ? '1.38fr 0.62fr' : '1fr',
                  gap: 26,
                  minHeight: 0,
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minHeight: 0 }}>
                  {practiceCards.length > 0 && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: isSparseBp ? '1fr' : 'repeat(2, 1fr)',
                        gap: isSparseBp ? 18 : 14,
                        flex: 1,
                        minHeight: 0,
                      }}
                    >
                      {practiceCards.map((c, idx) => {
                        const cf = getCardFields(c, idx);
                        const isPr = Array.isArray(slide.practices) && slide.practices.length > 0;
                        return (
                          <MovableBlock
                            key={idx}
                            {...mbProps(`bp-card-${idx}`, `Práctica ${idx + 1}`)}
                            className="bp-card"
                            style={bpCardStyle}
                          >
                            {cf.tag && (
                              <div
                                className="tech-card-tag"
                                style={{
                                  fontSize: practiceCards.length <= 2 ? 15.5 : isSparseBp ? 14.5 : 13.5,
                                }}
                              >
                                <InlineText
                                  value={cf.tag}
                                  editable={editable}
                                  onCommit={(val) =>
                                    isPr
                                      ? patchPractice(idx, 'standard', val)
                                      : patchCard(idx, 'tag', val)
                                  }
                                />
                              </div>
                            )}
                            <div
                              className="tech-card-title"
                              style={{
                                fontSize: practiceCards.length <= 2 ? 28 : isSparseBp ? 25 : 21,
                              }}
                            >
                              <InlineText
                                value={cf.title}
                                editable={editable}
                                onCommit={(val) =>
                                  isPr
                                    ? patchPractice(idx, 'title', val)
                                    : patchCard(idx, 'title', val)
                                }
                              />
                            </div>
                            <div
                              className="tech-card-body"
                              style={{
                                fontSize: practiceCards.length <= 2 ? 22.5 : isSparseBp ? 20.5 : 17.5,
                                lineHeight: isSparseBp ? 1.44 : 1.32,
                              }}
                            >
                              <InlineText
                                value={cf.body}
                                editable={editable}
                                multiline
                                onCommit={(val) =>
                                  isPr
                                    ? patchPractice(idx, 'description', val)
                                    : patchCard(idx, 'body', val)
                                }
                              />
                            </div>
                          </MovableBlock>
                        );
                      })}
                    </div>
                  )}

                  {bullets.length > 0 && (
                    <MovableBlock
                      {...mbProps('bullets', 'Lista EWIS / Verificación')}
                      style={{
                        background: 'var(--aero-surface-1)',
                        border: '1.5px solid var(--aero-surface-3)',
                        borderRadius: 14,
                        padding: '14px 20px',
                      }}
                    >
                      <div
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontWeight: 800,
                          fontSize: 20,
                          color: 'var(--aero-navy)',
                          marginBottom: 8,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <CheckCircle2 size={21} color="#0072CE" />
                        Lista de Verificación & Normativa EWIS
                      </div>
                      <BulletsList
                        bullets={bullets}
                        editable={editable}
                        onUpdateBullet={patchBullet}
                        compact
                      />
                    </MovableBlock>
                  )}

                  <CalloutBlock
                    slide={slide}
                    editable={editable}
                    onUpdateCallout={patchCallout}
                    wrapProps={mbProps('callout', 'Nota / Callout')}
                  />
                </div>

                {hasImages && (
                  <DualImageStack
                    image={slide.image}
                    secondaryImage={slide.secondaryImage}
                    getBlockProps={mbProps}
                  />
                )}
              </div>
            </div>
          </>
        );
      }

      case 'section-cover': {
        const sectionBullets =
          bullets.length > 0
            ? bullets
            : Array.isArray(slide.objectives) && slide.objectives.length > 0
            ? slide.objectives
            : Array.isArray(slide.topics)
            ? slide.topics
            : [];

        return (
          <div className="layout-section-cover">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minHeight: 0 }}>
              <MovableBlock {...mbProps('section-number', 'Código Módulo')} className="section-cover-number">
                {moduleCode}
              </MovableBlock>

              <MovableBlock {...mbProps('section-hours', 'Carga Horaria')} className="section-hours-pill">
                <Cpu size={24} />
                <span>{slide.hours ?? moduleHours} HORAS ASIGNADAS</span>
              </MovableBlock>

              {(badgeText || editable) && (
                <MovableBlock {...mbProps('section-badge', 'Insignia')} className="slide-badge-pill">
                  <InlineText
                    value={badgeText}
                    editable={editable}
                    placeholder="BADGE"
                    onCommit={(val) => patchField(badgeKey, val)}
                  />
                </MovableBlock>
              )}

              <MovableBlock {...mbProps('section-title', 'Título Sección')}>
                <h1 className="cover-title" style={{ fontSize: 58 }}>
                  <InlineText
                    value={slide.title}
                    editable={editable}
                    onCommit={(val) => patchField('title', val)}
                  />
                </h1>
              </MovableBlock>

              {(slide.subtitle || editable) && (
                <MovableBlock {...mbProps('section-subtitle', 'Subtítulo Sección')}>
                  <p className="cover-subtitle" style={{ fontSize: 25 }}>
                    <InlineText
                      value={slide.subtitle || ''}
                      editable={editable}
                      multiline
                      placeholder="Subtítulo del capítulo..."
                      onCommit={(val) => patchField('subtitle', val)}
                    />
                  </p>
                </MovableBlock>
              )}

              {sectionBullets.length > 0 && slide.image?.src && (
                <MovableBlock {...mbProps('bullets', 'Objetivos')} style={{ marginTop: 6 }}>
                  <BulletsList
                    bullets={sectionBullets}
                    editable={editable && bullets.length > 0}
                    onUpdateBullet={patchBullet}
                    compact
                    dark={isDarkTheme}
                  />
                </MovableBlock>
              )}

              {getSlideCallout(slide) && (
                <CalloutBlock
                  slide={slide}
                  editable={editable}
                  onUpdateCallout={patchCallout}
                  wrapProps={mbProps('callout', 'Nota / Callout')}
                />
              )}
            </div>

            {slide.image?.src ? (
              <MovableBlock {...mbProps('image-primary', 'Imagen Sección')} style={{ height: '100%', minHeight: 0 }}>
                <SlideImageBox image={slide.image} defaultFit="contain" />
              </MovableBlock>
            ) : (
              <MovableBlock {...mbProps('bullets', 'Objetivos de Aprendizaje')} className="cover-right-panel">
                <div className="cover-right-panel-title">
                  Objetivos de Aprendizaje
                </div>
                <BulletsList
                  bullets={sectionBullets}
                  editable={editable && bullets.length > 0}
                  onUpdateBullet={patchBullet}
                  dark={isDarkTheme}
                />
              </MovableBlock>
            )}
          </div>
        );
      }

      case 'split-image': {
        const splitChars = bullets.reduce((sum, b) => sum + getBulletText(b).length, 0);
        const splitDensity =
          bullets.length <= 2 || (bullets.length <= 3 && splitChars < 500)
            ? 'spacious'
            : bullets.length <= 4
            ? 'normal'
            : 'compact';
        const hasSplitCallout = Boolean(getSlideCallout(slide));

        return (
          <>
            {renderHeader()}
            <div className="layout-split-image">
              <div
                className="split-left-col"
                style={{
                  justifyContent: hasSplitCallout ? 'space-between' : 'center',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minHeight: 0 }}>
                  {bullets.length > 0 && (
                    <MovableBlock {...mbProps('bullets', 'Lista / Contenido')}>
                      <BulletsList
                        bullets={bullets}
                        editable={editable}
                        onUpdateBullet={patchBullet}
                        density={cards.length > 0 ? 'normal' : splitDensity}
                      />
                    </MovableBlock>
                  )}
                  {cards.length > 0 && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: cards.length > 1 ? '1fr 1fr' : '1fr',
                        gap: 14,
                      }}
                    >
                      {cards.map((c, idx) => (
                        <CardRenderer
                          key={idx}
                          card={c}
                          idx={idx}
                          editable={editable}
                          onPatchCard={patchCard}
                          density={cards.length <= 2 ? 'large' : 'compact'}
                          wrapProps={mbProps(`card-${idx}`, `Tarjeta ${idx + 1}`)}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <CalloutBlock
                  slide={slide}
                  editable={editable}
                  onUpdateCallout={patchCallout}
                  wrapProps={mbProps('callout', 'Nota / Callout')}
                />
              </div>

              <DualImageStack
                image={slide.image}
                secondaryImage={slide.secondaryImage}
                getBlockProps={mbProps}
              />
            </div>
          </>
        );
      }

      case 'two-column': {
        const leftObj = slide.left || slide.leftColumn || slide.columns?.[0] || null;
        const rightObj = slide.right || slide.rightColumn || slide.columns?.[1] || null;
        const mid = Math.ceil(bullets.length / 2);

        const leftHeading = leftObj?.heading || leftObj?.title || '';
        const rightHeading = rightObj?.heading || rightObj?.title || '';
        const leftBullets = leftObj?.bullets
          ? leftObj.bullets
          : cards.length > 0
          ? bullets
          : bullets.slice(0, mid);
        const rightBullets = rightObj?.bullets
          ? rightObj.bullets
          : cards.length > 0
          ? []
          : bullets.slice(mid);

        const extraBottomBullets =
          leftObj && rightObj && bullets.length > 0 ? bullets : [];
        const hasImages = Boolean(slide.image?.src || slide.secondaryImage?.src);

        return (
          <>
            {renderHeader()}
            <div className="layout-two-column" style={{ gap: 18 }}>
              <div
                style={{
                  flex: 1,
                  display: 'grid',
                  gridTemplateColumns: hasImages ? '1.35fr 0.65fr' : '1fr',
                  gap: 24,
                  minHeight: 0,
                }}
              >
                <div className="two-col-grid" style={{ gap: 22 }}>
                  <MovableBlock
                    {...mbProps('col-left', 'Columna Izquierda')}
                    className="two-col-panel"
                    style={{
                      padding: '22px 26px',
                      gap: 14,
                      justifyContent: leftBullets.length <= 3 ? 'center' : undefined,
                    }}
                  >
                    {leftHeading && (
                      <div
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontWeight: 800,
                          fontSize: 24,
                          color: isDarkTheme ? '#FFFFFF' : 'var(--aero-navy)',
                          borderBottom: '3px solid var(--aero-blue)',
                          paddingBottom: 8,
                        }}
                      >
                        <InlineText
                          value={leftHeading}
                          editable={editable && Boolean(leftObj)}
                          onCommit={(val) =>
                            patchColumnSide('left', {
                              ['heading' in (leftObj || {}) ? 'heading' : 'title']: val,
                            })
                          }
                        />
                      </div>
                    )}
                    <BulletsList
                      bullets={leftBullets}
                      editable={editable}
                      dark={isDarkTheme}
                      onUpdateBullet={(i, val) => {
                        if (leftObj) {
                          const nextB = [...(leftObj.bullets || [])];
                          nextB[i] = val;
                          patchColumnSide('left', { bullets: nextB });
                        } else {
                          patchBullet(i, val);
                        }
                      }}
                      density={leftBullets.length <= 3 ? 'normal' : hasImages ? 'compact' : 'normal'}
                    />
                  </MovableBlock>

                  <MovableBlock
                    {...mbProps('col-right', 'Columna Derecha')}
                    className="two-col-panel"
                    style={{
                      padding: '22px 26px',
                      gap: 14,
                      justifyContent: rightBullets.length <= 3 && cards.length === 0 ? 'center' : undefined,
                    }}
                  >
                    {rightHeading && (
                      <div
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontWeight: 800,
                          fontSize: 24,
                          color: isDarkTheme ? '#FFFFFF' : 'var(--aero-navy)',
                          borderBottom: '3px solid var(--aero-blue)',
                          paddingBottom: 8,
                        }}
                      >
                        <InlineText
                          value={rightHeading}
                          editable={editable && Boolean(rightObj)}
                          onCommit={(val) =>
                            patchColumnSide('right', {
                              ['heading' in (rightObj || {}) ? 'heading' : 'title']: val,
                            })
                          }
                        />
                      </div>
                    )}
                    {rightBullets.length > 0 && (
                      <BulletsList
                        bullets={rightBullets}
                        editable={editable}
                        dark={isDarkTheme}
                        onUpdateBullet={(i, val) => {
                          if (rightObj) {
                            const nextB = [...(rightObj.bullets || [])];
                            nextB[i] = val;
                            patchColumnSide('right', { bullets: nextB });
                          } else {
                            patchBullet(mid + i, val);
                          }
                        }}
                        density={rightBullets.length <= 3 ? 'normal' : hasImages ? 'compact' : 'normal'}
                      />
                    )}
                    {cards.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {cards.map((c, idx) => (
                          <CardRenderer
                            key={idx}
                            card={c}
                            idx={idx}
                            editable={editable}
                            onPatchCard={patchCard}
                            compact
                          />
                        ))}
                      </div>
                    )}
                  </MovableBlock>
                </div>

                {hasImages && (
                  <DualImageStack
                    image={slide.image}
                    secondaryImage={slide.secondaryImage}
                    getBlockProps={mbProps}
                  />
                )}
              </div>

              {extraBottomBullets.length > 0 && (
                <MovableBlock
                  {...mbProps('bullets-extra', 'Notas Adicionales')}
                  style={{
                    background: 'var(--aero-sky)',
                    borderRadius: 12,
                    padding: '12px 22px',
                  }}
                >
                  <BulletsList bullets={extraBottomBullets} compact />
                </MovableBlock>
              )}

              <CalloutBlock
                slide={slide}
                editable={editable}
                onUpdateCallout={patchCallout}
                wrapProps={mbProps('callout', 'Nota / Callout')}
              />
            </div>
          </>
        );
      }

      case 'grid-cards': {
        const colsClass = cards.length === 2 || cards.length === 4 ? 'cols-2' : '';
        const hasImages = Boolean(slide.image?.src || slide.secondaryImage?.src);
        const cardDensity =
          cards.length <= 2 ? 'large' : cards.length === 3 ? 'medium' : cards.length > 4 || hasImages ? 'compact' : 'normal';

        return (
          <>
            {renderHeader()}
            <div className="layout-grid-cards" style={{ gap: 16 }}>
              <div
                style={{
                  flex: 1,
                  display: 'grid',
                  gridTemplateColumns: hasImages ? '1.38fr 0.62fr' : '1fr',
                  gap: 24,
                  minHeight: 0,
                }}
              >
                <div
                  className={`cards-grid-matrix ${
                    hasImages ? 'cols-2' : colsClass
                  }`}
                  style={{
                    gap: cards.length <= 3 ? 20 : 16,
                    ...(cards.length <= 3 ? { gridTemplateColumns: '1fr' } : {}),
                  }}
                >
                  {cards.map((c, idx) => (
                    <CardRenderer
                      key={idx}
                      card={c}
                      idx={idx}
                      editable={editable}
                      onPatchCard={patchCard}
                      density={cardDensity}
                      wrapProps={mbProps(`card-${idx}`, `Tarjeta ${idx + 1}`)}
                    />
                  ))}
                </div>

                {hasImages && (
                  <DualImageStack
                    image={slide.image}
                    secondaryImage={slide.secondaryImage}
                    getBlockProps={mbProps}
                  />
                )}
              </div>

              {bullets.length > 0 && (
                <MovableBlock
                  {...mbProps('bullets', 'Lista de Puntos')}
                  style={{
                    background: 'var(--aero-surface-1)',
                    borderRadius: 12,
                    padding: '12px 20px',
                    border: '1px solid var(--aero-surface-3)',
                  }}
                >
                  <BulletsList
                    bullets={bullets}
                    editable={editable}
                    onUpdateBullet={patchBullet}
                    compact
                  />
                </MovableBlock>
              )}

              <CalloutBlock
                slide={slide}
                editable={editable}
                onUpdateCallout={patchCallout}
                wrapProps={mbProps('callout', 'Nota / Callout')}
              />
            </div>
          </>
        );
      }

      case 'bite-procedure': {
        const hasImages = Boolean(slide.image?.src || slide.secondaryImage?.src);
        const preList = Array.isArray(slide.preconditions)
          ? slide.preconditions
          : Array.isArray(slide.tools)
          ? slide.tools
          : [];

        return (
          <>
            {renderHeader()}
            <div className={`layout-bite-grid ${hasImages ? '' : 'no-image'}`}>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 14,
                  minHeight: 0,
                }}
              >
                {preList.length > 0 && (
                  <MovableBlock
                    {...mbProps('preconditions', 'Condiciones Previas')}
                    style={{
                      background: '#edf4ff',
                      border: '1.5px solid #bfdbfe',
                      borderRadius: 12,
                      padding: '12px 18px',
                    }}
                  >
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 15,
                        fontWeight: 600,
                        color: 'var(--aero-navy)',
                        textTransform: 'uppercase',
                        marginBottom: 6,
                      }}
                    >
                      Condiciones Previas / Equipos de Prueba
                    </div>
                    <BulletsList bullets={preList} compact />
                  </MovableBlock>
                )}

                <div className="bite-steps-stack" style={{ gap: steps.length <= 3 ? 18 : 12, flex: steps.length <= 3 ? 1 : undefined }}>
                  {steps.map((st, idx) => {
                    const sf = getStepFields(st, idx);
                    const isLargeBite = steps.length <= 2;
                    const isMedBite = steps.length === 3;
                    return (
                      <MovableBlock
                        key={idx}
                        {...mbProps(`step-${idx}`, `Paso ${idx + 1}`)}
                        className="bite-step-card"
                        style={{
                          padding: isLargeBite ? '24px 28px' : isMedBite ? '18px 24px' : '14px 20px',
                          gap: 16,
                          ...(steps.length <= 3 ? { flex: 1, alignItems: 'center' } : {}),
                        }}
                      >
                        <div
                          className="bite-step-num"
                          style={{
                            width: isLargeBite ? 54 : isMedBite ? 48 : 44,
                            height: isLargeBite ? 54 : isMedBite ? 48 : 44,
                            fontSize: isLargeBite ? 24 : 20,
                          }}
                        >
                          {sf.step}
                        </div>
                        <div className="bite-step-content" style={{ flex: 1, minWidth: 0 }}>
                          <div
                            className="bite-step-title"
                            style={{ fontSize: isLargeBite ? 26 : isMedBite ? 24 : 22 }}
                          >
                            <InlineText
                              value={sf.title}
                              editable={editable}
                              onCommit={(val) => patchStep(idx, 'title', val)}
                            />
                          </div>
                          <div
                            className="bite-step-detail"
                            style={{
                              fontSize: isLargeBite ? 22 : isMedBite ? 20 : 18.5,
                              lineHeight: steps.length <= 3 ? 1.44 : 1.38,
                            }}
                          >
                            <InlineText
                              value={sf.detail}
                              editable={editable}
                              multiline
                              onCommit={(val) => patchStep(idx, 'detail', val)}
                            />
                          </div>
                        </div>
                      </MovableBlock>
                    );
                  })}
                  {steps.length === 0 && bullets.length > 0 && (
                    <MovableBlock {...mbProps('bullets', 'Lista de Puntos')}>
                      <BulletsList
                        bullets={bullets}
                        editable={editable}
                        onUpdateBullet={patchBullet}
                        compact
                      />
                    </MovableBlock>
                  )}
                </div>

                <CalloutBlock
                  slide={slide}
                  editable={editable}
                  onUpdateCallout={patchCallout}
                  wrapProps={mbProps('callout', 'Nota / Callout')}
                />
              </div>

              {hasImages && (
                <DualImageStack
                  image={slide.image}
                  secondaryImage={slide.secondaryImage}
                  getBlockProps={mbProps}
                />
              )}
            </div>
          </>
        );
      }

      case 'wiring-diagram': {
        const extraLegendItems = [
          ...(Array.isArray(slide.buses)
            ? slide.buses.map((t) => ({ tag: 'BUS', title: 'Alimentación', body: t }))
            : []),
          ...(Array.isArray(slide.logicPoints)
            ? slide.logicPoints.map((t) => ({ tag: 'SSM', title: 'Lógica', body: t }))
            : []),
          ...(Array.isArray(slide.signals)
            ? slide.signals.map((s) => ({
                tag: s.type || 'SIGNAL',
                title: s.name || '',
                body: s.path || '',
              }))
            : []),
          ...(Array.isArray(slide.circuits)
            ? slide.circuits.map((c) => ({
                tag: c.pinsOrBuses || 'CIRCUIT',
                title: c.name || '',
                body: c.behavior || '',
              }))
            : []),
          ...(Array.isArray(slide.troubleshootingTips)
            ? slide.troubleshootingTips.map((t) => ({
                tag: 'WDM TIP',
                title: 'Caza Fallas',
                body: t,
              }))
            : []),
        ];

        const legendItemCount = bullets.length + cards.length + extraLegendItems.length;
        const isSparseLegend = legendItemCount <= 3;

        return (
          <>
            {renderHeader()}
            <div className="layout-wiring-grid" style={{ gridTemplateColumns: '1.25fr 0.75fr' }}>
              <DualImageStack
                image={slide.image}
                secondaryImage={slide.secondaryImage}
                emptyLabel="Seleccione diagrama WDM / SSM"
                getBlockProps={mbProps}
              />

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
                <MovableBlock
                  {...mbProps('wiring-legend', 'Leyenda WDM / SSM')}
                  className="wiring-legend-panel"
                  style={{ flex: 1, padding: '20px 22px', gap: isSparseLegend ? 16 : 12 }}
                >
                  <div className="wiring-legend-title">
                    Leyenda de Pines, Buses & Señales WDM / SSM
                  </div>

                  {bullets.length > 0 && (
                    <BulletsList
                      bullets={bullets}
                      editable={editable}
                      onUpdateBullet={patchBullet}
                      density={isSparseLegend ? 'normal' : 'compact'}
                      dark
                    />
                  )}

                  {cards.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: isSparseLegend ? 14 : 9 }}>
                      {cards.map((c, idx) => {
                        const cf = getCardFields(c, idx);
                        return (
                          <div
                            key={idx}
                            style={{
                              background: 'rgba(255,255,255,0.08)',
                              border: '1px solid rgba(207,222,255,0.24)',
                              borderRadius: 10,
                              padding: isSparseLegend ? '14px 18px' : '10px 13px',
                            }}
                          >
                            {cf.tag && (
                              <div
                                style={{
                                  fontFamily: 'var(--font-mono)',
                                  fontSize: isSparseLegend ? 15 : 13.5,
                                  color: '#CFDEFF',
                                }}
                              >
                                <InlineText
                                  value={cf.tag}
                                  editable={editable}
                                  onCommit={(v) => patchCard(idx, 'tag', v)}
                                />
                              </div>
                            )}
                            <div
                              style={{
                                fontFamily: 'var(--font-display)',
                                fontWeight: 700,
                                fontSize: isSparseLegend ? 21 : 18.5,
                                color: '#FFFFFF',
                              }}
                            >
                              <InlineText
                                value={cf.title}
                                editable={editable}
                                onCommit={(v) => patchCard(idx, 'title', v)}
                              />
                            </div>
                            {cf.body && (
                              <div
                                style={{
                                  fontSize: isSparseLegend ? 18.5 : 16,
                                  color: '#E2E8F0',
                                  marginTop: 4,
                                  lineHeight: isSparseLegend ? 1.42 : 1.3,
                                }}
                              >
                                <InlineText
                                  value={cf.body}
                                  editable={editable}
                                  multiline
                                  onCommit={(v) => patchCard(idx, 'body', v)}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {extraLegendItems.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: isSparseLegend ? 14 : 8 }}>
                      {extraLegendItems.map((item, idx) => (
                        <div
                          key={idx}
                          style={{
                            background: 'rgba(255,255,255,0.08)',
                            border: '1px solid rgba(207,222,255,0.22)',
                            borderRadius: 9,
                            padding: isSparseLegend ? '14px 18px' : '9px 12px',
                          }}
                        >
                          <div
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontSize: isSparseLegend ? 15 : 13,
                              color: '#CFDEFF',
                              fontWeight: 600,
                            }}
                          >
                            {item.tag} · {item.title}
                          </div>
                          <div
                            style={{
                              fontSize: isSparseLegend ? 18.5 : 15.5,
                              color: '#F1F5F9',
                              lineHeight: isSparseLegend ? 1.42 : 1.3,
                              marginTop: 4,
                            }}
                          >
                            {item.body}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </MovableBlock>

                <CalloutBlock
                  slide={slide}
                  editable={editable}
                  onUpdateCallout={patchCallout}
                  wrapProps={mbProps('callout', 'Nota / Callout')}
                />
              </div>
            </div>
          </>
        );
      }

      default: {
        const defChars = bullets.reduce((sum, b) => sum + getBulletText(b).length, 0);
        const defDensity =
          bullets.length <= 2 || (bullets.length <= 3 && defChars < 500)
            ? 'spacious'
            : bullets.length <= 4
            ? 'normal'
            : 'compact';
        const hasDefCallout = Boolean(getSlideCallout(slide));

        return (
          <>
            {renderHeader()}
            <div className="layout-split-image">
              <div
                className="split-left-col"
                style={{
                  justifyContent: hasDefCallout ? 'space-between' : 'center',
                }}
              >
                <MovableBlock {...mbProps('bullets', 'Lista de Puntos')}>
                  <BulletsList
                    bullets={bullets}
                    editable={editable}
                    onUpdateBullet={patchBullet}
                    density={defDensity}
                  />
                </MovableBlock>
                <CalloutBlock
                  slide={slide}
                  editable={editable}
                  onUpdateCallout={patchCallout}
                  wrapProps={mbProps('callout', 'Nota / Callout')}
                />
              </div>
              <DualImageStack
                image={slide.image}
                secondaryImage={slide.secondaryImage}
                getBlockProps={mbProps}
              />
            </div>
          </>
        );
      }
    }
  };

  const handleUpdateFreeElement = (elId, patch) => {
    const nextEls = (slide.elements || []).map((item) =>
      item.id === elId ? { ...item, ...patch } : item
    );
    patchField('elements', nextEls);
  };

  const handleDeleteFreeElement = (elId) => {
    const nextEls = (slide.elements || []).filter((item) => item.id !== elId);
    patchField('elements', nextEls);
    if (selectedElementId === elId) onSelectElement?.(null);
  };

  const getCanvasCoords = (e) => {
    const frame = frameRef.current;
    if (!frame) return { x: 200, y: 200 };
    const rect = frame.getBoundingClientRect();
    const safeScale = scale || 1;
    const rawX = (e.clientX - rect.left) / safeScale;
    const rawY = (e.clientY - rect.top) / safeScale;
    return {
      x: Math.max(20, Math.min(BASE_W - 440, Math.round(rawX))),
      y: Math.max(20, Math.min(BASE_H - 120, Math.round(rawY))),
    };
  };

  return (
    <div
      ref={containerRef}
      className="slide-scale-root"
      style={
        fixedScale !== null
          ? { width: BASE_W * fixedScale, height: BASE_H * fixedScale }
          : { width: '100%', height: '100%' }
      }
      onClick={() => {
        if (editable && activeTool === 'select') {
          onSelectElement?.(null);
          onSelectBlock?.(null);
        }
      }}
    >
      <div
        ref={frameRef}
        className={`slide-frame-1920 ${isDarkTheme ? 'theme-dark' : 'theme-light'} ${
          editable && activeTool === 'text' ? 'tool-text-active' : ''
        }`}
        style={customFrameVars}
        onClick={(e) => {
          if (!editable) return;
          if (activeTool === 'text') {
            e.stopPropagation();
            const { x, y } = getCanvasCoords(e);
            onCreateTextAt?.(x, y);
          }
        }}
        onDoubleClick={(e) => {
          if (!editable || activeTool !== 'select') return;
          const t = e.target;
          if (
            t?.closest?.(
              '.inline-editable, .inline-input-overlay, .canvas-el-item, .movable-handle-bar, .movable-resize-se, .movable-resize-e, .movable-resize-s'
            )
          ) {
            return;
          }
          e.stopPropagation();
          const { x, y } = getCanvasCoords(e);
          onCreateTextAt?.(x, y);
        }}
      >
        {showTopBar && <div className="slide-top-accent-bar" />}
        <div
          className="slide-body-area"
          style={{
            ...(fontScale !== 1 ? { zoom: fontScale } : {}),
            ...(editable && activeTool === 'text' ? { pointerEvents: 'none' } : {}),
          }}
        >
          {renderBody()}
        </div>

        {showGrid && editable && <div className="canvas-grid-overlay" />}
        {showGuides && editable && (
          <div className="canvas-guides-overlay">
            <div className="canvas-guide-safe" />
            <div className="canvas-guide-center-v" />
            <div className="canvas-guide-center-h" />
          </div>
        )}

        <FreeElementsLayer
          elements={slide.elements || []}
          scale={scale}
          editable={editable}
          selectedElementId={selectedElementId}
          autoEditElementId={autoEditElementId}
          snapToGrid={snapToGrid}
          onSelectElement={onSelectElement}
          onClearAutoEdit={onClearAutoEdit}
          onChangeElement={handleUpdateFreeElement}
          onDeleteElement={handleDeleteFreeElement}
        />

        {showFooter && (
          <footer className="slide-footer">
            <div className="slide-footer-left">
              <span className="slide-footer-brand-dot" />
              <span>AEROPOSTAL · CURSO AVIÓNICA MD-80 · 40 HORAS</span>
              <span style={{ opacity: 0.45 }}>|</span>
              <span>{moduleCode}</span>
            </div>
            <div className="slide-footer-right">
              {slideIndex} / {totalSlides}
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
