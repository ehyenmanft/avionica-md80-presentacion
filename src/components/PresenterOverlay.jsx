import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  List,
  Maximize2,
  Minimize2,
  StickyNote,
  X,
} from 'lucide-react';
import SlideCanvas from './SlideCanvas.jsx';
const Aircraft3DViewer = React.lazy(() => import('./Aircraft3DViewer.jsx'));
import { findComponentForSlide } from '../data/md80ModelData.js';
import { getSlideNotes } from '../utils/courseLoader.js';
import { stripRichHtml } from '../utils/richText.js';

export default function PresenterOverlay({
  modules = [],
  flatSlides,
  initialIndex = 0,
  onClose,
  standalone = false,
}) {
  const overlayRef = useRef(null);
  const [index, setIndex] = useState(
    Math.max(0, Math.min(initialIndex, Math.max(0, flatSlides.length - 1)))
  );
  const [showNotes, setShowNotes] = useState(false);
  const [showIndex, setShowIndex] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [show3D, setShow3D] = useState(false);

  const currentItem = flatSlides[index] || null;
  const total = flatSlides.length;
  const matchedComp = findComponentForSlide(currentItem?.slide, currentItem?.moduleId);

  const groupedModules = useMemo(() => {
    const map = new Map();
    flatSlides.forEach((item, flatIdx) => {
      const key = item.moduleId || 'curso';
      if (!map.has(key)) {
        map.set(key, {
          moduleId: key,
          moduleCode: item.moduleCode || key.toUpperCase(),
          moduleTitle: item.moduleTitle || '',
          moduleHours: item.moduleHours ?? 0,
          items: [],
        });
      }
      map.get(key).items.push({ ...item, flatIndex: flatIdx });
    });
    return Array.from(map.values());
  }, [flatSlides]);

  useEffect(() => {
    const el = overlayRef.current;
    if (!standalone && el && el.requestFullscreen) {
      el.requestFullscreen().catch(() => {
        // Fallback smoothly to fixed 100vw/100vh overlay if browser blocks auto-fullscreen
      });
    }

    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, [standalone]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (show3D) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        setIndex((i) => Math.min(total - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setIndex(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setIndex(Math.max(0, total - 1));
      } else if (e.key === 'Escape') {
        if (showIndex) {
          e.preventDefault();
          setShowIndex(false);
        } else if (!standalone && onClose) {
          e.preventDefault();
          onClose();
        }
      } else if (e.key === 'n' || e.key === 'N') {
        setShowNotes((v) => !v);
      } else if (e.key === 'm' || e.key === 'M') {
        setShowIndex((v) => !v);
      } else if (e.key === 'f' || e.key === 'F') {
        if (!document.fullscreenElement) {
          overlayRef.current?.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [total, onClose, show3D, showIndex, standalone]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      overlayRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div ref={overlayRef} className="presenter-overlay">
      <div className="presenter-stage">
        {currentItem ? (
          <SlideCanvas
            slide={currentItem.slide}
            moduleCode={currentItem.moduleCode}
            moduleHours={currentItem.moduleHours}
            slideIndex={index + 1}
            totalSlides={total}
            editable={false}
          />
        ) : (
          <div style={{ color: '#CFDEFF', fontFamily: 'var(--font-display)', fontSize: 20 }}>
            No hay láminas para presentar.
          </div>
        )}
      </div>

      {showIndex && (
        <div className="presenter-index-drawer">
          <div className="presenter-index-header">
            <span>
              Índice del Curso · {groupedModules.length} Módulos · {total} Láminas
            </span>
            <button
              type="button"
              className="btn btn-ghost-dark btn-sm"
              onClick={() => setShowIndex(false)}
              title="Cerrar índice (Esc / M)"
            >
              <X size={14} /> Cerrar
            </button>
          </div>
          <div className="presenter-index-grid">
            {groupedModules.map((mod) => (
              <div key={mod.moduleId} className="presenter-index-mod">
                <div className="presenter-index-mod-head">
                  <strong>{mod.moduleCode}</strong>
                  <span>{mod.moduleTitle}</span>
                  <em>
                    {mod.moduleHours}h · {mod.items.length}
                  </em>
                </div>
                <div className="presenter-index-slides">
                  {mod.items.map((item) => {
                    const isActive = item.flatIndex === index;
                    const titleText =
                      stripRichHtml(item.slide?.title || '') || `Lámina ${item.flatIndex + 1}`;
                    return (
                      <button
                        key={item.slide?.id || item.flatIndex}
                        type="button"
                        className={`presenter-index-slide ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          setIndex(item.flatIndex);
                          setShowIndex(false);
                        }}
                      >
                        <span className="presenter-index-num">
                          {String(item.flatIndex + 1).padStart(2, '0')}
                        </span>
                        <span className="presenter-index-title">{titleText}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showNotes && (
        <div className="presenter-notes-drawer">
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 12,
              color: '#93C5FD',
              marginBottom: 4,
              textTransform: 'uppercase',
            }}
          >
            Notas del Ponente · {currentItem?.moduleCode} — {stripRichHtml(currentItem?.slide?.title || '')}
          </div>
          <div>
            {getSlideNotes(currentItem?.slide).trim()
              ? getSlideNotes(currentItem?.slide)
              : 'Sin notas registradas para esta lámina.'}
          </div>
        </div>
      )}

      <div className="presenter-hud">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 13,
              fontWeight: 600,
              background: '#0072CE',
              padding: '4px 10px',
              borderRadius: 6,
            }}
          >
            {currentItem?.moduleCode || 'MD-80'}
          </span>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14 }}>
            {stripRichHtml(currentItem?.slide?.title || '') || 'Presentación'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            className="btn btn-ghost-dark btn-sm"
            disabled={index <= 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
          >
            <ChevronLeft size={16} /> Anterior
          </button>

          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 13,
              minWidth: 74,
              textAlign: 'center',
              color: '#CFDEFF',
            }}
          >
            {total > 0 ? `${index + 1} / ${total}` : '0 / 0'}
          </span>

          <button
            type="button"
            className="btn btn-ghost-dark btn-sm"
            disabled={index >= total - 1}
            onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}
          >
            Siguiente <ChevronRight size={16} />
          </button>

          <button
            type="button"
            className="btn btn-3d btn-sm"
            onClick={() => setShow3D(true)}
            title={
              matchedComp
                ? `Ver "${matchedComp.name}" resaltado en el modelo 3D`
                : 'Abrir modelo 3D interactivo del MD-80'
            }
          >
            <Box size={15} />{' '}
            {matchedComp
              ? `Ver en Modelo 3D · ${matchedComp.shortName}`
              : 'Ver en Modelo 3D'}
          </button>

          <button
            type="button"
            className={`btn btn-ghost-dark btn-sm ${showIndex ? 'active' : ''}`}
            onClick={() => setShowIndex((v) => !v)}
            title="Índice de módulos y láminas (tecla M)"
          >
            <List size={15} /> Índice
          </button>

          <button
            type="button"
            className={`btn btn-ghost-dark btn-sm ${showNotes ? 'active' : ''}`}
            onClick={() => setShowNotes((v) => !v)}
            title="Mostrar/ocultar notas (tecla N)"
          >
            <StickyNote size={15} /> Notas
          </button>

          <button
            type="button"
            className="btn btn-ghost-dark btn-sm"
            onClick={toggleFullscreen}
            title="Alternar pantalla completa (tecla F)"
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>

          {!standalone && onClose && (
            <button
              type="button"
              className="btn btn-accent btn-sm"
              onClick={onClose}
              title="Salir (ESC)"
            >
              <X size={15} /> Salir
            </button>
          )}
        </div>
      </div>

      {show3D && (
        <Suspense
          fallback={
            <div
              className="viewer3d-overlay"
              style={{ display: 'grid', placeItems: 'center', color: '#93C5FD', fontWeight: 700 }}
            >
              Cargando visor 3D MD-80...
            </div>
          }
        >
          <Aircraft3DViewer
            modules={modules}
            initialComponentId={matchedComp?.id || null}
            closeLabel="Volver a la Presentación (Esc)"
            onJumpToSlide={(modId, slideId) => {
              const targetIdx = flatSlides.findIndex(
                (item) => item.moduleId === modId && item.slide.id === slideId
              );
              if (targetIdx !== -1) setIndex(targetIdx);
              setShow3D(false);
            }}
            onClose={() => setShow3D(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
