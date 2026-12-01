import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bold,
  BringToFront,
  Circle,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Download,
  FileUp,
  FolderOpen,
  Grid,
  Image as ImageIcon,
  Italic,
  Layers,
  Lock,
  Magnet,
  Maximize2,
  MessageSquareWarning,
  Minus,
  Moon,
  MousePointer2,
  PaintBucket,
  PanelLeft,
  PanelRight,
  Play,
  Plus,
  PlusSquare,
  Redo2,
  RotateCcw,
  Ruler,
  Save,
  Search,
  SendToBack,
  Sparkles,
  Square,
  Sun,
  Tag,
  Trash2,
  Type,
  Underline,
  Undo2,
  Unlock,
  Upload,
  Wrench,
  ZoomIn,
} from 'lucide-react';
import { LAYOUT_OPTIONS, getSlideCallout } from '../utils/courseLoader.js';
import { applyStyleToSelection, subscribeRichSelection } from '../utils/richText.js';

const RIBBON_TABS = [
  { id: 'archivo', label: 'Archivo' },
  { id: 'inicio', label: 'Inicio' },
  { id: 'insertar', label: 'Insertar' },
  { id: 'texto', label: 'Texto y Estilo' },
  { id: 'fondo', label: 'Fondo y Tema' },
  { id: 'objeto', label: 'Objeto y Vista' },
];

const FONT_CHOICES = [
  { label: 'Georama (Títulos)', value: "'Georama', system-ui, sans-serif" },
  { label: 'PT Sans (Cuerpo)', value: "'PT Sans', system-ui, sans-serif" },
  { label: 'Inter / System', value: "system-ui, -apple-system, 'Segoe UI', sans-serif" },
  { label: 'Arial', value: "Arial, Helvetica, sans-serif" },
  { label: 'Verdana', value: "Verdana, Geneva, sans-serif" },
  { label: 'Trebuchet MS', value: "'Trebuchet MS', sans-serif" },
  { label: 'Georgia Serif', value: "Georgia, 'Times New Roman', serif" },
  { label: 'JetBrains Mono', value: "'JetBrains Mono', ui-monospace, monospace" },
];

const ACCENT_SWATCHES = ['#0072CE', '#040A5B', '#005A9E', '#D97706', '#059669', '#DC2626'];

