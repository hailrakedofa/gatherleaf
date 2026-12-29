"""Reproducible source bundle. Output must be a new file outside the source tree."""
from pathlib import Path
import zipfile, sys
root=Path(__file__).resolve().parents[1]
target=Path(sys.argv[1]).resolve()
if root in target.parents or target.exists():sys.exit("Use a new output path outside the source tree.")
files=[p for p in root.rglob("*") if p.is_file() and ".git" not in p.parts and "__pycache__" not in p.parts]
with zipfile.ZipFile(target,"x",compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for p in sorted(files):
        rel=p.relative_to(root).as_posix(); i=zipfile.ZipInfo("Gatherleaf/"+rel,(2026,12,29,0,0,0));i.compress_type=zipfile.ZIP_DEFLATED;i.external_attr=(0o100755 if rel=="cli.cjs" else 0o100644)<<16;z.writestr(i,p.read_bytes(),compresslevel=9)
print(f"{len(files)} files: {target}")
