import React, { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-react';
import { stripRichHtml } from '../utils/richText.js';

const FRIENDLY_MODULE_NAMES = {
  intro: 'Introducción',
  ata31: 'ATA 31 · Indicación',
  ata23: 'ATA 23 · Comunicaciones',
  ata34: 'ATA 34 · Navegación',
  ata22: 'ATA 22 · Vuelo Automático',
  cierre: 'Cierre · Evaluación y Clausura',
};

export default function EditorSidebar({
  modules,
  selectedModuleId,
  selectedSlideId,
  dirtyModules,
  onSelectSlide,
  onAddSlide,
  onDuplicateSlide,
  onMoveSlide,
  onDeleteSlide,
}) {
  const scrollRef = useRef(null);
  let globalCounter = 0;

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const activeEl = container.querySelector('.slide-item.active');
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedModuleId, selectedSlideId]);

  return (
    <aside className="sidebar-left">
      <div className="panel-header">
        <span className="panel-header-title">Módulos & Láminas</span>
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 11,
            fontWeight: 600,
            color: 'var(--aero-blue-dark)',
          }}
        >
          {modules.reduce((acc, m) => acc + (m.slides?.length || 0), 0)} láminas
        </span>
      </div>

      <div ref={scrollRef} className="sidebar-scroll">
        {modules.map((mod) => {
          const isDirty = dirtyModules?.has(mod.moduleId);
          const isCurrentModule = mod.moduleId === selectedModuleId;
          const slides = mod.slides || [];

          return (
            <section key={mod.moduleId} className="module-group">
              <div className={`module-group-header ${isCurrentModule ? 'active-mod' : ''}`}>
                <div className="module-group-title">
                  <span className="module-code-tag">
                    {mod.moduleCode}
                    {isDirty ? ' · ●' : ''}
                  </span>
                  <span className="module-name" title={mod.moduleTitle}>
                    {FRIENDLY_MODULE_NAMES[mod.moduleId] || mod.moduleTitle}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span className="module-hours-badge">{mod.hours}h</span>
                  <button
                    type="button"
                    className="btn btn-ghost-dark btn-icon"
                    title={`Nueva lámina en ${mod.moduleCode}`}
                    onClick={() => onAddSlide(mod.moduleId)}
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>

              <div className="module-slides-list">
                {slides.length === 0 ? (
                  <div className="slide-empty-notice">
                    Sin láminas cargadas.
                    <div style={{ marginTop: 6 }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => onAddSlide(mod.moduleId)}
                      >
                        <Plus size={13} /> + Nueva lámina
                      </button>
                    </div>
                  </div>
                ) : (
                  slides.map((slide, idx) => {
                    globalCounter += 1;
                    const isSelected =
                      isCurrentModule && slide.id === selectedSlideId;

                    return (
                      <div
                        key={slide.id || idx}
                        className={`slide-item ${isSelected ? 'active' : ''}`}
                        onClick={() => onSelectSlide(mod.moduleId, slide.id)}
                      >
                        <div className="slide-item-top">
                          <span className="slide-item-num">
                            {String(globalCounter).padStart(2, '0')}
                          </span>
                          <div className="slide-item-meta">
                            <div className="slide-item-title">
                              {stripRichHtml(slide.title) || 'Sin título'}
                            </div>
                            <div className="slide-item-layout">
                              {slide.layout} · #{idx + 1}
                            </div>
                          </div>
                        </div>

                        <div
                          className="slide-item-actions"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="btn btn-outline btn-icon"
                            title="Subir"
                            disabled={idx === 0}
                            onClick={() => onMoveSlide(mod.moduleId, slide.id, -1)}
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-icon"
                            title="Bajar"
                            disabled={idx === slides.length - 1}
                            onClick={() => onMoveSlide(mod.moduleId, slide.id, 1)}
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-icon"
                            title="Duplicar lámina"
                            onClick={() => onDuplicateSlide(mod.moduleId, slide.id)}
                          >
                            <Copy size={12} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-icon"
                            title="Eliminar lámina"
                            onClick={() => onDeleteSlide(mod.moduleId, slide.id)}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>
    </aside>
  );
}
