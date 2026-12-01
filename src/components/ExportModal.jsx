import React, { useState } from 'react';
import {
  Download,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  FileText,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  Printer,
  X,
} from 'lucide-react';
import { toJpeg, toPng } from 'html-to-image';
import { getBulletText, getCardFields, getSlideNotes, getStepFields } from '../utils/courseLoader.js';
import { stripRichHtml } from '../utils/richText.js';

function buildClientMarkdown(modules) {
  const lines = ['# Curso Técnico de Aviónica MD-80 (40 Horas)', ''];
  let n = 0;
  for (const mod of modules || []) {
    lines.push('---', '', `## ${mod.moduleCode} — ${mod.moduleTitle} (${mod.hours} h)`, '');
    for (const s of mod.slides || []) {
      n++;
      lines.push(`### Lámina ${n}: ${stripRichHtml(s.title || '')}`);
      if (s.subtitle) lines.push(`*${stripRichHtml(s.subtitle)}*`);
      lines.push('');
      for (const b of s.bullets || []) lines.push(`- ${stripRichHtml(getBulletText(b))}`);
      for (const [ci, c] of (s.cards || []).entries()) {
        const cf = getCardFields(c, ci);
        lines.push(`- **${stripRichHtml(cf.title)}**: ${stripRichHtml(cf.body || cf.items.join('; '))}`);
      }
      for (const [si, st] of (s.steps || []).entries()) {
        const sf = getStepFields(st, si);
        lines.push(`${sf.step}. **${stripRichHtml(sf.title)}**: ${stripRichHtml(sf.detail)}`);
      }
      const notes = getSlideNotes(s);
      if (notes) lines.push('', `**Notas del ponente:** ${notes}`);
      lines.push('');
    }
  }
  return lines.join('\n');
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function captureNodeFilter(node) {
  if (!node || !node.classList) return true;
  if (
    node.classList.contains('canvas-grid-overlay') ||
    node.classList.contains('canvas-guides-overlay') ||
    node.classList.contains('canvas-el-coords') ||
    node.classList.contains('canvas-el-resize') ||
    node.classList.contains('movable-handle-bar') ||
    node.classList.contains('movable-resize-se') ||
    node.classList.contains('movable-resize-e') ||
    node.classList.contains('movable-resize-s') ||
    node.classList.contains('rich-text-floating-bar')
  ) {
    return false;
  }
  return true;
}

export default function ExportModal({
  isOpen,
  modules,
  currentSlide,
  currentFlatIndex,
  totalSlides,
  onClose,
}) {
  const [busyFormat, setBusyFormat] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const flatSlides = [];
  for (const mod of modules || []) {
    for (const s of mod.slides || []) {
      flatSlides.push({
        moduleCode: mod.moduleCode || mod.moduleId?.toUpperCase() || 'MD-80',
        slide: s,
      });
    }
  }

  const runServerExport = async (endpoint, payload, filename, label) => {
    setBusyFormat(endpoint);
    setErrorMsg('');
    setStatusMsg(`Generando ${label} (${totalSlides} láminas)...`);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const blob = await res.blob();
      triggerBlobDownload(blob, filename);
      setStatusMsg(`${label} descargado correctamente (${totalSlides} láminas completas).`);
    } catch (err) {
      if (endpoint === '/api/export/markdown') {
        const md = buildClientMarkdown(modules);
        triggerBlobDownload(new Blob([md], { type: 'text/markdown;charset=utf-8' }), filename);
        setStatusMsg(`Guion Markdown descargado directamente desde el navegador (${totalSlides} láminas).`);
        return;
      }
      if (endpoint === '/api/export/pptx') {
        setStatusMsg('');
        setErrorMsg(
          'En modo web estático (GitHub Pages), usa "PowerPoint Copia Fiel 1:1 (.pptx HD)" arriba que se genera 100% en el navegador.'
        );
        return;
      }
      setErrorMsg(`No se pudo exportar ${label}: ${err.message}`);
      setStatusMsg('');
    } finally {
      setBusyFormat(null);
    }
  };

  const handleExportExactPptx = async () => {
    const printDeck = document.querySelector('.print-deck');
    if (!printDeck) {
      setErrorMsg('No se encontró el contenedor de láminas (.print-deck).');
      return;
    }

    setBusyFormat('pptx-exact');
    setErrorMsg('');
    const prevStyle = printDeck.getAttribute('style') || '';

    try {
      // Mount off-screen with real layout so html-to-image captures 100% of slides cleanly
      printDeck.style.display = 'block';
      printDeck.style.position = 'fixed';
      printDeck.style.left = '-99999px';
      printDeck.style.top = '0';
      printDeck.style.width = '1920px';
      printDeck.style.pointerEvents = 'none';
      printDeck.style.zIndex = '-1';

      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

      const frames = Array.from(printDeck.querySelectorAll('.print-slide-page .slide-frame-1920'));
      const captured = [];

      for (let i = 0; i < frames.length; i++) {
        setStatusMsg(`Capturando copia fiel 1:1 (${i + 1} / ${frames.length})...`);
        const frame = frames[i];
        const dataUrl = await toJpeg(frame, {
          width: 1920,
          height: 1080,
          pixelRatio: 1,
          quality: 0.92,
          cacheBust: false,
          filter: captureNodeFilter,
          style: {
            transform: 'scale(1)',
            transformOrigin: 'top left',
          },
        });
        const metaItem = flatSlides[i];
        captured.push({
          dataUrl,
          notes: getSlideNotes(metaItem?.slide),
        });
      }

      setStatusMsg('Empaquetando PowerPoint Copia Fiel 1:1 (.pptx)...');
      try {
        const res = await fetch('/api/export/pptx-exact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slides: captured }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        triggerBlobDownload(blob, 'Avionica-MD80-40h-CopiaFiel.pptx');
      } catch {
        // Static hosting fallback: build .pptx natively in the browser
        const { default: PptxGenJS } = await import('pptxgenjs');
        const pres = new PptxGenJS();
        pres.layout = 'LAYOUT_WIDE';
        pres.author = 'Leibis Omar Pinto Ortíz · Aeropostal';
        pres.title = 'Aviónica MD-80 · Curso Técnico (40 Horas) · Copia Fiel 1:1';
        for (const item of captured) {
          const s = pres.addSlide();
          s.addImage({ data: item.dataUrl, x: 0, y: 0, w: 13.333, h: 7.5 });
          if (item.notes) s.addNotes(item.notes);
        }
        await pres.writeFile({ fileName: 'Avionica-MD80-40h-CopiaFiel.pptx' });
      }
      setStatusMsg(`PowerPoint Copia Fiel 1:1 descargado (${captured.length} láminas idénticas).`);
    } catch (err) {
      setErrorMsg(`Error generando PPTX Copia Fiel: ${err.message}`);
      setStatusMsg('');
    } finally {
      if (prevStyle) printDeck.setAttribute('style', prevStyle);
      else printDeck.removeAttribute('style');
      setBusyFormat(null);
    }
  };

  const handleExportExactHtml = async () => {
    const printDeck = document.querySelector('.print-deck');
    if (!printDeck) {
      setErrorMsg('No se encontró el contenedor de láminas (.print-deck).');
      return;
    }

    setBusyFormat('html-exact');
    setErrorMsg('');
    setStatusMsg('Recopilando DOM exacto de las láminas e incrustando recursos...');

    try {
      const frames = Array.from(printDeck.querySelectorAll('.print-slide-page .slide-frame-1920'));
      const rendered = frames.map((frame, i) => {
        const metaItem = flatSlides[i];
        return {
          html: frame.outerHTML,
          title: metaItem?.slide?.title || `Lámina ${i + 1}`,
          moduleCode: metaItem?.moduleCode || '',
          notes: getSlideNotes(metaItem?.slide),
        };
      });

      const res = await fetch('/api/export/html-exact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slides: rendered }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `Error HTTP ${res.status}`);
      }
      const blob = await res.blob();
      triggerBlobDownload(blob, 'Avionica-MD80-40h-CopiaFiel.html');
      setStatusMsg(`Presentación Offline Copia Fiel descargada (${rendered.length} láminas exactas).`);
    } catch (err) {
      setErrorMsg(`Error generando HTML Copia Fiel: ${err.message}`);
      setStatusMsg('');
    } finally {
      setBusyFormat(null);
    }
  };

  const handlePrintPdf = () => {
    onClose();
    setTimeout(() => window.print(), 180);
  };

  const handleExportPng = async () => {
    setBusyFormat('png');
    setErrorMsg('');
    setStatusMsg('Capturando lámina actual en 1920×1080...');
    try {
      const el = document.querySelector('.stage-viewport .slide-frame-1920');
      if (!el) throw new Error('No se encontró el lienzo de la lámina activa');
      const dataUrl = await toPng(el, {
        width: 1920,
        height: 1080,
        pixelRatio: 1,
        cacheBust: true,
        filter: captureNodeFilter,
        style: {
          transform: 'scale(1)',
          transformOrigin: 'top left',
        },
      });
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const slug = (currentSlide?.id || `lamina-${currentFlatIndex + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_');
      triggerBlobDownload(blob, `MD80-${slug}-1920x1080.png`);
      setStatusMsg('Imagen PNG 1920×1080 descargada (copia fiel sin guías).');
    } catch (err) {
      setErrorMsg(`No se pudo capturar PNG: ${err.message}`);
      setStatusMsg('');
    } finally {
      setBusyFormat(null);
    }
  };

  const handleExportJson = () => {
    const payload = {
      course: 'Aviónica MD-80 · Curso Técnico 40 Horas',
      exportedAt: new Date().toISOString(),
      totalSlides,
      modules,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerBlobDownload(blob, 'Avionica-MD80-40h-Respaldo.json');
    setStatusMsg('Respaldo JSON del proyecto descargado.');
    setErrorMsg('');
  };

  const options = [
    {
      id: 'pptx-exact',
      icon: Layers,
      title: 'PowerPoint Copia Fiel 1:1 (.pptx HD)',
      badge: '100% IDÉNTICO',
      desc: 'Captura cada lámina a 1920×1080 tal como se ve en el navegador (estilos, colores, objetos Figma y notas del ponente). Compatible con PowerPoint, Google Slides y Keynote.',
      action: handleExportExactPptx,
    },
    {
      id: 'pptx-native',
      icon: FileSpreadsheet,
      title: 'PowerPoint Editable Nativo (.pptx)',
      badge: 'TEXTO EDITABLE',
      desc: 'Genera diapositivas 16:9 con textos, formas, objetos Figma, imágenes duales y notas completamente editables dentro de PowerPoint / Google Slides.',
      action: () =>
        runServerExport('/api/export/pptx', { modules }, 'Avionica-MD80-40h.pptx', 'PowerPoint Editable (.pptx)'),
    },
    {
      id: 'html-exact',
      icon: Globe,
      title: 'Web Offline Copia Fiel (.html)',
      badge: '100% PORTABLE',
      desc: 'Exporta el HTML exacto del navegador con CSS Aeropostal e imágenes incrustadas en base64. Funciona sin internet en cualquier navegador.',
      action: handleExportExactHtml,
    },
    {
      id: 'pdf',
      icon: Printer,
      title: 'Documento PDF 16:9 (.pdf)',
      badge: 'VECTORIAL 16:9',
      desc: 'Impresión vectorial exacta 16in × 9in conservando tipografías, colores, diagramas y objetos libres sin cuadrículas.',
      action: handlePrintPdf,
    },
    {
      id: 'png',
      icon: ImageIcon,
      title: 'Imagen HD Lámina Actual (.png)',
      badge: '1920 × 1080',
      desc: `Captura exacta en alta definición de la lámina activa (#${currentFlatIndex + 1}) sin guías ni marcos de selección.`,
      action: handleExportPng,
    },
    {
      id: 'md',
      icon: FileText,
      title: 'Manual / Guion Completo (.md)',
      badge: 'DOCUMENTO',
      desc: 'Exporta todo el contenido sin omisiones (objetivos, tarjetas, pasos BITE, WDM/SSM, anotaciones y notas del ponente).',
      action: () =>
        runServerExport('/api/export/markdown', { modules }, 'Avionica-MD80-40h-Guion.md', 'Guion Markdown (.md)'),
    },
    {
      id: 'json',
      icon: FileJson,
      title: 'Respaldo Completo del Curso (.json)',
      badge: 'DATOS',
      desc: 'Exporta los 6 módulos completos con su diseño personalizado y objetos libres para reimportar en el editor.',
      action: handleExportJson,
    },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 960, maxHeight: '88vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Download size={20} color="#CFDEFF" />
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 16 }}>
                Exportar Presentación · Copia Fiel y Formatos Compatibles
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#CFDEFF' }}>
                {totalSlides} láminas · Relación 16:9 · Sin omisiones y reflejando los cambios actuales
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-ghost-dark btn-icon"
            onClick={onClose}
            title="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            padding: 20,
            overflowY: 'auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 14,
            background: '#F3F4F5',
          }}
        >
          {options.map((opt) => {
            const Icon = opt.icon;
            const isBusy =
              busyFormat === opt.id ||
              (busyFormat === '/api/export/pptx' && opt.id === 'pptx-native') ||
              (busyFormat === '/api/export/markdown' && opt.id === 'md');
            return (
              <button
                key={opt.id}
                type="button"
                disabled={Boolean(busyFormat)}
                onClick={opt.action}
                style={{
                  textAlign: 'left',
                  background: '#FFFFFF',
                  border: '1.5px solid #D7DADD',
                  borderTop: opt.id === 'pptx-exact' ? '4px solid #040A5B' : '4px solid #0072CE',
                  borderRadius: 12,
                  padding: '16px 16px 14px',
                  cursor: busyFormat ? 'wait' : 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 8,
                      background: '#CFDEFF',
                      color: '#040A5B',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {isBusy ? <Loader2 size={18} className="spin" /> : <Icon size={18} />}
                  </div>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '3px 8px',
                      borderRadius: 999,
                      background: opt.id === 'pptx-exact' ? '#0072CE' : '#040A5B',
                      color: '#FFFFFF',
                    }}
                  >
                    {opt.badge}
                  </span>
                </div>

                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 800,
                    fontSize: 15,
                    color: '#040A5B',
                  }}
                >
                  {opt.title}
                </div>
                <div style={{ fontSize: 12.5, lineHeight: 1.4, color: '#4A5568', flex: 1 }}>
                  {opt.desc}
                </div>
                <div
                  style={{
                    marginTop: 4,
                    fontFamily: 'var(--font-display)',
                    fontWeight: 700,
                    fontSize: 12,
                    color: '#0072CE',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <FileCode2 size={14} /> {isBusy ? 'Procesando...' : 'Descargar / Exportar'}
                </div>
              </button>
            );
          })}
        </div>

        {(statusMsg || errorMsg) && (
          <div
            style={{
              padding: '10px 18px',
              borderTop: '1px solid #D7DADD',
              background: errorMsg ? '#FEF2F2' : '#EFF6FF',
              color: errorMsg ? '#991B1B' : '#040A5B',
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            {errorMsg || statusMsg}
          </div>
        )}
      </div>
    </div>
  );
}
