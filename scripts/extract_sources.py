import json
import os
import re
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from PIL import Image
import fitz  # pymupdf

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ROOT / "sources"
EXTRACTED = ROOT / "extracted"
PUBLIC_EXTRACTED = ROOT / "public" / "assets" / "extracted"

WEB_EXTS = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"}

ATA_PATTERNS = [
    ("ATA31", [r"\bata\s*31\b", r"\b31-\d{2}", r"\befis\b", r"\bedis\b", r"\bfma\b", r"\bdfdr\b", r"\bqar\b", r"\binstrument", r"\bindicating\b", r"\brecording\b", r"\beicas\b", r"\bcaution\b", r"\bwarning\b", r"\bannunciator\b", r"\bclock\b"]),
    ("ATA23", [r"\bata\s*23\b", r"\b23-\d{2}", r"\bvhf\b", r"\bhf\b", r"\bselcal\b", r"\bcvr\b", r"\binterphone\b", r"\bpa\b", r"passenger address", r"\bacp\b", r"\baudio\b", r"\bcomunicaci", r"\bcomm\b", r"\bstatic discharger", r"\bptt\b"]),
    ("ATA34", [r"\bata\s*34\b", r"\b34-\d{2}", r"\bvor\b", r"\bils\b", r"\badf\b", r"\bdme\b", r"\batc\b", r"\btransponder\b", r"\bradio altim", r"\blrr?a\b", r"\bwxr\b", r"\bradar\b", r"\btcas\b", r"\bgpws\b", r"\begpws\b", r"\bfms\b", r"\birs\b", r"\bahrs\b", r"\bcadc\b", r"\bpitot\b", r"\bstatic\b", r"\bcompass\b", r"\bnavegaci", r"\bnavigation\b", r"\bmarker\b", r"\barinc\s*429\b"]),
    ("ATA22", [r"\bata\s*22\b", r"\b22-\d{2}", r"\bdfgc\b", r"\bdfgs\b", r"\bfgcp\b", r"\bautothrottle\b", r"\byaw damper\b", r"\bmach trim\b", r"\bautopilot\b", r"\bpiloto autom", r"\bauto\s*flight\b", r"\bflight guidance\b", r"\bservo\b", r"\bflight director\b"]),
    ("BITE", [r"\bbite\b", r"\bself[- ]?test\b", r"\bfault\b", r"\bfalla", r"\bcaza\s*falla", r"\btroubleshooting\b", r"\bmaintenance\b", r"\btest\b"]),
    ("WDM_SSM", [r"\bwdm\b", r"\bssm\b", r"\bwiring\b", r"\besquem", r"\bcableado\b", r"\bpin\b", r"\bplug\b", r"\bshield\b", r"\bbus\b"]),
    ("EWIS", [r"\bewis\b", r"\bwire\b", r"\bharness\b", r"\besd\b", r"\bclamp\b", r"\bchafing\b", r"\bconnector\b"]),
]


def classify_text(text: str) -> list[str]:
    low = text.lower()
    tags = []
    for tag, pats in ATA_PATTERNS:
        if any(re.search(p, low) for p in pats):
            tags.append(tag)
    return tags


def natural_slide_num(filename: str) -> int:
    m = re.search(r"slide(\d+)\.xml$", filename)
    return int(m.group(1)) if m else 0


def convert_or_copy_media(zf: zipfile.ZipFile, media_path: str, out_dir: Path, prefix: str, idx: int) -> str | None:
    ext = Path(media_path).suffix.lower()
    stem = f"{prefix}_img_{idx:03d}"
    raw_bytes = zf.read(media_path)
    out_dir.mkdir(parents=True, exist_ok=True)

    if ext in WEB_EXTS:
        dest = out_dir / f"{stem}{ext}"
        dest.write_bytes(raw_bytes)
        return f"/assets/extracted/{out_dir.name}/{dest.name}"

    if ext in {".emf", ".wmf"}:
        # Try Pillow; on Windows Pillow sometimes opens WMF/EMF, otherwise skip cleanly
        tmp = out_dir / f"{stem}{ext}"
        tmp.write_bytes(raw_bytes)
        try:
            with Image.open(tmp) as im:
                dest = out_dir / f"{stem}.png"
                im.convert("RGBA").save(dest, "PNG")
            tmp.unlink(missing_ok=True)
            return f"/assets/extracted/{out_dir.name}/{dest.name}"
        except Exception:
            tmp.unlink(missing_ok=True)
            return None

    # Other raster formats like .bmp, .tif, .tiff, .wdp
    tmp = out_dir / f"{stem}{ext}"
    tmp.write_bytes(raw_bytes)
    try:
        with Image.open(tmp) as im:
            dest = out_dir / f"{stem}.png"
            im.save(dest, "PNG")
        tmp.unlink(missing_ok=True)
        return f"/assets/extracted/{out_dir.name}/{dest.name}"
    except Exception:
        tmp.unlink(missing_ok=True)
        return None


