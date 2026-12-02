import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  CircleAlert,
  Download,
  Edit3,
  Eye,
  Play,
  Save,
} from 'lucide-react';
import {
  MODULE_DEFAULTS,
  buildOrderedModules,
  createNewSlide,
} from './utils/courseLoader.js';
import SlideCanvas from './components/SlideCanvas.jsx';
import EditorSidebar from './components/EditorSidebar.jsx';
import InspectorPanel from './components/InspectorPanel.jsx';
import AssetPickerModal from './components/AssetPickerModal.jsx';
import PresenterOverlay from './components/PresenterOverlay.jsx';
import ExportModal from './components/ExportModal.jsx';
import EditorRibbon from './components/EditorRibbon.jsx';
import RichTextToolbar from './components/RichTextToolbar.jsx';
const Aircraft3DViewer = React.lazy(() => import('./components/Aircraft3DViewer.jsx'));
import { stripRichHtml } from './utils/richText.js';

const INITIAL_GLOB = import.meta.glob('./data/slides/*.json', { eager: true });

function findInitialSelection(modules) {
  for (const mod of modules) {
    if (mod.slides && mod.slides.length > 0) {
      return { moduleId: mod.moduleId, slideId: mod.slides[0].id };
    }
  }
  return { moduleId: modules[0]?.moduleId || 'intro', slideId: null };
}

const STORAGE_KEY = 'md80_course_modules_v1';

function loadInitialModules() {
  const baseModules = buildOrderedModules(INITIAL_GLOB);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return baseModules;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === baseModules.length) {
      const valid = parsed.every((m) => m && m.moduleId && Array.isArray(m.slides) && m.slides.length > 0);
      if (valid) return parsed;
    }
  } catch {
    // ignore corrupt localStorage
  }
  return baseModules;
}

