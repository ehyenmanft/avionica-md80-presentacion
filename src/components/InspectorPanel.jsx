import React from 'react';
import { Image as ImageIcon, Plus, Trash2, XCircle } from 'lucide-react';
import {
  LAYOUT_OPTIONS,
  getBulletText,
  getCardFields,
  getSlideBadge,
  getSlideCallout,
  getSlideNotes,
  getStepFields,
} from '../utils/courseLoader.js';

function EditableStringList({
  title,
  items = [],
  placeholder = 'Nuevo elemento...',
  addLabel = 'Añadir',
  onChange,
}) {
  return (
    <div className="inspector-section">
      <div className="inspector-section-title">
        <span>
          {title} ({items.length})
        </span>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => onChange([...items, placeholder])}
        >
          <Plus size={12} /> {addLabel}
        </button>
      </div>

      {items.map((item, idx) => (
        <div key={idx} className="inspector-item-box">
          <div className="inspector-item-row">
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 11,
                color: 'var(--aero-blue-dark)',
              }}
            >
              #{idx + 1}
            </span>
            <button
              type="button"
              className="btn btn-danger-outline btn-icon"
              title="Eliminar"
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
            >
              <Trash2 size={12} />
            </button>
          </div>
          <textarea
            className="field-textarea"
            rows={2}
            value={getBulletText(item)}
            onChange={(e) => {
              const next = [...items];
              next[idx] = e.target.value;
              onChange(next);
            }}
          />
        </div>
      ))}
    </div>
  );
}

