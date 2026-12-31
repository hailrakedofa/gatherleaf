"""Build a deterministic release ZIP from declared product files, not an editor's workspace."""
import io
import os
from pathlib import Path
import stat
import sys
import zipfile

ROOT = Path(__file__).absolute().parents[1]
# Relative to the release root. Never discover inputs by walking a checkout:
# even ordinary use of the README walkthrough leaves workspace/export files there.
RELEASE_FILES = (
    "Gatherleaf.html",
    "LICENSE",
    "README.md",
    "cli.cjs",
    "docs/QA.md",
    "docs/design.md",
    "docs/roadmap.md",
    "examples/first-week.gatherleaf.json",
    "examples/support-v1.md",
    "examples/support-v2.md",
    "package.json",
    "scripts/build.cjs",
    "scripts/package.py",
    "src/core.js",
    "src/demo.js",
    "src/index.html",
    "src/style.css",
    "src/ui.js",
    "tests/browser.py",
    "tests/cli.test.cjs",
    "tests/core.test.cjs",
    "tests/package.py",
    "tests/print.py",
)


def product_bytes(rel):
    path = ROOT
    parts = rel.split("/")
    for index, part in enumerate(parts):
        path = path / part
        try:
            info = path.lstat()
        except FileNotFoundError:
            raise ValueError(f"Missing release input: {rel}") from None
        # Reject directory links too, including junctions on Windows.
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
            raise ValueError(f"Linked release input or parent: {rel}")
        valid = stat.S_ISREG if index == len(parts) - 1 else stat.S_ISDIR
        if not valid(info.st_mode):
            raise ValueError(f"Invalid release input: {rel}")
    return path.read_bytes()


def package(output):
    target = Path(output)
    target = target.parent.resolve() / target.name
    root = ROOT.resolve()
    if target == root or root in target.parents or os.path.lexists(target):
        raise ValueError("Use a new output path outside the source tree.")

    # This small, self-contained product fits in memory. Finish validating,
    # reading and compressing every entry before creating the destination.
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        for rel in RELEASE_FILES:
            entry = zipfile.ZipInfo("Gatherleaf/" + rel, (2026, 12, 29, 0, 0, 0))
            entry.create_system = 3  # Unix file-mode metadata on every host
            entry.external_attr = (0o100755 if rel == "cli.cjs" else 0o100644) << 16
            archive.writestr(entry, product_bytes(rel), zipfile.ZIP_DEFLATED, compresslevel=9)
    with target.open("xb") as destination:
        destination.write(buffer.getbuffer())
    print(f"{len(RELEASE_FILES)} files: {target}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python scripts/package.py OUTPUT.zip")
    try:
        package(sys.argv[1])
    except (OSError, ValueError) as error:
        sys.exit(str(error))