export default function EditorRibbon({
  modules,
  currentModule,
  currentSlide,
  currentSlideIndexInMod,
  canUndo,
  canRedo,
  hasClipboard,
  autoSave,
  saveState,
  showLeftSidebar,
  showRightSidebar,
  canvasZoom,
  selectedElementId,
  selectedBlockKey,
  activeTool,
  showGrid,
  showGuides,
  snapToGrid,
  onSelectElement,
  onSelectBlock,
  onChangeTool,
  onUndo,
  onRedo,
  onToggleAutoSave,
  onSaveDirty,
  onSaveAll,
  onOpenExport,
  onImportBackup,
  onAddSlide,
  onDuplicateSlide,
  onMoveSlide,
  onDeleteSlide,
  onCopySlide,
  onPasteSlide,
  onUpdateSlide,
  onApplyStyleToModule,
  onApplyStyleToAll,
  onSearchSlide,
  onOpenAssetPicker,
  onUploadImageFile,
  onJumpModule,
  onChangeZoom,
  onToggleLeftSidebar,
  onToggleRightSidebar,
  onToggleGrid,
  onToggleGuides,
  onToggleSnap,
  onPresentCurrent,
  onPresentStart,
}) {
  const [activeTab, setActiveTab] = useState('inicio');
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadBusy, setUploadBusy] = useState(false);
  const [ribbonNotice, setRibbonNotice] = useState('');
  const [activeRichSel, setActiveRichSel] = useState(null);
  const imageInputRef = useRef(null);
  const backupInputRef = useRef(null);

  useEffect(() => subscribeRichSelection(setActiveRichSel), []);

  const applyRichFormat = (patch) => {
    if (!activeRichSel) return false;
    const res = applyStyleToSelection(activeRichSel.el, activeRichSel.range, patch);
    if (res && typeof activeRichSel.onCommit === 'function') {
      activeRichSel.onCommit(res.html);
    }
    return true;
  };

  const modId = currentModule?.moduleId;
  const slideId = currentSlide?.id;
  const modSlidesCount = currentModule?.slides?.length || 0;
  const styleCfg = currentSlide?.style || {};
  const elements = Array.isArray(currentSlide?.elements) ? currentSlide.elements : [];
  const selectedEl = elements.find((el) => el.id === selectedElementId) || null;
  const blockTransforms =
    currentSlide?.blockTransforms && typeof currentSlide.blockTransforms === 'object'
      ? currentSlide.blockTransforms
      : {};
  const selectedBlockTransform = selectedBlockKey
    ? blockTransforms[selectedBlockKey] || {}
    : null;
  const hasAnyBlockTransforms = Object.keys(blockTransforms).length > 0;

  useEffect(() => {
    if (!selectedElementId) return;
    const found = (currentSlide?.elements || []).find((el) => el.id === selectedElementId);
    if (found && ['text', 'badge', 'rect', 'circle'].includes(found.type)) {
      setActiveTab('texto');
    } else if (found) {
      setActiveTab('objeto');
    }
  }, [selectedElementId]);

  useEffect(() => {
    if (selectedBlockKey) {
      setActiveTab('objeto');
    }
  }, [selectedBlockKey]);

  const patchSelectedBlock = (patch) => {
    if (!selectedBlockKey || !currentSlide) return;
    const nextMap = {
      ...blockTransforms,
      [selectedBlockKey]: { ...(blockTransforms[selectedBlockKey] || {}), ...patch },
    };
    onUpdateSlide({ ...currentSlide, blockTransforms: nextMap });
  };

  const resetSelectedBlock = () => {
    if (!selectedBlockKey || !currentSlide) return;
    const nextMap = { ...blockTransforms };
    delete nextMap[selectedBlockKey];
    const nextSlide = { ...currentSlide };
    if (Object.keys(nextMap).length > 0) nextSlide.blockTransforms = nextMap;
    else delete nextSlide.blockTransforms;
    onUpdateSlide(nextSlide);
    setNotice('Bloque restablecido');
  };

  const resetAllBlocks = () => {
    if (!currentSlide) return;
    const nextSlide = { ...currentSlide };
    delete nextSlide.blockTransforms;
    onUpdateSlide(nextSlide);
    onSelectBlock?.(null);
    setNotice('Posiciones de la lámina restablecidas');
  };

  const setNotice = (msg) => {
    setRibbonNotice(msg);
    setTimeout(() => setRibbonNotice((prev) => (prev === msg ? '' : prev)), 2800);
  };

  const handleInsertBullet = () => {
    if (!currentSlide) return;
    const nextBullets = Array.isArray(currentSlide.bullets)
      ? [...currentSlide.bullets]
      : [];
    nextBullets.push('Nuevo punto técnico del sistema MD-80');
    onUpdateSlide({ ...currentSlide, bullets: nextBullets });
    setNotice('Viñeta añadida');
  };

  const handleInsertCard = () => {
    if (!currentSlide) return;
    const nextCards = Array.isArray(currentSlide.cards)
      ? [...currentSlide.cards]
      : [];
    nextCards.push({
      tag: currentModule?.moduleCode || 'MD-80',
      title: `Componente / Módulo ${nextCards.length + 1}`,
      body: 'Descripción técnica, ubicación en rack E&E y parámetros.',
    });
    onUpdateSlide({ ...currentSlide, cards: nextCards });
    setNotice('Tarjeta añadida');
  };

  const handleInsertStep = () => {
    if (!currentSlide) return;
    const nextSteps = Array.isArray(currentSlide.steps)
      ? [...currentSlide.steps]
      : [];
    nextSteps.push({
      step: String(nextSteps.length + 1).padStart(2, '0'),
      title: 'Nuevo paso BITE / Verificación',
      detail: 'Indicación esperada y referencia AMM.',
    });
    onUpdateSlide({ ...currentSlide, steps: nextSteps });
    setNotice('Paso BITE añadido');
  };

  const handleSetCallout = (type) => {
    if (!currentSlide) return;
    if (type === 'remove') {
      const next = { ...currentSlide };
      delete next.callout;
      delete next.caution;
      delete next.safetyNote;
      delete next.footerNote;
      onUpdateSlide(next);
      setNotice('Aviso eliminado');
      return;
    }
    const existing = getSlideCallout(currentSlide);
    const titleMap = {
      info: 'Referencia Técnica AMM / WDM',
      warning: 'Precaución de Seguridad / BITE',
      bite: 'Resultado Esperado BITE',
    };
    onUpdateSlide({
      ...currentSlide,
      callout: {
        type,
        title: existing?.title || titleMap[type] || 'Nota Técnica',
        text:
          existing?.text ||
          'Verificar alimentación 115 VAC / 28 VDC y estado de circuit breakers antes de iniciar.',
      },
    });
    setNotice(`Aviso (${type}) aplicado`);
  };

  const handleAddFreeElement = (type) => {
    if (!currentSlide) return;
    const id = `el-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`;
    const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex || 1), 0);
    const baseOffset = (elements.length % 5) * 30;
    const templates = {
      text: {
        type: 'text',
        x: 160 + baseOffset,
        y: 180 + baseOffset,
        w: 440,
        h: 90,
        fill: 'transparent',
        stroke: '#0072CE',
        strokeWidth: 0,
        text: 'Doble clic para editar texto',
        textColor: '#040A5B',
        fontSize: 34,
        fontWeight: 800,
        textAlign: 'left',
      },
      rect: {
        type: 'rect',
        x: 240 + baseOffset,
        y: 220 + baseOffset,
        w: 360,
        h: 180,
        fill: 'rgba(207, 222, 255, 0.88)',
        stroke: '#0072CE',
        strokeWidth: 4,
        radius: 14,
        text: '',
        textColor: '#040A5B',
        fontSize: 26,
        fontWeight: 700,
      },
      circle: {
        type: 'circle',
        x: 320 + baseOffset,
        y: 240 + baseOffset,
        w: 180,
        h: 180,
        fill: 'rgba(0, 114, 206, 0.2)',
        stroke: '#0072CE',
        strokeWidth: 5,
        text: '',
        textColor: '#040A5B',
        fontSize: 26,
        fontWeight: 800,
      },
      badge: {
        type: 'badge',
        x: 180 + baseOffset,
        y: 140 + baseOffset,
        w: 280,
        h: 56,
        fill: '#040A5B',
        stroke: '#0072CE',
        strokeWidth: 2,
        radius: 999,
        text: 'NOTA BITE / WDM',
        textColor: '#FFFFFF',
        fontSize: 22,
        fontWeight: 800,
      },
      arrow: {
        type: 'arrow',
        x: 320 + baseOffset,
        y: 440 + baseOffset,
        w: 280,
        h: 50,
        fill: '#DC2626',
        stroke: '#DC2626',
        strokeWidth: 7,
      },
      line: {
        type: 'line',
        x: 300 + baseOffset,
        y: 520 + baseOffset,
        w: 320,
        h: 36,
        fill: '#0072CE',
        stroke: '#0072CE',
        strokeWidth: 6,
      },
    };
    const newEl = {
      id,
      rotation: 0,
      opacity: 1,
      locked: false,
      zIndex: maxZ + 1,
      ...templates[type],
    };
    onUpdateSlide({ ...currentSlide, elements: [...elements, newEl] });
    onSelectElement?.(id);
    setNotice(`Objeto ${type} insertado`);
  };

  const patchSelectedEl = (patch) => {
    if (!selectedEl || !currentSlide) return;
    const nextEls = elements.map((item) =>
      item.id === selectedEl.id ? { ...item, ...patch } : item
    );
    onUpdateSlide({ ...currentSlide, elements: nextEls });
  };

  const deleteSelectedEl = () => {
    if (!selectedEl || !currentSlide) return;
    onUpdateSlide({
      ...currentSlide,
      elements: elements.filter((item) => item.id !== selectedEl.id),
    });
    onSelectElement?.(null);
    setNotice('Objeto eliminado');
  };

  const duplicateSelectedEl = () => {
    if (!selectedEl || !currentSlide) return;
    const id = `el-${Date.now().toString(36)}`;
    const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex || 1), 0);
    const copy = {
      ...JSON.parse(JSON.stringify(selectedEl)),
      id,
      x: Math.min(1800, (selectedEl.x || 0) + 30),
      y: Math.min(980, (selectedEl.y || 0) + 30),
      zIndex: maxZ + 1,
    };
    onUpdateSlide({ ...currentSlide, elements: [...elements, copy] });
    onSelectElement?.(id);
    setNotice('Objeto duplicado');
  };

  const alignSelectedEl = (mode) => {
    if (!selectedEl) return;
    const w = selectedEl.w || 240;
    const h = selectedEl.h || 90;
    if (mode === 'left') patchSelectedEl({ x: 76 });
    else if (mode === 'centerH') patchSelectedEl({ x: Math.round((1920 - w) / 2) });
    else if (mode === 'right') patchSelectedEl({ x: Math.round(1844 - w) });
    else if (mode === 'top') patchSelectedEl({ y: 52 });
    else if (mode === 'centerV') patchSelectedEl({ y: Math.round((1080 - h) / 2) });
    else if (mode === 'bottom') patchSelectedEl({ y: Math.round(1000 - h) });
  };

  const zOrderSelectedEl = (dir) => {
    if (!selectedEl) return;
    const zs = elements.map((e) => e.zIndex || 1);
    const maxZ = Math.max(1, ...zs);
    const minZ = Math.min(1, ...zs);
    patchSelectedEl({ zIndex: dir === 'front' ? maxZ + 1 : Math.max(0, minZ - 1) });
  };

  const updateSlideStyle = (patch) => {
    if (!currentSlide) return;
    onUpdateSlide({
      ...currentSlide,
      style: {
        ...(currentSlide.style || {}),
        ...patch,
      },
    });
  };

  const resetSlideStyle = () => {
    if (!currentSlide) return;
    const next = { ...currentSlide };
    delete next.style;
    onUpdateSlide(next);
    setNotice('Formato restablecido');
  };

  const handleImageFit = (fit) => {
    if (!currentSlide?.image?.src) return;
    onUpdateSlide({
      ...currentSlide,
      image: {
        ...currentSlide.image,
        fit,
      },
    });
  };

  const handleFileUploadChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadBusy(true);
    try {
      const msg = await onUploadImageFile(file);
      setNotice(msg || 'Imagen subida y asignada');
    } catch (err) {
      setNotice(`Error: ${err.message}`);
    } finally {
      setUploadBusy(false);
    }
  };

  const handleBackupImportChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      onImportBackup(text);
      setNotice('Respaldo JSON importado');
    } catch (err) {
      setNotice(`Error importando: ${err.message}`);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    const found = onSearchSlide(searchQuery);
    setNotice(found ? `Coincidencia: ${found}` : 'Sin coincidencias');
  };

  const currentFontScale = Number(styleCfg.fontScale) || 1;

  return (
    <div className="editor-ribbon no-print">
      <div className="ribbon-tabs">
        <div className="ribbon-tabs-list" role="tablist" aria-label="Menús de edición">
          {RIBBON_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              className={`ribbon-tab ${activeTab === t.id ? 'active' : ''}`}
              onClick={() => setActiveTab(t.id)}
            >
              {t.label}
              {t.id === 'objeto' && selectedEl ? ' ●' : ''}
            </button>
          ))}

          <div className="ribbon-tool-switcher">
            <button
              type="button"
              className={`ribbon-tool-btn ${activeTool !== 'text' ? 'active' : ''}`}
              title="Seleccionar y mover objetos (V)"
              onClick={() => onChangeTool?.('select')}
            >
              <MousePointer2 size={13} /> Seleccionar
            </button>
            <button
              type="button"
              className={`ribbon-tool-btn ${activeTool === 'text' ? 'active' : ''}`}
              title="Haz clic en cualquier zona de la lámina para escribir (T)"
              onClick={() => onChangeTool?.('text')}
            >
              <Type size={13} /> Escribir al clic
            </button>
          </div>
        </div>

        <div className="ribbon-status-right">
          {ribbonNotice && <span className="ribbon-notice-pill">{ribbonNotice}</span>}
          <span className="ribbon-slide-badge">
            {currentModule?.moduleCode} · #{currentSlideIndexInMod + 1} · {currentSlide?.layout || 'split-image'}
            {elements.length > 0 ? ` · ${elements.length} obj.` : ''}
          </span>
        </div>
      </div>

      <div className="ribbon-toolbar">
        {activeTab === 'archivo' && (
          <>
            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <button
                  type="button"
                  className="ribbon-btn primary"
                  disabled={saveState === 'saving'}
                  onClick={onSaveDirty}
                >
                  <Save size={14} /> Guardar cambios
                </button>
                <button
                  type="button"
                  className="ribbon-btn"
                  disabled={saveState === 'saving'}
                  onClick={onSaveAll}
                >
                  <Layers size={14} /> Guardar todo
                </button>
                <label className="ribbon-check">
                  <input
                    type="checkbox"
                    checked={autoSave}
                    onChange={(e) => onToggleAutoSave(e.target.checked)}
                  />
                  Auto-guardado
                </label>
              </div>
              <span className="ribbon-group-label">Archivo & Disco</span>
            </div>

            <div className="ribbon-divider" />

            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <button type="button" className="ribbon-btn" onClick={onOpenExport}>
                  <Download size={14} /> Exportar (PPTX / PDF / HTML / PNG / MD)
                </button>
                <button
                  type="button"
                  className="ribbon-btn"
                  onClick={() => backupInputRef.current?.click()}
                >
                  <FileUp size={14} /> Importar respaldo (.json)
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".json,application/json"
                  style={{ display: 'none' }}
                  onChange={handleBackupImportChange}
                />
              </div>
              <span className="ribbon-group-label">Intercambio</span>
            </div>

            <div className="ribbon-divider" />

            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <button type="button" className="ribbon-btn" onClick={onPresentStart}>
                  <Play size={14} /> Presentar desde inicio
                </button>
                <button type="button" className="ribbon-btn" onClick={onPresentCurrent}>
                  <Maximize2 size={14} /> Presentar actual
                </button>
              </div>
              <span className="ribbon-group-label">Presentación</span>
            </div>
          </>
        )}

        {activeTab === 'inicio' && (
          <>
            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <button
                  type="button"
                  className="ribbon-btn"
                  disabled={!canUndo}
                  title="Deshacer (Ctrl+Z)"
                  onClick={onUndo}
                >
                  <Undo2 size={14} /> Deshacer
                </button>
                <button
                  type="button"
                  className="ribbon-btn"
                  disabled={!canRedo}
                  title="Rehacer (Ctrl+Y)"
                  onClick={onRedo}
                >
                  <Redo2 size={14} /> Rehacer
                </button>
              </div>
              <span className="ribbon-group-label">Historial</span>
            </div>

            <div className="ribbon-divider" />

            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <button
                  type="button"
                  className="ribbon-btn primary"
                  disabled={!modId}
                  onClick={() => onAddSlide(modId)}
                >
                  <Plus size={14} /> Nueva
                </button>
                <button
                  type="button"
                  className="ribbon-btn"
                  disabled={!slideId}
                  onClick={() => onDuplicateSlide(modId, slideId)}
                >
                  <Copy size={14} /> Duplicar
                </button>
                <button
                  type="button"
                  className="ribbon-btn"
                  disabled={!slideId || currentSlideIndexInMod <= 0}
                  onClick={() => onMoveSlide(modId, slideId, -1)}
                >
                  <ArrowUp size={14} /> Subir
                </button>
                <button
                  type="button"
                  className="ribbon-btn"
                  disabled={!slideId || currentSlideIndexInMod >= modSlidesCount - 1}
                  onClick={() => onMoveSlide(modId, slideId, 1)}
                >
                  <ArrowDown size={14} /> Bajar
                </button>
                <button
                  type="button"
                  className="ribbon-btn danger"
                  disabled={!slideId}
                  onClick={() => onDeleteSlide(modId, slideId)}
                >
                  <Trash2 size={14} /> Eliminar
                </button>
              </div>
              <span className="ribbon-group-label">Diapositiva</span>
            </div>

            <div className="ribbon-divider" />

            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <button
                  type="button"
                  className="ribbon-btn"
                  disabled={!currentSlide}
                  onClick={() => {
                    onCopySlide();
                    setNotice('Lámina copiada');
                  }}
                >
                  <ClipboardCopy size={14} /> Copiar
                </button>
                <button
                  type="button"
                  className="ribbon-btn"
                  disabled={!hasClipboard || !modId}
                  onClick={() => {
                    onPasteSlide();
                    setNotice('Lámina pegada');
                  }}
                >
                  <ClipboardPaste size={14} /> Pegar
                </button>
              </div>
              <span className="ribbon-group-label">Portapapeles</span>
            </div>

            <div className="ribbon-divider" />

            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <select
                  className="ribbon-select"
                  aria-label="Layout 16:9"
                  disabled={!currentSlide}
                  value={currentSlide?.layout || 'split-image'}
                  onChange={(e) =>
                    onUpdateSlide({ ...currentSlide, layout: e.target.value })
                  }
                >
                  {LAYOUT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <span className="ribbon-group-label">Diseño 16:9</span>
            </div>

            <div className="ribbon-divider" />

            <div className="ribbon-group">
              <form className="ribbon-group-controls" onSubmit={handleSearchSubmit}>
                <input
                  type="text"
                  className="ribbon-search-input"
                  placeholder="Buscar texto..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <button type="submit" className="ribbon-btn">
                  <Search size={14} /> Ir
                </button>
              </form>
              <span className="ribbon-group-label">Buscar</span>
            </div>
          </>
        )}

        {activeTab === 'insertar' && (
          <>
            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <button type="button" className="ribbon-btn" disabled={!currentSlide} onClick={handleInsertBullet}>
                  + Viñeta
                </button>
                <button type="button" className="ribbon-btn" disabled={!currentSlide} onClick={handleInsertCard}>
                  <PlusSquare size={14} /> + Tarjeta
                </button>
                <button type="button" className="ribbon-btn" disabled={!currentSlide} onClick={handleInsertStep}>
                  <Wrench size={14} /> + Paso BITE
                </button>
                <button type="button" className="ribbon-btn" disabled={!currentSlide} onClick={() => handleSetCallout('info')}>
                  <MessageSquareWarning size={14} /> Nota
                </button>
                <button type="button" className="ribbon-btn" disabled={!currentSlide} onClick={() => handleSetCallout('warning')}>
                  Precaución
                </button>
                {getSlideCallout(currentSlide) && (
                  <button type="button" className="ribbon-btn danger" onClick={() => handleSetCallout('remove')}>
                    Quitar aviso
                  </button>
                )}
              </div>
              <span className="ribbon-group-label">Bloques Estructurados</span>
            </div>

            <div className="ribbon-divider" />

            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <button type="button" className="ribbon-btn primary" disabled={!currentSlide} onClick={() => onOpenAssetPicker('image')}>
                  <FolderOpen size={14} /> Galería
                </button>
                <button type="button" className="ribbon-btn" disabled={!currentSlide} onClick={() => onOpenAssetPicker('secondaryImage')}>
                  <ImageIcon size={14} /> Sec.
                </button>
                <button
                  type="button"
                  className="ribbon-btn"
                  disabled={!currentSlide || uploadBusy}
                  onClick={() => imageInputRef.current?.click()}
                >
                  <Upload size={14} /> {uploadBusy ? 'Subiendo...' : 'PC'}
                </button>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  style={{ display: 'none' }}
                  onChange={handleFileUploadChange}
                />
              </div>
              <span className="ribbon-group-label">Imágenes</span>
            </div>

            <div className="ribbon-divider" />

            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <button type="button" className="ribbon-btn" disabled={!currentSlide} onClick={() => handleAddFreeElement('text')}>
                  <Type size={14} /> Texto
                </button>
                <button type="button" className="ribbon-btn" disabled={!currentSlide} onClick={() => handleAddFreeElement('rect')}>
                  <Square size={14} /> Rectángulo
                </button>
                <button type="button" className="ribbon-btn" disabled={!currentSlide} onClick={() => handleAddFreeElement('circle')}>
                  <Circle size={14} /> Círculo
                </button>
                <button type="button" className="ribbon-btn" disabled={!currentSlide} onClick={() => handleAddFreeElement('arrow')}>
                  <ArrowRight size={14} /> Flecha
                </button>
                <button type="button" className="ribbon-btn" disabled={!currentSlide} onClick={() => handleAddFreeElement('line')}>
                  <Minus size={14} /> Línea
                </button>
                <button type="button" className="ribbon-btn" disabled={!currentSlide} onClick={() => handleAddFreeElement('badge')}>
                  <Tag size={14} /> Etiqueta
                </button>
                <button type="button" className="ribbon-btn" disabled={!currentSlide} onClick={() => onOpenAssetPicker('freeElement')}>
                  <ImageIcon size={14} /> Img. Flotante
                </button>
              </div>
              <span className="ribbon-group-label">Objetos Libres (Figma / Slides)</span>
            </div>
          </>
        )}

        {activeTab === 'texto' && (
          activeRichSel ? (
            <>
              <div className="ribbon-group">
                <div className="ribbon-group-controls">
                  <span className="ribbon-notice-pill" style={{ background: '#0072CE' }}>
                    Texto sombreado ({activeRichSel.fontSize}px)
                  </span>
                </div>
                <span className="ribbon-group-label">Selección Activa</span>
              </div>

              <div className="ribbon-divider" />

              <div className="ribbon-group">
                <div className="ribbon-group-controls">
                  <select
                    className="ribbon-select"
                    value={
                      FONT_CHOICES.find((f) =>
                        String(activeRichSel.fontFamily || '')
                          .toLowerCase()
                          .includes(f.value.split(',')[0].replace(/['"]/g, '').trim().toLowerCase())
                      )?.value || FONT_CHOICES[1].value
                    }
                    onChange={(e) => applyRichFormat({ fontFamily: e.target.value })}
                  >
                    {FONT_CHOICES.map((f) => (
                      <option key={f.label} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Reducir tamaño (-2px)"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyRichFormat({ fontSizeDelta: -2 })}
                  >
                    A-
                  </button>
                  <label className="ribbon-num-field" title="Tamaño selección (px)">
                    Pt
                    <input
                      type="number"
                      min={10}
                      max={140}
                      value={activeRichSel.fontSize || 24}
                      onChange={(e) => applyRichFormat({ fontSize: Math.max(10, Number(e.target.value)) })}
                    />
                  </label>
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Aumentar tamaño (+2px)"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyRichFormat({ fontSizeDelta: 2 })}
                  >
                    A+
                  </button>
                </div>
                <span className="ribbon-group-label">Fuente & Tamaño</span>
              </div>

              <div className="ribbon-divider" />

              <div className="ribbon-group">
                <div className="ribbon-group-controls">
                  <button
                    type="button"
                    className={`ribbon-btn ${activeRichSel.isBold ? 'active' : ''}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyRichFormat({ toggleBold: true })}
                  >
                    <Bold size={14} />
                  </button>
                  <button
                    type="button"
                    className={`ribbon-btn ${activeRichSel.isItalic ? 'active' : ''}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyRichFormat({ toggleItalic: true })}
                  >
                    <Italic size={14} />
                  </button>
                  <button
                    type="button"
                    className={`ribbon-btn ${activeRichSel.isUnderline ? 'active' : ''}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyRichFormat({ toggleUnderline: true })}
                  >
                    <Underline size={14} />
                  </button>
                </div>
                <span className="ribbon-group-label">Formato</span>
              </div>

              <div className="ribbon-divider" />

              <div className="ribbon-group">
                <div className="ribbon-group-controls">
                  <label className="ribbon-color-chip" title="Color del texto sombreado">
                    <span>Texto</span>
                    <input
                      type="color"
                      value={activeRichSel.color || '#040A5B'}
                      onChange={(e) => applyRichFormat({ color: e.target.value })}
                    />
                  </label>
                  <label className="ribbon-color-chip" title="Resaltado de fondo">
                    <span>Resaltar</span>
                    <input
                      type="color"
                      defaultValue="#FEF08A"
                      onChange={(e) => applyRichFormat({ backgroundColor: e.target.value })}
                    />
                  </label>
                  {ACCENT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className="ribbon-swatch"
                      style={{ background: hex }}
                      title={`Color texto ${hex}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applyRichFormat({ color: hex })}
                    />
                  ))}
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Limpiar formato de selección"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyRichFormat({ clearFormat: true })}
                  >
                    <RotateCcw size={14} /> Limpiar
                  </button>
                </div>
                <span className="ribbon-group-label">Colores Selección</span>
              </div>
            </>
          ) : selectedEl && ['text', 'badge', 'rect', 'circle'].includes(selectedEl.type) ? (
            <>
              <div className="ribbon-group">
                <div className="ribbon-group-controls">
                  <span className="ribbon-notice-pill" style={{ background: '#040A5B' }}>
                    Cuadro seleccionado
                  </span>
                  <button
                    type="button"
                    className="ribbon-btn"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onSelectElement?.(null)}
                  >
                    Estilo lámina
                  </button>
                </div>
                <span className="ribbon-group-label">Modo Texto</span>
              </div>

              <div className="ribbon-divider" />

              <div className="ribbon-group">
                <div className="ribbon-group-controls">
                  <select
                    className="ribbon-select"
                    value={selectedEl.fontFamily || FONT_CHOICES[0].value}
                    onChange={(e) => patchSelectedEl({ fontFamily: e.target.value })}
                  >
                    {FONT_CHOICES.map((f) => (
                      <option key={f.label} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="ribbon-btn"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      patchSelectedEl({ fontSize: Math.max(12, (selectedEl.fontSize || 28) - 2) })
                    }
                  >
                    A-
                  </button>
                  <label className="ribbon-num-field" title="Tamaño de fuente (px)">
                    Pt
                    <input
                      type="number"
                      min={12}
                      max={140}
                      value={selectedEl.fontSize || 28}
                      onChange={(e) => patchSelectedEl({ fontSize: Math.max(12, Number(e.target.value)) })}
                    />
                  </label>
                  <button
                    type="button"
                    className="ribbon-btn"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      patchSelectedEl({ fontSize: Math.min(140, (selectedEl.fontSize || 28) + 2) })
                    }
                  >
                    A+
                  </button>
                </div>
                <span className="ribbon-group-label">Fuente & Tamaño</span>
              </div>

              <div className="ribbon-divider" />

              <div className="ribbon-group">
                <div className="ribbon-group-controls">
                  <button
                    type="button"
                    className={`ribbon-btn ${(selectedEl.fontWeight || 700) >= 700 ? 'active' : ''}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      patchSelectedEl({ fontWeight: (selectedEl.fontWeight || 700) >= 700 ? 400 : 800 })
                    }
                  >
                    <Bold size={14} />
                  </button>
                  <button
                    type="button"
                    className={`ribbon-btn ${selectedEl.fontStyle === 'italic' ? 'active' : ''}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      patchSelectedEl({ fontStyle: selectedEl.fontStyle === 'italic' ? 'normal' : 'italic' })
                    }
                  >
                    <Italic size={14} />
                  </button>
                  <button
                    type="button"
                    className={`ribbon-btn ${selectedEl.textDecoration === 'underline' ? 'active' : ''}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      patchSelectedEl({
                        textDecoration: selectedEl.textDecoration === 'underline' ? 'none' : 'underline',
                      })
                    }
                  >
                    <Underline size={14} />
                  </button>
                  <button
                    type="button"
                    className={`ribbon-btn ${selectedEl.textTransform === 'uppercase' ? 'active' : ''}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      patchSelectedEl({
                        textTransform: selectedEl.textTransform === 'uppercase' ? 'none' : 'uppercase',
                      })
                    }
                  >
                    AA
                  </button>
                </div>
                <span className="ribbon-group-label">Formato</span>
              </div>

              <div className="ribbon-divider" />

              <div className="ribbon-group">
                <div className="ribbon-group-controls">
                  {['left', 'center', 'right'].map((al) => (
                    <button
                      key={al}
                      type="button"
                      className={`ribbon-btn ${(selectedEl.textAlign || 'center') === al ? 'active' : ''}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => patchSelectedEl({ textAlign: al })}
                    >
                      {al === 'left' ? <AlignLeft size={14} /> : al === 'center' ? <AlignCenter size={14} /> : <AlignRight size={14} />}
                    </button>
                  ))}
                </div>
                <span className="ribbon-group-label">Alineación</span>
              </div>

              <div className="ribbon-divider" />

              <div className="ribbon-group">
                <div className="ribbon-group-controls">
                  <label className="ribbon-color-chip" title="Color de texto">
                    <span>Texto</span>
                    <input
                      type="color"
                      value={selectedEl.textColor?.startsWith('#') ? selectedEl.textColor : '#040A5B'}
                      onChange={(e) => patchSelectedEl({ textColor: e.target.value })}
                    />
                  </label>
                  <label className="ribbon-color-chip" title="Color de fondo de caja">
                    <span>Fondo</span>
                    <input
                      type="color"
                      value={selectedEl.fill?.startsWith('#') ? selectedEl.fill : '#FFFFFF'}
                      onChange={(e) => patchSelectedEl({ fill: e.target.value })}
                    />
                  </label>
                  <button
                    type="button"
                    className={`ribbon-btn ${!selectedEl.fill || selectedEl.fill === 'transparent' ? 'active' : ''}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => patchSelectedEl({ fill: 'transparent', strokeWidth: 0 })}
                  >
                    Sin fondo
                  </button>
                  {ACCENT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className="ribbon-swatch"
                      style={{ background: hex }}
                      title={`Color texto ${hex}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => patchSelectedEl({ textColor: hex })}
                    />
                  ))}
                  <button
                    type="button"
                    className="ribbon-btn danger"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={deleteSelectedEl}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <span className="ribbon-group-label">Colores & Caja</span>
              </div>
            </>
          ) : (
          <>
            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <select
                  className="ribbon-select"
                  disabled={!currentSlide}
                  value={styleCfg.fontFamily || FONT_CHOICES[1].value}
                  onChange={(e) => updateSlideStyle({ fontFamily: e.target.value })}
                >
                  {FONT_CHOICES.map((f) => (
                    <option key={f.label} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="ribbon-btn"
                  disabled={!currentSlide || currentFontScale <= 0.85}
                  onClick={() => updateSlideStyle({ fontScale: Number((currentFontScale - 0.05).toFixed(2)) })}
                >
                  A-
                </button>
                <span className="ribbon-mono-readout">{Math.round(currentFontScale * 100)}%</span>
                <button
                  type="button"
                  className="ribbon-btn"
                  disabled={!currentSlide || currentFontScale >= 1.25}
                  onClick={() => updateSlideStyle({ fontScale: Number((currentFontScale + 0.05).toFixed(2)) })}
                >
                  A+
                </button>
              </div>
              <span className="ribbon-group-label">Fuente Global & Escala</span>
            </div>

            <div className="ribbon-divider" />

            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <button
                  type="button"
                  className={`ribbon-btn ${styleCfg.titleBold !== false ? 'active' : ''}`}
                  disabled={!currentSlide}
                  title="Negrita en título"
                  onClick={() => updateSlideStyle({ titleBold: styleCfg.titleBold === false })}
                >
                  <Bold size={14} />
                </button>
                <button
                  type="button"
                  className={`ribbon-btn ${styleCfg.titleItalic ? 'active' : ''}`}
                  disabled={!currentSlide}
                  title="Cursiva en título"
                  onClick={() => updateSlideStyle({ titleItalic: !styleCfg.titleItalic })}
                >
                  <Italic size={14} />
                </button>
                <button
                  type="button"
                  className={`ribbon-btn ${styleCfg.titleUnderline ? 'active' : ''}`}
                  disabled={!currentSlide}
                  title="Subrayado en título"
                  onClick={() => updateSlideStyle({ titleUnderline: !styleCfg.titleUnderline })}
                >
                  <Underline size={14} />
                </button>
                <button
                  type="button"
                  className={`ribbon-btn ${styleCfg.titleUppercase ? 'active' : ''}`}
                  disabled={!currentSlide}
                  title="Mayúsculas"
                  onClick={() => updateSlideStyle({ titleUppercase: !styleCfg.titleUppercase })}
                >
                  AA
                </button>
              </div>
              <span className="ribbon-group-label">Formato Título</span>
            </div>

            <div className="ribbon-divider" />

            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <button
                  type="button"
                  className={`ribbon-btn ${!styleCfg.headerAlign || styleCfg.headerAlign === 'left' ? 'active' : ''}`}
                  disabled={!currentSlide}
                  onClick={() => updateSlideStyle({ headerAlign: 'left' })}
                >
                  <AlignLeft size={14} />
                </button>
                <button
                  type="button"
                  className={`ribbon-btn ${styleCfg.headerAlign === 'center' ? 'active' : ''}`}
                  disabled={!currentSlide}
                  onClick={() => updateSlideStyle({ headerAlign: 'center' })}
                >
                  <AlignCenter size={14} />
                </button>
                <button
                  type="button"
                  className={`ribbon-btn ${styleCfg.headerAlign === 'right' ? 'active' : ''}`}
                  disabled={!currentSlide}
                  onClick={() => updateSlideStyle({ headerAlign: 'right' })}
                >
                  <AlignRight size={14} />
                </button>
              </div>
              <span className="ribbon-group-label">Alineación</span>
            </div>

            <div className="ribbon-divider" />

            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <label className="ribbon-color-chip" title="Color de título">
                  <span>Título</span>
                  <input
                    type="color"
                    value={styleCfg.titleColor || '#040A5B'}
                    onChange={(e) => updateSlideStyle({ titleColor: e.target.value })}
                  />
                </label>
                <label className="ribbon-color-chip" title="Color de texto">
                  <span>Texto</span>
                  <input
                    type="color"
                    value={styleCfg.textColor || '#0F172A'}
                    onChange={(e) => updateSlideStyle({ textColor: e.target.value })}
                  />
                </label>
                <label className="ribbon-color-chip" title="Color acento">
                  <span>Acento</span>
                  <input
                    type="color"
                    value={styleCfg.accentColor || '#0072CE'}
                    onChange={(e) => updateSlideStyle({ accentColor: e.target.value })}
                  />
                </label>
                {ACCENT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    className="ribbon-swatch"
                    style={{ background: hex }}
                    title={`Acento ${hex}`}
                    onClick={() => updateSlideStyle({ accentColor: hex })}
                  />
                ))}
              </div>
              <span className="ribbon-group-label">Colores</span>
            </div>

            <div className="ribbon-divider" />

            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <select
                  className="ribbon-select"
                  value={styleCfg.cardRadius ?? 14}
                  onChange={(e) => updateSlideStyle({ cardRadius: Number(e.target.value) })}
                >
                  <option value={0}>Esquinas 0px</option>
                  <option value={10}>Esquinas 10px</option>
                  <option value={14}>Esquinas 14px</option>
                  <option value={22}>Esquinas 22px</option>
                </select>
                <select
                  className="ribbon-select"
                  value={styleCfg.padding || 'normal'}
                  onChange={(e) => updateSlideStyle({ padding: e.target.value })}
                >
                  <option value="compact">Margen Compacto</option>
                  <option value="normal">Margen Normal</option>
                  <option value="spacious">Margen Amplio</option>
                </select>
              </div>
              <span className="ribbon-group-label">Geometría</span>
            </div>
          </>
          )
        )}

        {activeTab === 'fondo' && (
          <>
            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <button
                  type="button"
                  className={`ribbon-btn ${!styleCfg.theme || styleCfg.theme === 'auto' ? 'active' : ''}`}
                  disabled={!currentSlide}
                  onClick={() => updateSlideStyle({ theme: 'auto', backgroundPreset: undefined, backgroundColor: undefined })}
                >
                  <Sparkles size={14} /> Auto
                </button>
                <button
                  type="button"
                  className={`ribbon-btn ${styleCfg.theme === 'light' ? 'active' : ''}`}
                  disabled={!currentSlide}
                  onClick={() => updateSlideStyle({ theme: 'light', backgroundPreset: undefined, backgroundColor: undefined, titleColor: undefined, textColor: undefined })}
                >
                  <Sun size={14} /> Modo Claro
                </button>
                <button
                  type="button"
                  className={`ribbon-btn ${styleCfg.theme === 'dark' ? 'active' : ''}`}
                  disabled={!currentSlide}
                  onClick={() => updateSlideStyle({ theme: 'dark', backgroundPreset: undefined, backgroundColor: undefined, titleColor: undefined, textColor: undefined })}
                >
                  <Moon size={14} /> Modo Navy
                </button>
              </div>
              <span className="ribbon-group-label">Tema de Lámina</span>
            </div>

            <div className="ribbon-divider" />

            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                {[
                  { id: 'white', label: 'Blanco', theme: 'light' },
                  { id: 'soft', label: 'Gris Técnico', theme: 'light' },
                  { id: 'sky', label: 'Cielo Aero', theme: 'light' },
                  { id: 'navy', label: 'Navy Aero', theme: 'dark' },
                  { id: 'midnight', label: 'Medianoche', theme: 'dark' },
                ].map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    className={`ribbon-btn ${styleCfg.backgroundPreset === bg.id ? 'active' : ''}`}
                    onClick={() =>
                      updateSlideStyle({
                        theme: bg.theme,
                        backgroundPreset: bg.id,
                        backgroundColor: undefined,
                      })
                    }
                  >
                    {bg.label}
                  </button>
                ))}
                <label className="ribbon-color-chip" title="Color de fondo personalizado">
                  <PaintBucket size={13} />
                  <input
                    type="color"
                    value={styleCfg.backgroundColor || '#FFFFFF'}
                    onChange={(e) =>
                      updateSlideStyle({
                        backgroundColor: e.target.value,
                        backgroundPreset: undefined,
                      })
                    }
                  />
                </label>
              </div>
              <span className="ribbon-group-label">Fondos</span>
            </div>

            <div className="ribbon-divider" />

            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <button
                  type="button"
                  className={`ribbon-btn ${currentSlide?.image?.fit !== 'cover' ? 'active' : ''}`}
                  disabled={!currentSlide?.image?.src}
                  onClick={() => handleImageFit('contain')}
                >
                  Img Contener
                </button>
                <button
                  type="button"
                  className={`ribbon-btn ${currentSlide?.image?.fit === 'cover' ? 'active' : ''}`}
                  disabled={!currentSlide?.image?.src}
                  onClick={() => handleImageFit('cover')}
                >
                  Img Cubrir
                </button>
                <button
                  type="button"
                  className={`ribbon-btn ${styleCfg.showTopBar !== false ? 'active' : ''}`}
                  onClick={() => updateSlideStyle({ showTopBar: styleCfg.showTopBar === false })}
                >
                  Barra Sup.
                </button>
                <button
                  type="button"
                  className={`ribbon-btn ${styleCfg.showFooter !== false ? 'active' : ''}`}
                  onClick={() => updateSlideStyle({ showFooter: styleCfg.showFooter === false })}
                >
                  Pie 16:9
                </button>
              </div>
              <span className="ribbon-group-label">Lienzo</span>
            </div>

            <div className="ribbon-divider" />

            <div className="ribbon-group">
              <div className="ribbon-group-controls">
                <button
                  type="button"
                  className="ribbon-btn primary"
                  disabled={!currentSlide}
                  onClick={() => {
                    onApplyStyleToModule();
                    setNotice('Estilo aplicado al módulo');
                  }}
                >
                  Aplicar al módulo
                </button>
                <button
                  type="button"
                  className="ribbon-btn"
                  disabled={!currentSlide}
                  onClick={() => {
                    onApplyStyleToAll();
                    setNotice('Estilo aplicado a todas las láminas');
                  }}
                >
                  Aplicar a todo
                </button>
                <button
                  type="button"
                  className="ribbon-btn"
                  disabled={!currentSlide?.style}
                  onClick={resetSlideStyle}
                >
                  <RotateCcw size={14} /> Restablecer
                </button>
              </div>
              <span className="ribbon-group-label">Sincronización</span>
            </div>
          </>
        )}

        {activeTab === 'objeto' && (
          <>
            {selectedEl ? (
              <>
                <div className="ribbon-group">
                  <div className="ribbon-group-controls">
                    <label className="ribbon-num-field">
                      X
                      <input
                        type="number"
                        value={Math.round(selectedEl.x || 0)}
                        onChange={(e) => patchSelectedEl({ x: Number(e.target.value) })}
                      />
                    </label>
                    <label className="ribbon-num-field">
                      Y
                      <input
                        type="number"
                        value={Math.round(selectedEl.y || 0)}
                        onChange={(e) => patchSelectedEl({ y: Number(e.target.value) })}
                      />
                    </label>
                    <label className="ribbon-num-field">
                      W
                      <input
                        type="number"
                        value={Math.round(selectedEl.w || 220)}
                        onChange={(e) => patchSelectedEl({ w: Math.max(20, Number(e.target.value)) })}
                      />
                    </label>
                    <label className="ribbon-num-field">
                      H
                      <input
                        type="number"
                        value={Math.round(selectedEl.h || 80)}
                        onChange={(e) => patchSelectedEl({ h: Math.max(16, Number(e.target.value)) })}
                      />
                    </label>
                    <label className="ribbon-num-field">
                      °
                      <input
                        type="number"
                        value={Math.round(selectedEl.rotation || 0)}
                        onChange={(e) => patchSelectedEl({ rotation: Number(e.target.value) })}
                      />
                    </label>
                    <label className="ribbon-num-field">
                      %
                      <input
                        type="number"
                        min={10}
                        max={100}
                        value={Math.round((selectedEl.opacity ?? 1) * 100)}
                        onChange={(e) =>
                          patchSelectedEl({ opacity: Math.min(1, Math.max(0.1, Number(e.target.value) / 100)) })
                        }
                      />
                    </label>
                  </div>
                  <span className="ribbon-group-label">Geometría Figma</span>
                </div>

                <div className="ribbon-divider" />

                <div className="ribbon-group">
                  <div className="ribbon-group-controls">
                    <label className="ribbon-color-chip" title="Relleno">
                      <span>Fill</span>
                      <input
                        type="color"
                        value={selectedEl.fill?.startsWith('#') ? selectedEl.fill : '#CFDEFF'}
                        onChange={(e) => patchSelectedEl({ fill: e.target.value })}
                      />
                    </label>
                    <label className="ribbon-color-chip" title="Borde / Trazo">
                      <span>Stroke</span>
                      <input
                        type="color"
                        value={selectedEl.stroke?.startsWith('#') ? selectedEl.stroke : '#0072CE'}
                        onChange={(e) => patchSelectedEl({ stroke: e.target.value })}
                      />
                    </label>
                    <label className="ribbon-color-chip" title="Color de texto">
                      <span>Txt</span>
                      <input
                        type="color"
                        value={selectedEl.textColor?.startsWith('#') ? selectedEl.textColor : '#040A5B'}
                        onChange={(e) => patchSelectedEl({ textColor: e.target.value })}
                      />
                    </label>
                    <label className="ribbon-num-field" title="Tamaño fuente">
                      Pt
                      <input
                        type="number"
                        min={12}
                        max={120}
                        value={selectedEl.fontSize || 28}
                        onChange={(e) => patchSelectedEl({ fontSize: Number(e.target.value) })}
                      />
                    </label>
                  </div>
                  <span className="ribbon-group-label">Estilo Objeto</span>
                </div>

                <div className="ribbon-divider" />

                <div className="ribbon-group">
                  <div className="ribbon-group-controls">
                    <button type="button" className="ribbon-btn" title="Alinear izquierda" onClick={() => alignSelectedEl('left')}>
                      <AlignHorizontalJustifyStart size={14} />
                    </button>
                    <button type="button" className="ribbon-btn" title="Centrar horizontal" onClick={() => alignSelectedEl('centerH')}>
                      <AlignHorizontalJustifyCenter size={14} />
                    </button>
                    <button type="button" className="ribbon-btn" title="Alinear derecha" onClick={() => alignSelectedEl('right')}>
                      <AlignHorizontalJustifyEnd size={14} />
                    </button>
                    <button type="button" className="ribbon-btn" title="Alinear arriba" onClick={() => alignSelectedEl('top')}>
                      <AlignVerticalJustifyStart size={14} />
                    </button>
                    <button type="button" className="ribbon-btn" title="Centrar vertical" onClick={() => alignSelectedEl('centerV')}>
                      <AlignVerticalJustifyCenter size={14} />
                    </button>
                    <button type="button" className="ribbon-btn" title="Alinear abajo" onClick={() => alignSelectedEl('bottom')}>
                      <AlignVerticalJustifyEnd size={14} />
                    </button>
                    <button type="button" className="ribbon-btn" title="Traer al frente" onClick={() => zOrderSelectedEl('front')}>
                      <BringToFront size={14} />
                    </button>
                    <button type="button" className="ribbon-btn" title="Enviar atrás" onClick={() => zOrderSelectedEl('back')}>
                      <SendToBack size={14} />
                    </button>
                    <button type="button" className="ribbon-btn" title="Duplicar" onClick={duplicateSelectedEl}>
                      <Copy size={14} />
                    </button>
                    <button
                      type="button"
                      className={`ribbon-btn ${selectedEl.locked ? 'active' : ''}`}
                      title={selectedEl.locked ? 'Desbloquear' : 'Bloquear'}
                      onClick={() => patchSelectedEl({ locked: !selectedEl.locked })}
                    >
                      {selectedEl.locked ? <Lock size={14} /> : <Unlock size={14} />}
                    </button>
                    <button type="button" className="ribbon-btn danger" title="Eliminar objeto" onClick={deleteSelectedEl}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <span className="ribbon-group-label">Alinear & Capas</span>
                </div>
              </>
            ) : selectedBlockKey ? (
              <>
                <div className="ribbon-group">
                  <div className="ribbon-group-controls">
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 11.5,
                        color: 'var(--aero-blue-dark)',
                        fontWeight: 700,
                        padding: '0 6px',
                      }}
                    >
                      {selectedBlockKey}
                    </span>
                    <label className="ribbon-num-field" title="Desplazamiento horizontal (px)">
                      ΔX
                      <input
                        type="number"
                        value={Math.round(selectedBlockTransform?.dx || 0)}
                        onChange={(e) => patchSelectedBlock({ dx: Number(e.target.value) || 0 })}
                      />
                    </label>
                    <label className="ribbon-num-field" title="Desplazamiento vertical (px)">
                      ΔY
                      <input
                        type="number"
                        value={Math.round(selectedBlockTransform?.dy || 0)}
                        onChange={(e) => patchSelectedBlock({ dy: Number(e.target.value) || 0 })}
                      />
                    </label>
                    <label className="ribbon-num-field" title="Ancho fijo (px)">
                      W
                      <input
                        type="number"
                        min={160}
                        placeholder="Auto"
                        value={selectedBlockTransform?.w ? Math.round(selectedBlockTransform.w) : ''}
                        onChange={(e) => {
                          const v = e.target.value === '' ? undefined : Math.max(160, Number(e.target.value));
                          patchSelectedBlock({ w: v });
                        }}
                      />
                    </label>
                    <label className="ribbon-num-field" title="Alto fijo (px)">
                      H
                      <input
                        type="number"
                        min={48}
                        placeholder="Auto"
                        value={selectedBlockTransform?.h ? Math.round(selectedBlockTransform.h) : ''}
                        onChange={(e) => {
                          const v = e.target.value === '' ? undefined : Math.max(48, Number(e.target.value));
                          patchSelectedBlock({ h: v });
                        }}
                      />
                    </label>
                  </div>
                  <span className="ribbon-group-label">Bloque Seleccionado</span>
                </div>

                <div className="ribbon-divider" />

                <div className="ribbon-group">
                  <div className="ribbon-group-controls">
                    <button
                      type="button"
                      className="ribbon-btn"
                      title="Traer bloque al frente"
                      onClick={() => {
                        const maxZ = Object.values(blockTransforms).reduce(
                          (m, t) => Math.max(m, Number(t?.z) || 1),
                          5
                        );
                        patchSelectedBlock({ z: maxZ + 1 });
                      }}
                    >
                      <BringToFront size={14} /> Al frente
                    </button>
                    <button
                      type="button"
                      className="ribbon-btn"
                      title="Enviar bloque atrás"
                      onClick={() => patchSelectedBlock({ z: 1 })}
                    >
                      <SendToBack size={14} /> Atrás
                    </button>
                    <button
                      type="button"
                      className="ribbon-btn"
                      onClick={resetSelectedBlock}
                      title="Restablecer posición y tamaño de este bloque"
                    >
                      <RotateCcw size={14} /> Restablecer bloque
                    </button>
                    {hasAnyBlockTransforms && (
                      <button
                        type="button"
                        className="ribbon-btn danger"
                        onClick={resetAllBlocks}
                        title="Restablecer todos los bloques de la lámina"
                      >
                        <RotateCcw size={14} /> Restablecer lámina
                      </button>
                    )}
                  </div>
                  <span className="ribbon-group-label">Capas & Restablecer</span>
                </div>
              </>
            ) : (
              <>
                <div className="ribbon-group">
                  <div className="ribbon-group-controls">
                    {(modules || []).map((m) => (
                      <button
                        key={m.moduleId}
                        type="button"
                        className={`ribbon-btn ${m.moduleId === modId ? 'active' : ''}`}
                        onClick={() => onJumpModule(m.moduleId)}
                      >
                        {m.moduleCode}
                      </button>
                    ))}
                  </div>
                  <span className="ribbon-group-label">Saltar a Módulo</span>
                </div>

                <div className="ribbon-divider" />

                <div className="ribbon-group">
                  <div className="ribbon-group-controls">
                    {[
                      { label: 'Ajustar', val: null },
                      { label: '75%', val: 0.75 },
                      { label: '100%', val: 1 },
                      { label: '125%', val: 1.25 },
                    ].map((z) => (
                      <button
                        key={z.label}
                        type="button"
                        className={`ribbon-btn ${canvasZoom === z.val ? 'active' : ''}`}
                        onClick={() => onChangeZoom(z.val)}
                      >
                        <ZoomIn size={13} /> {z.label}
                      </button>
                    ))}
                  </div>
                  <span className="ribbon-group-label">Zoom 16:9</span>
                </div>

                <div className="ribbon-divider" />

                <div className="ribbon-group">
                  <div className="ribbon-group-controls">
                    <button type="button" className={`ribbon-btn ${showGrid ? 'active' : ''}`} onClick={onToggleGrid}>
                      <Grid size={14} /> Cuadrícula
                    </button>
                    <button type="button" className={`ribbon-btn ${showGuides ? 'active' : ''}`} onClick={onToggleGuides}>
                      <Ruler size={14} /> Guías
                    </button>
                    <button type="button" className={`ribbon-btn ${snapToGrid ? 'active' : ''}`} onClick={onToggleSnap}>
                      <Magnet size={14} /> Snap 20px
                    </button>
                    <button type="button" className={`ribbon-btn ${showLeftSidebar ? 'active' : ''}`} onClick={onToggleLeftSidebar}>
                      <PanelLeft size={14} /> Izq.
                    </button>
                    <button type="button" className={`ribbon-btn ${showRightSidebar ? 'active' : ''}`} onClick={onToggleRightSidebar}>
                      <PanelRight size={14} /> Der.
                    </button>
                    {hasAnyBlockTransforms && (
                      <button
                        type="button"
                        className="ribbon-btn danger"
                        onClick={resetAllBlocks}
                        title="Restablecer todas las posiciones y tamaños de esta lámina"
                      >
                        <RotateCcw size={14} /> Restablecer posiciones
                      </button>
                    )}
                  </div>
                  <span className="ribbon-group-label">Mesa de Trabajo (Figma)</span>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