export default function InspectorPanel({
  slide,
  onChangeSlide,
  onOpenAssetPicker,
}) {
  if (!slide) {
    return (
      <aside className="sidebar-right">
        <div className="panel-header">
          <span className="panel-header-title">Inspector de Lámina</span>
        </div>
        <div style={{ padding: 20, color: 'var(--aero-muted)', fontSize: 13 }}>
          Selecciona o crea una lámina para editar sus propiedades.
        </div>
      </aside>
    );
  }

  const updateField = (key, value) => {
    onChangeSlide({ ...slide, [key]: value });
  };

  const bullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const cards = Array.isArray(slide.cards) ? slide.cards : [];
  const steps = Array.isArray(slide.steps) ? slide.steps : [];
  const callout = getSlideCallout(slide);
  const badgeVal = getSlideBadge(slide);
  const badgeKey =
    'badge' in slide
      ? 'badge'
      : 'kicker' in slide
      ? 'kicker'
      : 'ataRef' in slide
      ? 'ataRef'
      : 'badge';
  const notesVal = getSlideNotes(slide);
  const notesKey =
    'speakerNotes' in slide
      ? 'speakerNotes'
      : 'notes' in slide
      ? 'notes'
      : 'speakerNotes';

  // Detect two-column data source
  const colMode =
    slide.left || slide.right
      ? 'leftRight'
      : slide.leftColumn || slide.rightColumn
      ? 'leftRightColumn'
      : Array.isArray(slide.columns)
      ? 'columnsArray'
      : null;

  const leftColObj =
    colMode === 'leftRight'
      ? slide.left || { heading: '', bullets: [] }
      : colMode === 'leftRightColumn'
      ? slide.leftColumn || { heading: '', bullets: [] }
      : colMode === 'columnsArray'
      ? slide.columns?.[0] || { heading: '', bullets: [] }
      : null;

  const rightColObj =
    colMode === 'leftRight'
      ? slide.right || { heading: '', bullets: [] }
      : colMode === 'leftRightColumn'
      ? slide.rightColumn || { heading: '', bullets: [] }
      : colMode === 'columnsArray'
      ? slide.columns?.[1] || { heading: '', bullets: [] }
      : null;

  const updateColumnSide = (side, nextObj) => {
    if (colMode === 'leftRight') {
      updateField(side === 'left' ? 'left' : 'right', nextObj);
    } else if (colMode === 'leftRightColumn') {
      updateField(side === 'left' ? 'leftColumn' : 'rightColumn', nextObj);
    } else if (colMode === 'columnsArray') {
      const nextCols = [...(slide.columns || [{}, {}])];
      nextCols[side === 'left' ? 0 : 1] = nextObj;
      updateField('columns', nextCols);
    }
  };

  const preKey = 'tools' in slide ? 'tools' : 'preconditions';
  const preItems = Array.isArray(slide[preKey]) ? slide[preKey] : [];

  const handleClearCallout = () => {
    const next = { ...slide };
    delete next.callout;
    delete next.caution;
    delete next.safetyNote;
    delete next.footerNote;
    onChangeSlide(next);
  };

  const handleUpdateCallout = (patch) => {
    const base = callout || { type: 'info', title: 'Nota Técnica', text: '' };
    const next = { ...slide, callout: { ...base, ...patch } };
    delete next.caution;
    delete next.safetyNote;
    delete next.footerNote;
    onChangeSlide(next);
  };

  return (
    <aside className="sidebar-right">
      <div className="panel-header">
        <span className="panel-header-title">Inspector Técnico</span>
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 11,
            color: 'var(--aero-muted)',
          }}
        >
          {slide.id}
        </span>
      </div>

      <div className="inspector-scroll">
        {/* Diseño y Encabezado */}
        <div className="inspector-section">
          <div className="inspector-section-title">Estructura & Encabezado</div>

          <label className="field-label">
            Layout (16:9)
            <select
              className="field-select"
              value={slide.layout || 'split-image'}
              onChange={(e) => updateField('layout', e.target.value)}
            >
              {LAYOUT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="field-label">
            Badge / Etiqueta / ATA Ref
            <input
              type="text"
              className="field-input"
              value={badgeVal}
              onChange={(e) => updateField(badgeKey, e.target.value)}
              placeholder="Ej: ATA 31 · EFIS"
            />
          </label>

          {('objective' in slide || slide.layout !== 'cover') && (
            <label className="field-label">
              Objetivo (etiqueta superior)
              <input
                type="text"
                className="field-input"
                value={slide.objective || ''}
                onChange={(e) => updateField('objective', e.target.value)}
                placeholder="Ej: Componentes / BITE / Caza Fallas / WDM"
              />
            </label>
          )}

          {('hours' in slide || slide.layout === 'section-cover') && (
            <label className="field-label">
              Horas asignadas (Portada de Módulo)
              <input
                type="number"
                min={0}
                max={40}
                className="field-input"
                value={slide.hours ?? ''}
                onChange={(e) =>
                  updateField('hours', e.target.value === '' ? undefined : Number(e.target.value))
                }
                placeholder="Ej: 9"
              />
            </label>
          )}

          <label className="field-label">
            Título
            <input
              type="text"
              className="field-input"
              value={slide.title || ''}
              onChange={(e) => updateField('title', e.target.value)}
            />
          </label>

          <label className="field-label">
            Subtítulo
            <textarea
              className="field-textarea"
              rows={2}
              value={slide.subtitle || ''}
              onChange={(e) => updateField('subtitle', e.target.value)}
            />
          </label>
        </div>

        {/* Cover Meta */}
        {(slide.meta || slide.layout === 'cover') && (
          <div className="inspector-section">
            <div className="inspector-section-title">Metadatos de Portada</div>
            {[
              ['aircraft', 'Aeronave / Sistemas'],
              ['duration', 'Duración'],
              ['reference', 'Manuales / Referencia'],
              ['instructor', 'Ponente'],
            ].map(([mk, mlabel]) => (
              <label key={mk} className="field-label">
                {mlabel}
                <input
                  type="text"
                  className="field-input"
                  value={slide.meta?.[mk] || ''}
                  onChange={(e) =>
                    updateField('meta', { ...(slide.meta || {}), [mk]: e.target.value })
                  }
                />
              </label>
            ))}
          </div>
        )}

        {/* Speaker Bio */}
        {slide.speaker && (
          <div className="inspector-section">
            <div className="inspector-section-title">Perfil del Ponente (Bio)</div>
            <label className="field-label">
              Nombre completo
              <input
                type="text"
                className="field-input"
                value={slide.speaker.name || ''}
                onChange={(e) =>
                  updateField('speaker', { ...slide.speaker, name: e.target.value })
                }
              />
            </label>
            <label className="field-label">
              Cargo / Rol
              <input
                type="text"
                className="field-input"
                value={slide.speaker.role || ''}
                onChange={(e) =>
                  updateField('speaker', { ...slide.speaker, role: e.target.value })
                }
              />
            </label>
            <label className="field-label">
              Resumen profesional
              <textarea
                className="field-textarea"
                rows={3}
                value={slide.speaker.summary || ''}
                onChange={(e) =>
                  updateField('speaker', { ...slide.speaker, summary: e.target.value })
                }
              />
            </label>

            {[
              ['licenses', 'Licencias y Habilitaciones'],
              ['experience', 'Experiencia Operacional'],
              ['training', 'Formación & Equipos de Prueba'],
            ].map(([sk, slabel]) => {
              const arr = Array.isArray(slide.speaker[sk]) ? slide.speaker[sk] : [];
              return (
                <div key={sk} className="inspector-item-box">
                  <div className="inspector-item-row">
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--aero-navy)' }}>
                      {slabel} ({arr.length})
                    </span>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        updateField('speaker', {
                          ...slide.speaker,
                          [sk]: [...arr, 'Nuevo registro...'],
                        })
                      }
                    >
                      <Plus size={12} /> Añadir
                    </button>
                  </div>
                  {arr.map((val, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                      <input
                        type="text"
                        className="field-input"
                        value={val}
                        onChange={(e) => {
                          const nextArr = [...arr];
                          nextArr[idx] = e.target.value;
                          updateField('speaker', { ...slide.speaker, [sk]: nextArr });
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-icon"
                        onClick={() =>
                          updateField('speaker', {
                            ...slide.speaker,
                            [sk]: arr.filter((_, i) => i !== idx),
                          })
                        }
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}

        {/* Practices (best-practices) */}
        {Array.isArray(slide.practices) && (
          <div className="inspector-section">
            <div className="inspector-section-title">
              <span>Tarjetas de Buenas Prácticas ({slide.practices.length})</span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() =>
                  updateField('practices', [
                    ...slide.practices,
                    {
                      category: 'ESTÁNDAR',
                      title: 'Nueva buena práctica',
                      description: 'Descripción normativa...',
                      standard: 'AMM / EWIS',
                    },
                  ])
                }
              >
                <Plus size={12} /> Añadir
              </button>
            </div>
            {slide.practices.map((pr, idx) => (
              <div key={idx} className="inspector-item-box">
                <div className="inspector-item-row">
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--aero-blue-dark)' }}>
                    Práctica #{idx + 1}
                  </span>
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-icon"
                    onClick={() =>
                      updateField(
                        'practices',
                        slide.practices.filter((_, i) => i !== idx)
                      )
                    }
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Categoría"
                    value={pr.category || ''}
                    onChange={(e) => {
                      const next = [...slide.practices];
                      next[idx] = { ...pr, category: e.target.value };
                      updateField('practices', next);
                    }}
                  />
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Estándar"
                    value={pr.standard || ''}
                    onChange={(e) => {
                      const next = [...slide.practices];
                      next[idx] = { ...pr, standard: e.target.value };
                      updateField('practices', next);
                    }}
                  />
                </div>
                <input
                  type="text"
                  className="field-input"
                  placeholder="Título"
                  value={pr.title || ''}
                  onChange={(e) => {
                    const next = [...slide.practices];
                    next[idx] = { ...pr, title: e.target.value };
                    updateField('practices', next);
                  }}
                />
                <textarea
                  className="field-textarea"
                  rows={2}
                  placeholder="Descripción"
                  value={pr.description || ''}
                  onChange={(e) => {
                    const next = [...slide.practices];
                    next[idx] = { ...pr, description: e.target.value };
                    updateField('practices', next);
                  }}
                />
              </div>
            ))}
          </div>
        )}

        {/* Imagen */}
        <div className="inspector-section">
          <div className="inspector-section-title">
            <span>Imagen / Diagrama</span>
            {slide.image?.src && (
              <button
                type="button"
                className="btn btn-danger-outline btn-sm"
                onClick={() => updateField('image', null)}
              >
                <XCircle size={12} /> Quitar
              </button>
            )}
          </div>

          {slide.image?.src && (
            <img
              src={slide.image.src}
              alt={slide.image.caption || 'Vista previa'}
              className="asset-preview-thumb"
            />
          )}

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => onOpenAssetPicker('image')}
            >
              <ImageIcon size={14} /> Elegir imagen
            </button>
          </div>

          {slide.image?.src && (
            <>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 10.5,
                  color: 'var(--aero-muted)',
                  wordBreak: 'break-all',
                }}
              >
                {slide.image.src}
              </div>

              <label className="field-label">
                Ajuste (image.fit)
                <select
                  className="field-select"
                  value={slide.image.fit || 'contain'}
                  onChange={(e) =>
                    updateField('image', { ...slide.image, fit: e.target.value })
                  }
                >
                  <option value="contain">contain (diagramas / completo)</option>
                  <option value="cover">cover (fotografía / recorte)</option>
                </select>
              </label>

              <label className="field-label">
                Pie de figura (caption)
                <input
                  type="text"
                  className="field-input"
                  value={slide.image.caption || ''}
                  onChange={(e) =>
                    updateField('image', { ...slide.image, caption: e.target.value })
                  }
                  placeholder="Ref. AMM / WDM / Figura..."
                />
              </label>
            </>
          )}

          <div
            style={{
              borderTop: '1px dashed var(--aero-surface-3)',
              paddingTop: 8,
              marginTop: 4,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div className="inspector-section-title" style={{ fontSize: 11 }}>
              <span>Imagen Secundaria (opcional)</span>
              {slide.secondaryImage?.src && (
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  onClick={() => updateField('secondaryImage', null)}
                >
                  <XCircle size={12} /> Quitar
                </button>
              )}
            </div>
            {slide.secondaryImage?.src && (
              <img
                src={slide.secondaryImage.src}
                alt={slide.secondaryImage.caption || 'Vista previa secundaria'}
                className="asset-preview-thumb"
                style={{ height: 90 }}
              />
            )}
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ justifyContent: 'center' }}
              onClick={() => onOpenAssetPicker('secondaryImage')}
            >
              <ImageIcon size={13} /> Elegir imagen secundaria
            </button>
            {slide.secondaryImage?.src && (
              <>
                <select
                  className="field-select"
                  value={slide.secondaryImage.fit || 'contain'}
                  onChange={(e) =>
                    updateField('secondaryImage', {
                      ...slide.secondaryImage,
                      fit: e.target.value,
                    })
                  }
                >
                  <option value="contain">contain</option>
                  <option value="cover">cover</option>
                </select>
                <input
                  type="text"
                  className="field-input"
                  value={slide.secondaryImage.caption || ''}
                  onChange={(e) =>
                    updateField('secondaryImage', {
                      ...slide.secondaryImage,
                      caption: e.target.value,
                    })
                  }
                  placeholder="Pie de figura secundaria..."
                />
              </>
            )}
          </div>
        </div>

        {/* Two-Column structured editor */}
        {colMode && (
          <div className="inspector-section">
            <div className="inspector-section-title">Columnas (Izquierda / Derecha)</div>
            {[
              ['left', 'Columna Izquierda', leftColObj],
              ['right', 'Columna Derecha', rightColObj],
            ].map(([side, label, colObj]) => {
              const cBullets = Array.isArray(colObj?.bullets) ? colObj.bullets : [];
              const headingKey = 'heading' in (colObj || {}) ? 'heading' : 'title';
              return (
                <div key={side} className="inspector-item-box">
                  <div className="inspector-item-row">
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--aero-navy)' }}>
                      {label}
                    </span>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        updateColumnSide(side, {
                          ...(colObj || {}),
                          bullets: [...cBullets, 'Nuevo punto...'],
                        })
                      }
                    >
                      <Plus size={12} /> Punto
                    </button>
                  </div>
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Encabezado de columna"
                    value={colObj?.heading || colObj?.title || ''}
                    onChange={(e) =>
                      updateColumnSide(side, {
                        ...(colObj || {}),
                        [headingKey]: e.target.value,
                      })
                    }
                  />
                  {cBullets.map((cb, bi) => (
                    <div key={bi} style={{ display: 'flex', gap: 5, alignItems: 'flex-start' }}>
                      <textarea
                        className="field-textarea"
                        rows={2}
                        value={getBulletText(cb)}
                        onChange={(e) => {
                          const nextB = [...cBullets];
                          nextB[bi] = e.target.value;
                          updateColumnSide(side, { ...(colObj || {}), bullets: nextB });
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-icon"
                        onClick={() =>
                          updateColumnSide(side, {
                            ...(colObj || {}),
                            bullets: cBullets.filter((_, idx) => idx !== bi),
                          })
                        }
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}

        {/* Bullets */}
        <EditableStringList
          title="Puntos / Bullets"
          items={bullets}
          placeholder="Nuevo punto técnico"
          onChange={(next) => updateField('bullets', next)}
        />

        {/* Objectives / Topics on section-cover */}
        {Array.isArray(slide.objectives) && (
          <EditableStringList
            title="Objetivos del Capítulo"
            items={slide.objectives}
            placeholder="Nuevo objetivo..."
            onChange={(next) => updateField('objectives', next)}
          />
        )}
        {Array.isArray(slide.topics) && (
          <EditableStringList
            title="Temas Cubiertos"
            items={slide.topics}
            placeholder="Nuevo tema..."
            onChange={(next) => updateField('topics', next)}
          />
        )}

        {/* Cards (including items[]) */}
        <div className="inspector-section">
          <div className="inspector-section-title">
            <span>Tarjetas / Cards ({cards.length})</span>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() =>
                updateField('cards', [
                  ...cards,
                  { tag: 'SYS', title: 'Nuevo bloque', body: 'Descripción técnica...', items: [] },
                ])
              }
            >
              <Plus size={12} /> Añadir
            </button>
          </div>

          {cards.map((c, idx) => {
            const cf = getCardFields(c, idx);
            return (
              <div key={idx} className="inspector-item-box">
                <div className="inspector-item-row">
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--aero-blue-dark)' }}>
                    Card #{idx + 1}
                  </span>
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-icon"
                    title="Eliminar tarjeta"
                    onClick={() =>
                      updateField(
                        'cards',
                        cards.filter((_, i) => i !== idx)
                      )
                    }
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <input
                  type="text"
                  className="field-input"
                  placeholder="Tag (ej: ARINC 429)"
                  value={cf.tag}
                  onChange={(e) => {
                    const next = [...cards];
                    next[idx] = { ...cf, tag: e.target.value };
                    updateField('cards', next);
                  }}
                />
                <input
                  type="text"
                  className="field-input"
                  placeholder="Título"
                  value={cf.title}
                  onChange={(e) => {
                    const next = [...cards];
                    next[idx] = { ...cf, title: e.target.value };
                    updateField('cards', next);
                  }}
                />
                <textarea
                  className="field-textarea"
                  rows={2}
                  placeholder="Contenido (body)"
                  value={cf.body}
                  onChange={(e) => {
                    const next = [...cards];
                    next[idx] = { ...cf, body: e.target.value };
                    updateField('cards', next);
                  }}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 2 }}>
                  <div className="inspector-item-row">
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--aero-muted)' }}>
                      Sub-ítems de tarjeta ({cf.items.length})
                    </span>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        const next = [...cards];
                        next[idx] = { ...cf, items: [...cf.items, 'Nuevo ítem...'] };
                        updateField('cards', next);
                      }}
                    >
                      <Plus size={11} /> Ítem
                    </button>
                  </div>
                  {cf.items.map((itText, itIdx) => (
                    <div key={itIdx} style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                      <input
                        type="text"
                        className="field-input"
                        value={itText}
                        onChange={(e) => {
                          const nextItems = [...cf.items];
                          nextItems[itIdx] = e.target.value;
                          const next = [...cards];
                          next[idx] = { ...cf, items: nextItems };
                          updateField('cards', next);
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-icon"
                        onClick={() => {
                          const next = [...cards];
                          next[idx] = {
                            ...cf,
                            items: cf.items.filter((_, j) => j !== itIdx),
                          };
                          updateField('cards', next);
                        }}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Preconditions / Tools */}
        {(preItems.length > 0 || slide.layout === 'bite-procedure') && (
          <EditableStringList
            title="Condiciones Previas / Equipos"
            items={preItems}
            placeholder="Nueva condición previa o equipo..."
            onChange={(next) => updateField(preKey, next)}
          />
        )}

        {/* Steps */}
        <div className="inspector-section">
          <div className="inspector-section-title">
            <span>Pasos BITE / Steps ({steps.length})</span>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() =>
                updateField('steps', [
                  ...steps,
                  {
                    step: String(steps.length + 1).padStart(2, '0'),
                    title: 'Paso de verificación',
                    detail: 'Detalle del procedimiento...',
                  },
                ])
              }
            >
              <Plus size={12} /> Añadir
            </button>
          </div>

          {steps.map((st, idx) => {
            const sf = getStepFields(st, idx);
            return (
              <div key={idx} className="inspector-item-box">
                <div className="inspector-item-row">
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--aero-blue-dark)' }}>
                    Paso {sf.step}
                  </span>
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-icon"
                    title="Eliminar paso"
                    onClick={() =>
                      updateField(
                        'steps',
                        steps.filter((_, i) => i !== idx)
                      )
                    }
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '68px 1fr', gap: 6 }}>
                  <input
                    type="text"
                    className="field-input"
                    value={sf.step}
                    onChange={(e) => {
                      const next = [...steps];
                      next[idx] = { ...sf, step: e.target.value };
                      updateField('steps', next);
                    }}
                  />
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Título del paso"
                    value={sf.title}
                    onChange={(e) => {
                      const next = [...steps];
                      next[idx] = { ...sf, title: e.target.value };
                      updateField('steps', next);
                    }}
                  />
                </div>
                <textarea
                  className="field-textarea"
                  rows={2}
                  placeholder="Detalle del paso"
                  value={sf.detail}
                  onChange={(e) => {
                    const next = [...steps];
                    next[idx] = { ...sf, detail: e.target.value };
                    updateField('steps', next);
                  }}
                />
              </div>
            );
          })}
        </div>

        {/* WDM/SSM extra legends (buses, logicPoints, troubleshootingTips, signals) */}
        {Array.isArray(slide.buses) && (
          <EditableStringList
            title="Buses WDM / Alimentación"
            items={slide.buses}
            placeholder="Nuevo bus..."
            onChange={(next) => updateField('buses', next)}
          />
        )}
        {Array.isArray(slide.logicPoints) && (
          <EditableStringList
            title="Puntos Lógicos SSM"
            items={slide.logicPoints}
            placeholder="Nuevo punto lógico..."
            onChange={(next) => updateField('logicPoints', next)}
          />
        )}
        {Array.isArray(slide.troubleshootingTips) && (
          <EditableStringList
            title="Tips Caza Fallas WDM"
            items={slide.troubleshootingTips}
            placeholder="Nuevo tip de diagnóstico..."
            onChange={(next) => updateField('troubleshootingTips', next)}
          />
        )}
        {Array.isArray(slide.signals) && (
          <div className="inspector-section">
            <div className="inspector-section-title">
              <span>Señales WDM / SSM ({slide.signals.length})</span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() =>
                  updateField('signals', [
                    ...slide.signals,
                    { type: 'SIGNAL', name: 'Nueva señal', path: 'Origen → Destino' },
                  ])
                }
              >
                <Plus size={12} /> Añadir
              </button>
            </div>
            {slide.signals.map((sg, idx) => (
              <div key={idx} className="inspector-item-box">
                <div className="inspector-item-row">
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--aero-blue-dark)' }}>
                    Señal #{idx + 1}
                  </span>
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-icon"
                    onClick={() =>
                      updateField(
                        'signals',
                        slide.signals.filter((_, i) => i !== idx)
                      )
                    }
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: 6 }}>
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Tipo"
                    value={sg.type || ''}
                    onChange={(e) => {
                      const next = [...slide.signals];
                      next[idx] = { ...sg, type: e.target.value };
                      updateField('signals', next);
                    }}
                  />
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Nombre"
                    value={sg.name || ''}
                    onChange={(e) => {
                      const next = [...slide.signals];
                      next[idx] = { ...sg, name: e.target.value };
                      updateField('signals', next);
                    }}
                  />
                </div>
                <textarea
                  className="field-textarea"
                  rows={2}
                  placeholder="Ruta / pines / comportamiento"
                  value={sg.path || ''}
                  onChange={(e) => {
                    const next = [...slide.signals];
                    next[idx] = { ...sg, path: e.target.value };
                    updateField('signals', next);
                  }}
                />
              </div>
            ))}
          </div>
        )}

        {/* Callout */}
        <div className="inspector-section">
          <div className="inspector-section-title">
            <span>Callout / Advertencia</span>
            {callout ? (
              <button
                type="button"
                className="btn btn-danger-outline btn-sm"
                onClick={handleClearCallout}
              >
                <XCircle size={12} /> Quitar
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() =>
                  handleUpdateCallout({
                    type: 'info',
                    title: 'Referencia AMM / EWIS',
                    text: 'Ingrese nota de precaución o referencia técnica...',
                  })
                }
              >
                <Plus size={12} /> Añadir
              </button>
            )}
          </div>

          {callout && (
            <>
              <label className="field-label">
                Tipo
                <select
                  className="field-select"
                  value={callout.type || 'info'}
                  onChange={(e) => handleUpdateCallout({ type: e.target.value })}
                >
                  <option value="info">info (Azul Aeropostal)</option>
                  <option value="bite">bite (Procedimiento BITE)</option>
                  <option value="warning">warning (Precaución)</option>
                  <option value="danger">danger / ewis (Seguridad Crítica)</option>
                </select>
              </label>
              <label className="field-label">
                Título del Callout
                <input
                  type="text"
                  className="field-input"
                  value={callout.title}
                  onChange={(e) => handleUpdateCallout({ title: e.target.value })}
                />
              </label>
              <label className="field-label">
                Texto
                <textarea
                  className="field-textarea"
                  rows={3}
                  value={callout.text}
                  onChange={(e) => handleUpdateCallout({ text: e.target.value })}
                />
              </label>
            </>
          )}
        </div>

        {/* Speaker Notes */}
        <div className="inspector-section">
          <div className="inspector-section-title">Notas del Ponente</div>
          <textarea
            className="field-textarea"
            rows={4}
            value={notesVal}
            onChange={(e) => updateField(notesKey, e.target.value)}
            placeholder="Notas privadas visibles en Modo Presentar..."
          />
        </div>
      </div>
    </aside>
  );
}
