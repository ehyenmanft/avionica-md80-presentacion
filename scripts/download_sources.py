import os
import shutil
import urllib.request
import urllib.error

FILES = [
    ("1n3WSuOBDBpsagIaceqzT1uTkVBNj2tRT", os.path.join("sources", "Avionica Curso recurrente.pptx")),
    ("18YL8M3qYHl8S4LgalIgTELQ6WiBQfDBK", os.path.join("sources", "Avionica Laser.pptx")),
    ("1KufOCNHEh1BSddZBgtAGwEZRcTs_PRq2", os.path.join("sources", "003 EWIS 3 PRACTICAS MEJORADAS.ppt")),
    ("1K3gl5cRH1iIYeEhpvH-d4YBpJys5unpH", os.path.join("sources", "curriculum leibis.pdf")),
    ("1J0BRebHLpqIRoOXDN9Ij7sBGs8e4UHc3", os.path.join("sources", "Certificates Leibis Pinto.pdf")),
    ("1KODmpxvY1CFLqDjQe7xlp3NODhtp-iFz", os.path.join("sources", "Aeronautical License.pdf")),
    ("1q2BnydySiixwLiqujRqdED8QBvlxQDN0", os.path.join("public", "assets", "speaker-leibis.jpeg")),
    ("1Jjn6R23oV2LhOicPlquYt5rPeQX4epeK", os.path.join("sources", "whatsapp-ref.jpeg")),
]

def download_file(file_id: str, dest_path: str):
    os.makedirs(os.path.dirname(dest_path), exist_ok=True)
    url = f"https://drive.usercontent.google.com/download?id={file_id}&export=download&confirm=t"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    print(f"Downloading {dest_path} ...")
    with urllib.request.urlopen(req, timeout=180) as resp:
        ct = resp.headers.get("Content-Type", "")
        with open(dest_path, "wb") as f:
            shutil.copyfileobj(resp, f, length=1024 * 256)
    size = os.path.getsize(dest_path)
    with open(dest_path, "rb") as f:
        head = f.read(16)
    print(f"  -> Saved {size:,} bytes | CT={ct} | magic={head[:8]!r}")
    if head.lstrip().startswith(b"<!DOCTYPE") or head.lstrip().startswith(b"<html"):
        raise RuntimeError(f"Downloaded HTML instead of binary file for {dest_path}")

if __name__ == "__main__":
    for fid, dest in FILES:
        if os.path.exists(dest) and os.path.getsize(dest) > 1000:
            print(f"Already exists: {dest} ({os.path.getsize(dest):,} bytes)")
            continue
        download_file(fid, dest)
    print("All downloads complete.")
