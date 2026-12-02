"""Rebuild the synthetic download and portable checkout with deterministic ZIP metadata."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import sys

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "website/products/kid-call"
def archive(output, files):
    with ZipFile(output, "w") as bundle:
        for name, path in sorted(files):
            info = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            info.compress_type = ZIP_DEFLATED
            bundle.writestr(info, path.read_bytes())

if __name__ == "__main__":
    fixture = ROOT / "examples/v1"
    archive(PUBLIC / "synthetic-bench-v1.zip", [(p.name,p) for p in fixture.iterdir() if p.is_file()])
    if len(sys.argv) == 2:
        target = Path(sys.argv[1]).resolve()
        if ROOT in target.parents:
            raise SystemExit("Choose an archive path outside the checkout.")
        files = [p for sub in ("examples","integration","scripts","tests","website") for p in (ROOT/sub).rglob("*") if p.is_file() and "__pycache__" not in p.parts]
        files += [ROOT/"README.md",ROOT/".gitignore",ROOT/"wrangler.json",ROOT/".gitattributes"]
        archive(target, [("oasis-kid-call/"+p.relative_to(ROOT).as_posix(),p) for p in files])