def extract_pptx(pptx_path: Path, prefix: str) -> list[dict]:
    if not pptx_path.exists():
        print(f"Missing PPTX: {pptx_path}")
        return []
    out_dir = PUBLIC_EXTRACTED / prefix
    out_dir.mkdir(parents=True, exist_ok=True)
    catalog = []

    with zipfile.ZipFile(pptx_path, "r") as zf:
        all_names = set(zf.namelist())
        slide_files = sorted(
            [n for n in all_names if re.match(r"^ppt/slides/slide\d+\.xml$", n)],
            key=natural_slide_num,
        )
        media_cache: dict[str, str | None] = {}
        media_counter = 1

        ns_a = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
        ns_r = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

        for sf in slide_files:
            snum = natural_slide_num(sf)
            xml_bytes = zf.read(sf)
            root = ET.fromstring(xml_bytes)

            # Extract paragraphs of text
            paragraphs = []
            for p in root.iter(f"{ns_a}p"):
                runs = [t.text for t in p.iter(f"{ns_a}t") if t.text]
                line = "".join(runs).strip()
                if line:
                    paragraphs.append(line)
            text = "\n".join(paragraphs)

            # Extract slide rels for images
            rels_path = f"ppt/slides/_rels/slide{snum}.xml.rels"
            images = []
            if rels_path in all_names:
                rels_root = ET.fromstring(zf.read(rels_path))
                for rel in rels_root:
                    rtype = rel.attrib.get("Type", "")
                    target = rel.attrib.get("Target", "")
                    if "image" in rtype and target:
                        # normalize ../media/image1.png -> ppt/media/image1.png
                        norm = os.path.normpath(os.path.join("ppt/slides", target)).replace("\\", "/")
                        if norm in all_names:
                            if norm not in media_cache:
                                web_url = convert_or_copy_media(zf, norm, out_dir, prefix, media_counter)
                                media_cache[norm] = web_url
                                media_counter += 1
                            if media_cache[norm] and media_cache[norm] not in images:
                                images.append(media_cache[norm])

            catalog.append({
                "source": pptx_path.name,
                "sourcePrefix": prefix,
                "slideNumber": snum,
                "text": text,
                "images": images,
                "ataGuess": classify_text(text),
            })
    print(f"Extracted {len(catalog)} slides from {pptx_path.name}, images saved: {sum(1 for v in media_cache.values() if v)}")
    return catalog


def extract_pdfs_to_bio():
    pdf_files = [
        ("CURRICULUM LEIBIS PINTO", SOURCES / "curriculum leibis.pdf"),
        ("CERTIFICATES LEIBIS PINTO", SOURCES / "Certificates Leibis Pinto.pdf"),
        ("AERONAUTICAL LICENSE", SOURCES / "Aeronautical License.pdf"),
    ]
    out_lines = []
    for label, path in pdf_files:
        out_lines.append("=" * 70)
        out_lines.append(f"SOURCE: {label} ({path.name})")
        out_lines.append("=" * 70)
        if not path.exists():
            out_lines.append("[MISSING]")
            continue
        try:
            doc = fitz.open(path)
            for i, page in enumerate(doc, start=1):
                txt = page.get_text("text").strip()
                out_lines.append(f"\n--- Page {i} ---")
                out_lines.append(txt if txt else "[No selectable text / scanned page]")
            doc.close()
        except Exception as e:
            out_lines.append(f"[ERROR reading PDF: {e}]")
        out_lines.append("\n")
    (EXTRACTED / "speaker_bio.txt").write_text("\n".join(out_lines), encoding="utf-8")
    print(f"Saved speaker_bio.txt ({(EXTRACTED / 'speaker_bio.txt').stat().st_size} bytes)")


def extract_ppt_ewis():
    ppt_path = SOURCES / "003 EWIS 3 PRACTICAS MEJORADAS.ppt"
    if not ppt_path.exists():
        print("Missing EWIS ppt")
        return
    data = ppt_path.read_bytes()
    # Extract UTF-16LE and ASCII readable strings from binary .ppt
    utf16_chunks = re.findall(rb"(?:[\x20-\x7e\xa0-\xff]\x00){4,}", data)
    ascii_chunks = re.findall(rb"[\x20-\x7e]{6,}", data)
    lines = []
    seen = set()
    for c in utf16_chunks:
        try:
            s = c.decode("utf-16le", errors="ignore").strip()
            if len(s) >= 5 and s not in seen:
                seen.add(s)
                lines.append(s)
        except Exception:
            pass
    for c in ascii_chunks:
        s = c.decode("ascii", errors="ignore").strip()
        # filter noise
        if len(s) >= 8 and " " in s and not s.startswith(("Root Entry", "PowerPoint Document", "Current User")) and s not in seen:
            seen.add(s)
            lines.append(s)
    (EXTRACTED / "ewis.txt").write_text("\n".join(lines), encoding="utf-8")
    print(f"Saved ewis.txt ({len(lines)} extracted lines)")


if __name__ == "__main__":
    EXTRACTED.mkdir(parents=True, exist_ok=True)
    PUBLIC_EXTRACTED.mkdir(parents=True, exist_ok=True)

    catalog = []
    catalog.extend(extract_pptx(SOURCES / "Avionica Curso recurrente.pptx", "recurrente"))
    catalog.extend(extract_pptx(SOURCES / "Avionica Laser.pptx", "laser"))

    (EXTRACTED / "catalog.json").write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Saved catalog.json with {len(catalog)} total slides")

    extract_pdfs_to_bio()
    extract_ppt_ewis()
