import React, { useEffect, useMemo, useState } from 'react';
import { MODULE_DEFAULTS, buildOrderedModules } from './utils/courseLoader.js';
import PresenterOverlay from './components/PresenterOverlay.jsx';

const INITIAL_GLOB = import.meta.glob('./data/slides/*.json', { eager: true });

export default function PresentationApp() {
  const [modules, setModules] = useState(() => buildOrderedModules(INITIAL_GLOB));

  useEffect(() => {
    if (!import.meta.hot) return undefined;
    const handleSlidesChanged = ({ moduleId, data }) => {
      if (!moduleId || !data) return;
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
      setModules((prev) => prev.map((m) => (m.moduleId === moduleId ? normalized : m)));
    };
    import.meta.hot.on('md80:slides-changed', handleSlidesChanged);
    return () => {
      import.meta.hot?.off?.('md80:slides-changed', handleSlidesChanged);
    };
  }, []);

  const flatSlides = useMemo(() => {
    const list = [];
    for (const mod of modules) {
      for (const slide of mod.slides || []) {
        list.push({
          moduleId: mod.moduleId,
          moduleCode: mod.moduleCode,
          moduleTitle: mod.moduleTitle,
          moduleHours: mod.hours,
          slide,
        });
      }
    }
    return list;
  }, [modules]);

  return (
    <PresenterOverlay
      modules={modules}
      flatSlides={flatSlides}
      initialIndex={0}
      standalone
    />
  );
}