export default function App() {
  const [modules, setModules] = useState(loadInitialModules);
  const [selection, setSelection] = useState(() => findInitialSelection(loadInitialModules()));
  const [dirtyModules, setDirtyModules] = useState(() => new Set());
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved | error
  const [saveMessage, setSaveMessage] = useState('');
  const [autoSave, setAutoSave] = useState(false);
  const [editMode, setEditMode] = useState(true);
  const [presenterOpen, setPresenterOpen] = useState(false);
  const [presenterStartIndex, setPresenterStartIndex] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [viewer3DOpen, setViewer3DOpen] = useState(false);
  const [assetModalTarget, setAssetModalTarget] = useState(null); // null | 'image' | 'secondaryImage'
  const [historyPast, setHistoryPast] = useState([]);
  const [historyFuture, setHistoryFuture] = useState([]);
  const [clipboardSlide, setClipboardSlide] = useState(null);
  const [showLeftSidebar, setShowLeftSidebar] = useState(true);
  const [showRightSidebar, setShowRightSidebar] = useState(true);
  const [canvasZoom, setCanvasZoom] = useState(null);
  const [selectedElementId, setSelectedElementId] = useState(null);
  const [selectedBlockKey, setSelectedBlockKey] = useState(null);
  const [activeTool, setActiveTool] = useState('select'); // 'select' | 'text'
  const [autoEditElementId, setAutoEditElementId] = useState(null);
  const [showGrid, setShowGrid] = useState(false);
  const [showGuides, setShowGuides] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(true);

  const autoSaveTimerRef = useRef(null);

  // Vite HMR: sync non-dirty modules automatically when JSON files change on disk
  useEffect(() => {
    if (!import.meta.hot) return undefined;
    const handleSlidesChanged = ({ moduleId, data }) => {
      if (!moduleId || !data || dirtyModules.has(moduleId)) return;
      const defaults = MODULE_DEFAULTS[moduleId] || {};
      const normalized = {
        ...defaults,
        ...data,
        moduleId,
        moduleCode: data.moduleCode || defaults.moduleCode,
        moduleTitle: data.moduleTitle || data.title || defaults.moduleTitle,
        hours: typeof data.hours === 'number' ? data.hours : defaults.hours,
        slides: Array.isArray(data.slides) ? data.slides : [],
      };
      setModules((prev) =>
        prev.map((m) => (m.moduleId === moduleId ? normalized : m))
      );
      setSelection((prevSel) => {
        if (prevSel.slideId) return prevSel;
        if (normalized.slides.length > 0) {
          return { moduleId, slideId: normalized.slides[0].id };
        }
        return prevSel;
      });
    };
    import.meta.hot.on('md80:slides-changed', handleSlidesChanged);
    return () => {
      import.meta.hot?.off?.('md80:slides-changed', handleSlidesChanged);
    };
  }, [dirtyModules]);

  // Flat list of all slides in strict module order
  const flatSlides = useMemo(() => {
    const list = [];
    for (const mod of modules) {
      for (const slide of mod.slides || []) {
        list.push({
          moduleId: mod.moduleId,
          moduleCode: mod.moduleCode,
          moduleHours: mod.hours,
          slide,
        });
      }
    }
    return list;
  }, [modules]);

  const totalHours = useMemo(
    () => modules.reduce((sum, m) => sum + (Number(m.hours) || 0), 0),
    [modules]
  );

  const currentModule = useMemo(
    () => modules.find((m) => m.moduleId === selection.moduleId) || modules[0],
    [modules, selection.moduleId]
  );

  const currentSlide = useMemo(() => {
    if (!currentModule) return null;
    return (
      (currentModule.slides || []).find((s) => s.id === selection.slideId) ||
      currentModule.slides?.[0] ||
      null
    );
  }, [currentModule, selection.slideId]);

  const currentFlatIndex = useMemo(() => {
    if (!currentSlide) return 0;
    const idx = flatSlides.findIndex(
      (item) =>
        item.moduleId === currentModule?.moduleId &&
        item.slide.id === currentSlide.id
    );
    return idx >= 0 ? idx : 0;
  }, [flatSlides, currentModule, currentSlide]);

  const markDirty = useCallback((moduleId) => {
    setDirtyModules((prev) => {
      const next = new Set(prev);
      next.add(moduleId);
      return next;
    });
    setSaveState('idle');
  }, []);

  const saveModulesToDisk = useCallback(
    async (targetModuleIds = null) => {
      const idsToSave = targetModuleIds
        ? Array.from(targetModuleIds)
        : Array.from(dirtyModules);

      if (idsToSave.length === 0 && currentModule) {
        idsToSave.push(currentModule.moduleId);
      }
      if (idsToSave.length === 0) return;

      setSaveState('saving');
      setSaveMessage('');

      try {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(modules));
        } catch {
          // ignore storage quota errors
        }

        let savedToServer = false;
        try {
          for (const modId of idsToSave) {
            const modObj = modules.find((m) => m.moduleId === modId);
            if (!modObj) continue;
            const res = await fetch('/api/save-module', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                moduleId: modId,
                data: {
                  moduleId: modObj.moduleId,
                  moduleCode: modObj.moduleCode,
                  moduleTitle: modObj.moduleTitle,
                  hours: modObj.hours,
                  slides: modObj.slides,
                },
              }),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const result = await res.json();
            if (!result.ok) {
              throw new Error(result.error || `Error guardando ${modId}`);
            }
          }
          savedToServer = true;
        } catch {
          // Static hosting (GitHub Pages): persisted cleanly in browser localStorage
        }

        setDirtyModules((prev) => {
          const next = new Set(prev);
          idsToSave.forEach((id) => next.delete(id));
          return next;
        });
        setSaveState('saved');
        setSaveMessage(
          savedToServer
            ? `Guardado en disco (${idsToSave.join(', ')})`
            : 'Guardado en navegador (modo online)'
        );
      } catch (err) {
        setSaveState('error');
        setSaveMessage(err.message || 'Error al guardar');
      }
    },
    [dirtyModules, modules, currentModule]
  );

  // Auto-save debounce
  useEffect(() => {
    if (!autoSave || dirtyModules.size === 0) return undefined;
    clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      saveModulesToDisk(dirtyModules);
    }, 900);
    return () => clearTimeout(autoSaveTimerRef.current);
  }, [autoSave, dirtyModules, modules, saveModulesToDisk]);

  // Slide mutations with undo/redo snapshot
  const pushUndoSnapshot = useCallback(() => {
    const snap = {
      modules: JSON.parse(JSON.stringify(modules)),
      selection: { ...selection },
      dirty: Array.from(dirtyModules),
    };
    setHistoryPast((prev) => [...prev.slice(-39), snap]);
    setHistoryFuture([]);
  }, [modules, selection, dirtyModules]);

  const handleUndo = useCallback(() => {
    if (historyPast.length === 0) return;
    const prevSnap = historyPast[historyPast.length - 1];
    const currSnap = {
      modules: JSON.parse(JSON.stringify(modules)),
      selection: { ...selection },
      dirty: Array.from(dirtyModules),
    };
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [currSnap, ...f.slice(0, 39)]);
    setModules(prevSnap.modules);
    setSelection(prevSnap.selection);
    setDirtyModules(new Set(prevSnap.dirty));
    setSaveState('idle');
  }, [historyPast, modules, selection, dirtyModules]);

  const handleRedo = useCallback(() => {
    if (historyFuture.length === 0) return;
    const nextSnap = historyFuture[0];
    const currSnap = {
      modules: JSON.parse(JSON.stringify(modules)),
      selection: { ...selection },
      dirty: Array.from(dirtyModules),
    };
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p.slice(-39), currSnap]);
    setModules(nextSnap.modules);
    setSelection(nextSnap.selection);
    setDirtyModules(new Set(nextSnap.dirty));
    setSaveState('idle');
  }, [historyFuture, modules, selection, dirtyModules]);

  const handleSelectElement = useCallback((elId) => {
    setSelectedElementId(elId);
    if (elId) setSelectedBlockKey(null);
  }, []);

  const handleSelectBlock = useCallback((blockKey) => {
    setSelectedBlockKey(blockKey);
    if (blockKey) setSelectedElementId(null);
  }, []);

  const handleSelectSlide = (moduleId, slideId) => {
    setSelectedElementId(null);
    setSelectedBlockKey(null);
    setSelection({ moduleId, slideId });
  };

  const handleUpdateCurrentSlide = (updatedSlide) => {
    if (!currentModule || !currentSlide) return;
    pushUndoSnapshot();
    setModules((prev) =>
      prev.map((m) => {
        if (m.moduleId !== currentModule.moduleId) return m;
        return {
          ...m,
          slides: m.slides.map((s) => (s.id === currentSlide.id ? updatedSlide : s)),
        };
      })
    );
    markDirty(currentModule.moduleId);
  };

  const handleAddSlide = (moduleId) => {
    pushUndoSnapshot();
    const targetMod = modules.find((m) => m.moduleId === moduleId);
    const nextIdx = (targetMod?.slides?.length || 0) + 1;
    const freshSlide = createNewSlide(moduleId, nextIdx);

    setModules((prev) =>
      prev.map((m) =>
        m.moduleId === moduleId
          ? { ...m, slides: [...(m.slides || []), freshSlide] }
          : m
      )
    );
    setSelection({ moduleId, slideId: freshSlide.id });
    markDirty(moduleId);
  };

  const handleDuplicateSlide = (moduleId, slideId) => {
    const targetMod = modules.find((m) => m.moduleId === moduleId);
    if (!targetMod) return;
    const idx = targetMod.slides.findIndex((s) => s.id === slideId);
    if (idx === -1) return;

    pushUndoSnapshot();
    const orig = targetMod.slides[idx];
    const cloned = {
      ...JSON.parse(JSON.stringify(orig)),
      id: `${orig.id}-copy-${Date.now().toString(36)}`,
      title: `${orig.title} (Copia)`,
    };

    const nextSlides = [...targetMod.slides];
    nextSlides.splice(idx + 1, 0, cloned);

    setModules((prev) =>
      prev.map((m) => (m.moduleId === moduleId ? { ...m, slides: nextSlides } : m))
    );
    setSelection({ moduleId, slideId: cloned.id });
    markDirty(moduleId);
  };

  const handleMoveSlide = (moduleId, slideId, delta) => {
    const targetMod = modules.find((m) => m.moduleId === moduleId);
    if (!targetMod) return;
    const idx = targetMod.slides.findIndex((s) => s.id === slideId);
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= targetMod.slides.length) return;

    pushUndoSnapshot();
    const nextSlides = [...targetMod.slides];
    const [moved] = nextSlides.splice(idx, 1);
    nextSlides.splice(nextIdx, 0, moved);

    setModules((prev) =>
      prev.map((m) => (m.moduleId === moduleId ? { ...m, slides: nextSlides } : m))
    );
    markDirty(moduleId);
  };

  const handleDeleteSlide = (moduleId, slideId) => {
    const targetMod = modules.find((m) => m.moduleId === moduleId);
    if (!targetMod) return;
    const idx = targetMod.slides.findIndex((s) => s.id === slideId);
    if (idx === -1) return;

    pushUndoSnapshot();
    const nextSlides = targetMod.slides.filter((s) => s.id !== slideId);
    setModules((prev) =>
      prev.map((m) => (m.moduleId === moduleId ? { ...m, slides: nextSlides } : m))
    );

    if (selection.moduleId === moduleId && selection.slideId === slideId) {
      const fallback = nextSlides[Math.max(0, idx - 1)] || null;
      setSelection({ moduleId, slideId: fallback ? fallback.id : null });
    }
    markDirty(moduleId);
  };

  const handleCopySlide = () => {
    if (!currentSlide) return;
    setClipboardSlide(JSON.parse(JSON.stringify(currentSlide)));
  };

  const handlePasteSlide = () => {
    if (!clipboardSlide || !currentModule) return;
    pushUndoSnapshot();
    const targetId = currentModule.moduleId;
    const slides = currentModule.slides || [];
    const curIdx = slides.findIndex((s) => s.id === currentSlide?.id);
    const insertAt = curIdx >= 0 ? curIdx + 1 : slides.length;
    const pasted = {
      ...JSON.parse(JSON.stringify(clipboardSlide)),
      id: `${targetId}-paste-${Date.now().toString(36)}`,
    };
    const nextSlides = [...slides];
    nextSlides.splice(insertAt, 0, pasted);

    setModules((prev) =>
      prev.map((m) => (m.moduleId === targetId ? { ...m, slides: nextSlides } : m))
    );
    setSelection({ moduleId: targetId, slideId: pasted.id });
    markDirty(targetId);
  };

  const handleUploadImageFile = async (file) => {
    if (!currentSlide) throw new Error('No hay lámina activa');
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
      reader.readAsDataURL(file);
    });
    const res = await fetch('/api/upload-asset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: file.name, dataUrl }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      throw new Error(json.error || `HTTP ${res.status}`);
    }
    handleUpdateCurrentSlide({
      ...currentSlide,
      image: {
        ...(currentSlide.image || {}),
        src: json.src,
        fit: currentSlide.image?.fit || 'contain',
        caption: currentSlide.image?.caption || file.name,
      },
    });
    return `Imagen subida: ${file.name}`;
  };

  const handleImportBackup = (rawJsonText) => {
    const parsed = JSON.parse(rawJsonText);
    const incoming = Array.isArray(parsed?.modules) ? parsed.modules : null;
    if (!incoming || incoming.length === 0) {
      throw new Error('El JSON no contiene un arreglo "modules" válido');
    }
    pushUndoSnapshot();
    const mapById = Object.fromEntries(incoming.map((m) => [m.moduleId, m]));
    const nextModules = modules.map((m) =>
      mapById[m.moduleId] ? { ...m, ...mapById[m.moduleId] } : m
    );
    setModules(nextModules);
    setSelection(findInitialSelection(nextModules));
    setDirtyModules(new Set(nextModules.map((m) => m.moduleId)));
    setSaveState('idle');
  };

  const handleSearchSlide = (query) => {
    const q = query.trim().toLowerCase();
    if (!q || flatSlides.length === 0) return null;
    for (let offset = 1; offset <= flatSlides.length; offset++) {
      const idx = (currentFlatIndex + offset) % flatSlides.length;
      const item = flatSlides[idx];
      const hay = JSON.stringify(item.slide).toLowerCase();
      if (hay.includes(q)) {
        setSelection({ moduleId: item.moduleId, slideId: item.slide.id });
        return `${item.moduleCode} #${idx + 1}`;
      }
    }
    return null;
  };

  const handleJumpModule = (modId) => {
    const targetMod = modules.find((m) => m.moduleId === modId);
    if (!targetMod) return;
    setSelection({
      moduleId: modId,
      slideId: targetMod.slides?.[0]?.id || null,
    });
  };

  const handleSelectAsset = (assetPath) => {
    if (!currentSlide || !assetModalTarget) return;
    if (assetModalTarget === 'freeElement') {
      const existingEls = Array.isArray(currentSlide.elements) ? currentSlide.elements : [];
      const maxZ = existingEls.reduce((m, e) => Math.max(m, e.zIndex || 1), 0);
      const id = `el-${Date.now().toString(36)}`;
      const newImgEl = {
        id,
        type: 'image',
        x: 240,
        y: 180,
        w: 480,
        h: 320,
        rotation: 0,
        opacity: 1,
        radius: 10,
        stroke: '#0072CE',
        strokeWidth: 2,
        src: assetPath,
        fit: 'contain',
        locked: false,
        zIndex: maxZ + 1,
      };
      handleUpdateCurrentSlide({
        ...currentSlide,
        elements: [...existingEls, newImgEl],
      });
      setSelectedElementId(id);
      return;
    }
    const field = assetModalTarget === 'secondaryImage' ? 'secondaryImage' : 'image';
    const prevImg = currentSlide[field] || {};
    handleUpdateCurrentSlide({
      ...currentSlide,
      [field]: {
        ...prevImg,
        src: assetPath,
        fit: prevImg.fit || 'contain',
      },
    });
  };

  const handleApplyStyleToModule = () => {
    if (!currentModule || !currentSlide) return;
    pushUndoSnapshot();
    const styleCopy = currentSlide.style ? JSON.parse(JSON.stringify(currentSlide.style)) : undefined;
    setModules((prev) =>
      prev.map((m) => {
        if (m.moduleId !== currentModule.moduleId) return m;
        return {
          ...m,
          slides: (m.slides || []).map((s) => {
            const next = { ...s };
            if (styleCopy) next.style = JSON.parse(JSON.stringify(styleCopy));
            else delete next.style;
            return next;
          }),
        };
      })
    );
    markDirty(currentModule.moduleId);
  };

  const handleApplyStyleToAll = () => {
    if (!currentSlide) return;
    pushUndoSnapshot();
    const styleCopy = currentSlide.style ? JSON.parse(JSON.stringify(currentSlide.style)) : undefined;
    setModules((prev) =>
      prev.map((m) => ({
        ...m,
        slides: (m.slides || []).map((s) => {
          const next = { ...s };
          if (styleCopy) next.style = JSON.parse(JSON.stringify(styleCopy));
          else delete next.style;
          return next;
        }),
      }))
    );
    setDirtyModules(new Set(modules.map((m) => m.moduleId)));
    setSaveState('idle');
  };

  const handleCreateTextAt = useCallback(
    (x, y) => {
      if (!currentSlide) return;
      const styleTheme = currentSlide.style?.theme;
      const isDark =
        styleTheme === 'dark'
          ? true
          : styleTheme === 'light'
          ? false
          : currentSlide.layout === 'cover' || currentSlide.layout === 'section-cover';
      const existingEls = Array.isArray(currentSlide.elements) ? currentSlide.elements : [];
      const maxZ = existingEls.reduce((m, el) => Math.max(m, el.zIndex || 1), 0);
      const id = `txt-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`;
      const newTextEl = {
        id,
        type: 'text',
        x,
        y,
        w: 440,
        h: 96,
        rotation: 0,
        opacity: 1,
        fill: 'transparent',
        stroke: '#0072CE',
        strokeWidth: 0,
        text: '',
        textColor: isDark ? '#FFFFFF' : '#040A5B',
        fontFamily: "'Georama', system-ui, sans-serif",
        fontSize: 32,
        fontWeight: 700,
        fontStyle: 'normal',
        textDecoration: 'none',
        textTransform: 'none',
        textAlign: 'left',
        locked: false,
        zIndex: maxZ + 1,
      };
      handleUpdateCurrentSlide({
        ...currentSlide,
        elements: [...existingEls, newTextEl],
      });
      setSelectedElementId(id);
      setSelectedBlockKey(null);
      setAutoEditElementId(id);
      setActiveTool('select');
    },
    [currentSlide]
  );

  const handleGoToFlatIndex = useCallback(
    (targetIdx) => {
      if (flatSlides.length === 0) return;
      const clamped = Math.max(0, Math.min(flatSlides.length - 1, targetIdx));
      const item = flatSlides[clamped];
      if (item) {
        setSelectedElementId(null);
        setSelectedBlockKey(null);
        setSelection({ moduleId: item.moduleId, slideId: item.slide.id });
      }
    },
    [flatSlides]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if (presenterOpen || exportOpen || assetModalTarget) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        handleRedo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElementId && editMode && currentSlide) {
        e.preventDefault();
        const nextEls = (currentSlide.elements || []).filter((el) => el.id !== selectedElementId);
        handleUpdateCurrentSlide({ ...currentSlide, elements: nextEls });
        setSelectedElementId(null);
      } else if (editMode && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        setActiveTool('text');
      } else if (editMode && !e.ctrlKey && !e.metaKey && (e.key.toLowerCase() === 'v' || e.key === 'Escape')) {
        setActiveTool('select');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleGoToFlatIndex(currentFlatIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleGoToFlatIndex(currentFlatIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    presenterOpen,
    exportOpen,
    assetModalTarget,
    currentFlatIndex,
    handleGoToFlatIndex,
    handleUndo,
    handleRedo,
    selectedElementId,
    editMode,
    currentSlide,
  ]);

  const hasDirty = dirtyModules.size > 0;

  return (
    <>
      <div className="app-shell no-print">
        {/* TOP BAR */}
        <header className="topbar">
          <div className="topbar-brand">
            <div className="topbar-logo-pill">AEROPOSTAL</div>
            <div className="topbar-titles">
              <div className="topbar-title">Aviónica MD-80 · Editor & Presentador 16:9</div>
              <div className="topbar-sub">
                ATA 31 · ATA 23 · ATA 34 · ATA 22 | Total Programa: {totalHours}h / 40h |{' '}
                {flatSlides.length} láminas
              </div>
            </div>
          </div>

          <div className="topbar-actions">
            <div
              className={`save-status-pill ${
                hasDirty ? 'dirty' : saveState === 'saved' ? 'saved' : ''
              }`}
              title={saveMessage || undefined}
            >
              {hasDirty ? (
                <>
                  <CircleAlert size={14} /> Sin guardar ({dirtyModules.size})
                </>
              ) : saveState === 'saving' ? (
                <>Guardando...</>
              ) : (
                <>
                  <CheckCircle2 size={14} /> Guardado
                </>
              )}
            </div>

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12,
                color: 'var(--aero-sky)',
                cursor: 'pointer',
                padding: '0 4px',
              }}
            >
              <input
                type="checkbox"
                checked={autoSave}
                onChange={(e) => setAutoSave(e.target.checked)}
              />
              Auto-guardado
            </label>

            <button
              type="button"
              className={`btn btn-ghost-dark ${editMode ? 'active' : ''}`}
              onClick={() => setEditMode((v) => !v)}
              title="Alternar entre edición inline y vista previa limpia"
            >
              {editMode ? <Edit3 size={15} /> : <Eye size={15} />}
              {editMode ? 'Modo Edición' : 'Vista Previa'}
            </button>

            <button
              type="button"
              className="btn btn-primary"
              disabled={saveState === 'saving'}
              onClick={() => saveModulesToDisk()}
            >
              <Save size={15} /> Guardar en disco
            </button>

            <button
              type="button"
              className="btn btn-3d"
              onClick={() => setViewer3DOpen(true)}
              title="Abrir modelo 3D interactivo del MD-80 (estilo Blender)"
            >
              <Box size={15} /> Modelo 3D
            </button>

            <button
              type="button"
              className="btn btn-ghost-dark"
              onClick={() => setExportOpen(true)}
            >
              <Download size={15} /> Exportar
            </button>

            <button
              type="button"
              className="btn btn-accent"
              disabled={flatSlides.length === 0}
              onClick={() => {
                setPresenterStartIndex(currentFlatIndex);
                setPresenterOpen(true);
              }}
            >
              <Play size={15} /> Presentar
            </button>
          </div>
        </header>

        {editMode && (
          <EditorRibbon
            modules={modules}
            currentModule={currentModule}
            currentSlide={currentSlide}
            currentSlideIndexInMod={Math.max(
              0,
              (currentModule?.slides || []).findIndex((s) => s.id === currentSlide?.id)
            )}
            canUndo={historyPast.length > 0}
            canRedo={historyFuture.length > 0}
            hasClipboard={Boolean(clipboardSlide)}
            autoSave={autoSave}
            saveState={saveState}
            showLeftSidebar={showLeftSidebar}
            showRightSidebar={showRightSidebar}
            canvasZoom={canvasZoom}
            selectedElementId={selectedElementId}
            selectedBlockKey={selectedBlockKey}
            activeTool={activeTool}
            showGrid={showGrid}
            showGuides={showGuides}
            snapToGrid={snapToGrid}
            onSelectElement={handleSelectElement}
            onSelectBlock={handleSelectBlock}
            onChangeTool={setActiveTool}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onToggleAutoSave={setAutoSave}
            onSaveDirty={() => saveModulesToDisk()}
            onSaveAll={() => saveModulesToDisk(modules.map((m) => m.moduleId))}
            onOpenExport={() => setExportOpen(true)}
            onImportBackup={handleImportBackup}
            onAddSlide={handleAddSlide}
            onDuplicateSlide={handleDuplicateSlide}
            onMoveSlide={handleMoveSlide}
            onDeleteSlide={handleDeleteSlide}
            onCopySlide={handleCopySlide}
            onPasteSlide={handlePasteSlide}
            onUpdateSlide={handleUpdateCurrentSlide}
            onApplyStyleToModule={handleApplyStyleToModule}
            onApplyStyleToAll={handleApplyStyleToAll}
            onSearchSlide={handleSearchSlide}
            onOpenAssetPicker={(target) => setAssetModalTarget(target)}
            onUploadImageFile={handleUploadImageFile}
            onJumpModule={handleJumpModule}
            onChangeZoom={setCanvasZoom}
            onToggleLeftSidebar={() => setShowLeftSidebar((v) => !v)}
            onToggleRightSidebar={() => setShowRightSidebar((v) => !v)}
            onToggleGrid={() => setShowGrid((v) => !v)}
            onToggleGuides={() => setShowGuides((v) => !v)}
            onToggleSnap={() => setSnapToGrid((v) => !v)}
            onPresentCurrent={() => {
              setPresenterStartIndex(currentFlatIndex);
              setPresenterOpen(true);
            }}
            onPresentStart={() => {
              setPresenterStartIndex(0);
              setPresenterOpen(true);
            }}
          />
        )}

        {/* WORKSPACE */}
        <div className="editor-workspace">
          {showLeftSidebar && (
            <EditorSidebar
              modules={modules}
              selectedModuleId={currentModule?.moduleId}
              selectedSlideId={currentSlide?.id}
              dirtyModules={dirtyModules}
              onSelectSlide={handleSelectSlide}
              onAddSlide={handleAddSlide}
              onDuplicateSlide={handleDuplicateSlide}
              onMoveSlide={handleMoveSlide}
              onDeleteSlide={handleDeleteSlide}
            />
          )}

          <main className="stage-center">
            <div className="stage-toolbar">
              <span>
                <strong>{currentModule?.moduleCode}</strong> ·{' '}
                {currentModule?.moduleTitle}
              </span>
              <span style={{ fontFamily: 'var(--font-mono)' }}>
                Lienzo fijo 1920×1080 · Lámina{' '}
                {flatSlides.length > 0 ? currentFlatIndex + 1 : 0} / {flatSlides.length}
                {editMode
                  ? activeTool === 'text'
                    ? ' · Modo Escribir: haz clic en cualquier zona para escribir'
                    : ' · Clic en textos o doble clic en cualquier zona para escribir'
                  : ''}
              </span>
            </div>

            <div
              className="stage-viewport"
              style={canvasZoom && canvasZoom > 1 ? { overflow: 'auto' } : undefined}
            >
              <div
                className="stage-canvas-shadow"
                style={{ width: '100%', height: '100%' }}
              >
                <SlideCanvas
                  slide={currentSlide}
                  moduleCode={currentModule?.moduleCode}
                  moduleHours={currentModule?.hours}
                  slideIndex={flatSlides.length > 0 ? currentFlatIndex + 1 : 0}
                  totalSlides={flatSlides.length}
                  editable={editMode}
                  onUpdateSlide={handleUpdateCurrentSlide}
                  zoomFactor={canvasZoom}
                  selectedElementId={selectedElementId}
                  onSelectElement={handleSelectElement}
                  selectedBlockKey={selectedBlockKey}
                  onSelectBlock={handleSelectBlock}
                  activeTool={activeTool}
                  autoEditElementId={autoEditElementId}
                  onClearAutoEdit={() => setAutoEditElementId(null)}
                  onCreateTextAt={handleCreateTextAt}
                  showGrid={showGrid}
                  showGuides={showGuides}
                  snapToGrid={snapToGrid}
                />
              </div>
            </div>

            <div className="stage-bottom-bar">
              <div className="stage-nav-group">
                <button
                  type="button"
                  className="btn btn-ghost-dark btn-icon"
                  title="Primera lámina"
                  disabled={flatSlides.length === 0 || currentFlatIndex <= 0}
                  onClick={() => handleGoToFlatIndex(0)}
                >
                  <ChevronsLeft size={16} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-dark btn-sm"
                  title="Lámina anterior (←)"
                  disabled={flatSlides.length === 0 || currentFlatIndex <= 0}
                  onClick={() => handleGoToFlatIndex(currentFlatIndex - 1)}
                >
                  <ChevronLeft size={15} /> Anterior
                </button>
              </div>

              <div className="stage-slider-wrap">
                <input
                  type="range"
                  className="stage-slider"
                  aria-label="Desplazamiento entre láminas"
                  min={0}
                  max={Math.max(0, flatSlides.length - 1)}
                  value={currentFlatIndex}
                  disabled={flatSlides.length <= 1}
                  onChange={(e) => handleGoToFlatIndex(Number(e.target.value))}
                />
              </div>

              <div className="stage-bottom-meta">
                <span className="stage-bottom-counter">
                  {flatSlides.length > 0 ? currentFlatIndex + 1 : 0} / {flatSlides.length}
                </span>
                <span className="stage-bottom-title" title={stripRichHtml(currentSlide?.title || '')}>
                  {currentModule?.moduleCode} · {stripRichHtml(currentSlide?.title || '')}
                </span>
              </div>

              <div className="stage-nav-group">
                <button
                  type="button"
                  className="btn btn-ghost-dark btn-sm"
                  title="Lámina siguiente (→)"
                  disabled={flatSlides.length === 0 || currentFlatIndex >= flatSlides.length - 1}
                  onClick={() => handleGoToFlatIndex(currentFlatIndex + 1)}
                >
                  Siguiente <ChevronRight size={15} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-dark btn-icon"
                  title="Última lámina"
                  disabled={flatSlides.length === 0 || currentFlatIndex >= flatSlides.length - 1}
                  onClick={() => handleGoToFlatIndex(flatSlides.length - 1)}
                >
                  <ChevronsRight size={16} />
                </button>
              </div>
            </div>
          </main>

          {showRightSidebar && (
            <InspectorPanel
              slide={currentSlide}
              onChangeSlide={handleUpdateCurrentSlide}
              onOpenAssetPicker={(target) => setAssetModalTarget(target)}
            />
          )}
        </div>
        <RichTextToolbar enabled={editMode} />
      </div>

      {/* ASSET PICKER MODAL */}
      <AssetPickerModal
        isOpen={Boolean(assetModalTarget)}
        currentSrc={
          assetModalTarget === 'secondaryImage'
            ? currentSlide?.secondaryImage?.src || ''
            : currentSlide?.image?.src || ''
        }
        onSelect={handleSelectAsset}
        onClose={() => setAssetModalTarget(null)}
      />

      {/* EXPORT FORMATS MODAL */}
      <ExportModal
        isOpen={exportOpen}
        modules={modules}
        currentSlide={currentSlide}
        currentFlatIndex={currentFlatIndex}
        totalSlides={flatSlides.length}
        onClose={() => setExportOpen(false)}
      />

      {/* PRESENTER OVERLAY */}
      {presenterOpen && (
        <PresenterOverlay
          modules={modules}
          flatSlides={flatSlides}
          initialIndex={presenterStartIndex ?? currentFlatIndex}
          onClose={() => setPresenterOpen(false)}
        />
      )}

      {/* BLENDER-STYLE 3D AIRCRAFT EXPLORER (LAZY-LOADED TO SAVE RAM ON 4GB PCs) */}
      {viewer3DOpen && (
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
            onJumpToSlide={(modId, slideId) => {
              handleSelectSlide(modId, slideId);
              setViewer3DOpen(false);
            }}
            onClose={() => setViewer3DOpen(false)}
          />
        </Suspense>
      )}

      {/* PRINT DECK (16in x 9in PDF EXPORT) */}
      <div className="print-deck">
        {flatSlides.map((item, idx) => (
          <div key={`${item.moduleId}-${item.slide.id}-${idx}`} className="print-slide-page">
            <SlideCanvas
              slide={item.slide}
              moduleCode={item.moduleCode}
              moduleHours={item.moduleHours}
              slideIndex={idx + 1}
              totalSlides={flatSlides.length}
              editable={false}
              fixedScale={0.8}
            />
          </div>
        ))}
      </div>
    </>
  );
}
