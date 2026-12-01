import React, { useEffect, useMemo, useState } from 'react';
import { FolderOpen, RefreshCw, Search, X } from 'lucide-react';
import { resolveAssetUrl } from '../utils/courseLoader.js';

function getAssetFolder(assetPath) {
  const clean = assetPath.replace(/^\/assets\//, '');
  const lastSlash = clean.lastIndexOf('/');
  if (lastSlash === -1) return '(raíz)';
  return clean.slice(0, lastSlash);
}

export default function AssetPickerModal({
  isOpen,
  currentSrc,
  onSelect,
  onClose,
}) {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [folder, setFolder] = useState('ALL');

  const fetchAssets = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/assets');
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.assets)) {
          setAssets(json.assets);
          return;
        }
      }
      const base = import.meta.env?.BASE_URL || '/';
      const manifestUrl = `${base.endsWith('/') ? base : `${base}/`}assets-manifest.json`;
      const mRes = await fetch(manifestUrl);
      if (!mRes.ok) throw new Error(`HTTP ${mRes.status}`);
      const mJson = await mRes.json();
      setAssets(Array.isArray(mJson.assets) ? mJson.assets : []);
    } catch (err) {
      setError(`No se pudieron cargar los recursos: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchAssets();
    }
  }, [isOpen]);

  const folders = useMemo(() => {
    const set = new Set();
    for (const item of assets) {
      set.add(getAssetFolder(item));
    }
    return ['ALL', ...Array.from(set).sort()];
  }, [assets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((item) => {
      if (folder !== 'ALL' && getAssetFolder(item) !== folder) return false;
      if (q && !item.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [assets, folder, search]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FolderOpen size={20} color="#CFDEFF" />
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 16 }}>
                Selector de Imágenes & Diagramas (public/assets)
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#CFDEFF' }}>
                {assets.length} imágenes disponibles · Haz clic para asignar a la lámina
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn btn-ghost-dark btn-sm"
              onClick={fetchAssets}
              disabled={loading}
            >
              <RefreshCw size={13} /> Actualizar
            </button>
            <button
              type="button"
              className="btn btn-ghost-dark btn-icon"
              onClick={onClose}
              title="Cerrar"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-filters">
          <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 340 }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--aero-muted)',
              }}
            />
            <input
              type="text"
              className="field-input"
              style={{ paddingLeft: 32 }}
              placeholder="Buscar por nombre o ruta..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="folder-pills">
            {folders.map((f) => (
              <button
                key={f}
                type="button"
                className={`folder-pill ${folder === f ? 'active' : ''}`}
                onClick={() => setFolder(f)}
              >
                {f === 'ALL' ? 'Todas las carpetas' : f}
              </button>
            ))}
          </div>
        </div>

        <div className="assets-grid">
          {loading && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40, color: 'var(--aero-muted)' }}>
              Escaneando <code>public/assets/</code>...
            </div>
          )}

          {!loading && error && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40, color: 'var(--aero-red)' }}>
              {error}
            </div>
          )}

          {!loading && !error && filtered.length === 0 && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40, color: 'var(--aero-muted)' }}>
              No se encontraron imágenes con ese filtro.
            </div>
          )}

          {!loading &&
            !error &&
            filtered.map((assetPath) => {
              const isSelected = currentSrc === assetPath;
              const shortName = assetPath.replace(/^\/assets\//, '');
              return (
                <div
                  key={assetPath}
                  className={`asset-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    onSelect(assetPath);
                    onClose();
                  }}
                >
                  <div className="asset-card-img-wrap">
                    <img src={resolveAssetUrl(assetPath)} alt={shortName} loading="lazy" decoding="async" />
                  </div>
                  <div className="asset-card-name" title={shortName}>
                    {shortName}
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
