import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {
  generateExactPptxBuffer,
  generateExactStandaloneHtml,
  generateMarkdownDoc,
  generatePptxBuffer,
  generateStandaloneHtml,
} from './scripts/exporters.mjs';

const ALLOWED_MODULES = new Set(['intro', 'ata31', 'ata23', 'ata34', 'ata22', 'cierre']);
const IMAGE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.svg',
  '.bmp',
  '.avif',
]);

function collectImageAssets(dirPath, publicRoot, results = []) {
  if (!fs.existsSync(dirPath)) return results;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectImageAssets(fullPath, publicRoot, results);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (IMAGE_EXTENSIONS.has(ext)) {
        const rel = path.relative(publicRoot, fullPath).split(path.sep).join('/');
        results.push(`/${rel}`);
      }
    }
  }
  return results;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > 80 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(raw || '{}'));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function aeropostalCourseApi() {
  const rootDir = process.cwd();
  const slidesDir = path.join(rootDir, 'src', 'data', 'slides');
  const publicDir = path.join(rootDir, 'public');
  const assetsDir = path.join(publicDir, 'assets');

  return {
    name: 'aeropostal-course-api',
    configureServer(server) {
      server.middlewares.use('/api/save-module', async (req, res, next) => {
        if (req.method !== 'POST') {
          if (req.method === 'OPTIONS') {
            res.statusCode = 204;
            res.end();
            return;
          }
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await readJsonBody(req);
          const { moduleId, data } = body || {};

          if (!moduleId || !ALLOWED_MODULES.has(moduleId)) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ok: false,
                error: `Invalid moduleId "${moduleId}". Allowed: ${[...ALLOWED_MODULES].join(', ')}`,
              })
            );
            return;
          }

          if (!data || typeof data !== 'object' || Array.isArray(data)) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: 'Invalid module data payload' }));
            return;
          }

          fs.mkdirSync(slidesDir, { recursive: true });
          const targetPath = path.join(slidesDir, `${moduleId}.json`);
          fs.writeFileSync(targetPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: true, moduleId }));
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: err.message || 'Save failed' }));
        }
      });

      server.middlewares.use('/api/assets', (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }

        try {
          const assets = collectImageAssets(assetsDir, publicDir).sort((a, b) =>
            a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
          );
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ assets }));
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ assets: [], error: err.message }));
        }
      });

      server.middlewares.use('/api/upload-asset', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }
        try {
          const body = await readJsonBody(req);
          const { filename, dataUrl } = body || {};
          if (!filename || typeof dataUrl !== 'string') {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: 'Missing filename or dataUrl' }));
            return;
          }
          const m = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i);
          if (!m) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: 'Formato de imagen no soportado (usa PNG, JPG, WEBP o GIF)' }));
            return;
          }
          const buf = Buffer.from(m[2], 'base64');
          if (buf.length > 10 * 1024 * 1024) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: 'Imagen excede el máximo de 10 MB' }));
            return;
          }
          const extMap = {
            'image/png': '.png',
            'image/jpeg': '.jpg',
            'image/jpg': '.jpg',
            'image/webp': '.webp',
            'image/gif': '.gif',
          };
          const cleanBase = path
            .basename(String(filename), path.extname(String(filename)))
            .replace(/[^a-zA-Z0-9_-]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 48) || 'imagen';
          const ext = extMap[m[1].toLowerCase()] || '.png';
          const outName = `${Date.now()}-${cleanBase}${ext}`;
          const uploadsDir = path.join(assetsDir, 'uploads');
          fs.mkdirSync(uploadsDir, { recursive: true });
          fs.writeFileSync(path.join(uploadsDir, outName), buf);

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: true, src: `/assets/uploads/${outName}` }));
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: err.message || 'Upload failed' }));
        }
      });

      server.middlewares.use('/api/export/pptx-exact', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }
        try {
          const body = await readJsonBody(req);
          const capturedSlides = Array.isArray(body?.slides) ? body.slides : [];
          if (capturedSlides.length === 0) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: 'Missing captured slides payload' }));
            return;
          }
          const buffer = await generateExactPptxBuffer(capturedSlides);
          res.statusCode = 200;
          res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation'
          );
          res.setHeader(
            'Content-Disposition',
            'attachment; filename="Avionica-MD80-40h-CopiaFiel.pptx"'
          );
          res.end(buffer);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: err.message || 'Exact PPTX export failed' }));
        }
      });

      server.middlewares.use('/api/export/html-exact', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }
        try {
          const body = await readJsonBody(req);
          const renderedSlides = Array.isArray(body?.slides) ? body.slides : [];
          if (renderedSlides.length === 0) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: 'Missing rendered slides payload' }));
            return;
          }
          const cssPath = path.join(rootDir, 'src', 'styles', 'theme.css');
          const cssText = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : '';
          const html = generateExactStandaloneHtml(renderedSlides, publicDir, cssText);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader(
            'Content-Disposition',
            'attachment; filename="Avionica-MD80-40h-CopiaFiel.html"'
          );
          res.end(html);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: err.message || 'Exact HTML export failed' }));
        }
      });

      server.middlewares.use('/api/export/markdown', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }
        try {
          const body = await readJsonBody(req);
          const modules = Array.isArray(body?.modules) ? body.modules : [];
          if (modules.length === 0) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: 'Missing modules payload' }));
            return;
          }
          const md = generateMarkdownDoc(modules);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
          res.setHeader(
            'Content-Disposition',
            'attachment; filename="Avionica-MD80-40h-Guion.md"'
          );
          res.end(md);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: err.message || 'Markdown export failed' }));
        }
      });

      server.middlewares.use('/api/export/pptx', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }
        try {
          const body = await readJsonBody(req);
          const modules = Array.isArray(body?.modules) ? body.modules : [];
          if (modules.length === 0) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: 'Missing modules payload' }));
            return;
          }
          const buffer = await generatePptxBuffer(modules, publicDir);
          res.statusCode = 200;
          res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation'
          );
          res.setHeader(
            'Content-Disposition',
            'attachment; filename="Avionica-MD80-40h.pptx"'
          );
          res.end(buffer);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: err.message || 'PPTX export failed' }));
        }
      });

      server.middlewares.use('/api/export/html', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }
        try {
          const body = await readJsonBody(req);
          const modules = Array.isArray(body?.modules) ? body.modules : [];
          if (modules.length === 0) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: 'Missing modules payload' }));
            return;
          }
          const html = generateStandaloneHtml(modules, publicDir);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader(
            'Content-Disposition',
            'attachment; filename="Avionica-MD80-40h-Offline.html"'
          );
          res.end(html);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: err.message || 'HTML export failed' }));
        }
      });

      server.watcher.on('add', (file) => {
        const normalized = path.normalize(file);
        if (normalized.startsWith(slidesDir) && normalized.endsWith('.json')) {
          const modId = path.basename(normalized, '.json');
          if (ALLOWED_MODULES.has(modId)) {
            try {
              const data = JSON.parse(fs.readFileSync(normalized, 'utf8'));
              server.ws.send({
                type: 'custom',
                event: 'md80:slides-changed',
                data: { moduleId: modId, data },
              });
            } catch {
              // ignore partial write
            }
          }
        }
      });
    },
    handleHotUpdate({ file, server }) {
      const normalized = path.normalize(file);
      if (normalized.startsWith(slidesDir) && normalized.endsWith('.json')) {
        const modId = path.basename(normalized, '.json');
        if (ALLOWED_MODULES.has(modId)) {
          try {
            const data = JSON.parse(fs.readFileSync(normalized, 'utf8'));
            server.ws.send({
              type: 'custom',
              event: 'md80:slides-changed',
              data: { moduleId: modId, data },
            });
            return [];
          } catch {
            // fallback to default Vite HMR if JSON is temporarily invalid
          }
        }
      }
      return undefined;
    },
  };
}

export default defineConfig({
  base: process.env.VITE_BASE_URL || './',
  plugins: [react(), aeropostalCourseApi()],
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(process.cwd(), 'index.html'),
        editor: path.resolve(process.cwd(), 'editor.html'),
      },
    },
  },
  server: {
    port: 5173,
    open: false,
  },
});
