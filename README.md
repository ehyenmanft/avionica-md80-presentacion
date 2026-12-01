# Curso Técnico de Aviónica MD-80 (40 Horas · 99 Láminas)

Aplicación web interactiva 16:9 (1920×1080) en **React + Vite + Three.js** para la edición, presentación en sala y exportación del programa técnico de aviónica del avión **McDonnell Douglas MD-80** (ATA 31, ATA 23, ATA 34 y ATA 22).

## Estructura del Curso (40 Horas / 99 Láminas)

| Módulo | Capítulo | Duración | Láminas |
| --- | --- | --- | --- |
| `intro` | Introducción, Perfil del Instructor, Documentación AMM/SSM/WDM y Normativa EWIS | 3 h | 7 |
| `ata31` | Indicación y Registro (EFIS, DFDR, FDAU, FDEP, CAWS, BITE) | 9 h | 18 |
| `ata23` | Comunicaciones (VHF/ACARS, HF, Audio/ACP, SELCAL, PA, CVR, Estática) | 8 h | 21 |
| `ata34` | Navegación (Pitot-Static, CADC, EFIS/IRS, VOR/ILS, ADF/DME, ATC/TCAS, LRRA/WXR, GPWS, WAGS, FMS) | 10 h | 29 |
| `ata22` | Vuelo Automático (DFGC, FGCP, Autoland, Yaw Damper, Mach Trim, A/T, STP BITE) | 9 h | 20 |
| `cierre` | Evaluación de Competencias, Integración de Sistemas y Clausura | 1 h | 4 |

## Funcionalidades Principales

- **Editor visual 16:9 completo**: edición inline directa en láminas, formato enriquecido independiente sobre texto sombreado (fuente, tamaño, negrita, cursiva, subrayado, color y resaltado), bloques y elementos movibles/redimensionables libremente, inserción de formas/anotaciones libres estilo Google Slides & Figma, y selector de imágenes/diagramas desde `public/assets`.
- **Visor 3D interactivo del MD-80 (estilo Blender)**: modelo 3D manipulable con `Three.js` + `OrbitControls`, modos **Sólido / Rayos X / Malla**, Outliner jerárquico por zonas y sistemas ATA, inspección técnica (especificaciones, BITE/AMM) y salto directo a las láminas relacionadas, disponible tanto en el Editor como en el **Modo Presentar**.
- **Exportación multi-formato**:
  - PowerPoint Copia Fiel 1:1 (`.pptx` HD)
  - PowerPoint Editable Nativo (`.pptx`)
  - Web Offline Portable (`.html` autocontenido)
  - PDF 16:9 vectorial (impresión directa)
  - Imagen PNG 1920×1080 de lámina activa
  - Guion completo en Markdown (`.md`) y respaldo JSON

## Requisitos y Comandos

```bash
npm install
npm run validate   # Valida JSONs de módulos, rutas de imágenes y total exacto de 40 horas
npm run dev        # Servidor de desarrollo en http://localhost:5173
npm run build      # Compilación de producción en dist/
```

> Nota: los archivos fuente originales en `sources/` (`.pptx`, `.ppt`, `.pdf`) se gestionan con **Git LFS**. Asegúrate de tener `git lfs install` activo al clonar el repositorio.
