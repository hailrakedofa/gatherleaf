# Release verification · Gatherleaf 1.0.0

## Scope and evidence

All inputs were invented for these tests. A Linux environment ran Node 24.24.0, Python 3.12, Playwright, Chromium 158.0.8127.0 and pypdf. Neither GitHub nor a hosted document service was involved.

**20 Node tests pass.** They include three subprocess/packaging tests and 17 model/format tests. The CLI sequence starts with an empty edition, imports v1, adds two sections, builds HTML, imports v2, verifies that a final export is blocked and produces no bytes, reorders, accepts, resolves a note, and validates the updated title, anchor numbering and preserved original file. Bad UTF-8 exits 2. A fixed seed exercises 500 line-diff pairs, reconstructing both texts; a larger mismatch exercises the bounded fallback. Literal code references, malformed/duplicate identities, pinned and missing sections, escaping, transaction atomicity, title validity, heading levels and unclosed fenced Markdown are covered.

**Standalone browser workflow passed.** Actual double-click equivalent (file URL), actual file inputs, downloads and IndexedDB. Tested internal navigation, ordering, accepted/source comparison, checklist/export blocker, final HTML readback, portable JSON backup and restore, source search and reset, Unicode filename, import, refresh, missing-section pin, corrupt workspace rejection, empty edition, keyboard skip link, persistent reload and a two-tab stale-write conflict. No page errors or outgoing HTTP requests during this workflow.

**40 responsive checks**: 320, 390, 760, 768 and 1280 pixel widths × four views × two edition states, including an unbroken 160-character title. No horizontal document overflow. Four real rendered desktop/mobile screenshots were inspected. The self-contained layout emphasizes the ordered document and review delta, not a home dashboard.

**Real print engine:** compiled a synthetic 80-section edition through CLI; Chromium resolved all 160 links (80 contents + 80 internal references); actual A4 PDF was 22 pages. Text extraction found each of the 80 unique body markers exactly once. Page count depends on fonts and browser.

**Release packaging:** `python tests/package.py` uses temporary checkouts and the real CLI/packager. A clean ZIP and a second one built after the README walkthrough (five workspace files, a reader export and an extra draft in `docs/`) must match byte for byte. The test also compares all 23 shipped paths and their content. Missing or linked required inputs, including a linked parent directory, must produce no new ZIP. An existing ZIP cannot be overwritten.

**Keyboard and dialog regression:** in desktop Chromium and a 390px mobile-emulated Chromium context, Enter and Space select an outline section, source or exact review item (including two items with the same reference); focus stays on that row and forward/backward Tab moves to its neighbor. The same flow works in a 16-source workspace with a scrollable mobile rail, whose focused rows keep the focus ring inside the scrolling boundary. At 320px a 270-character section title can exceed the rail height; both inset vertical focus edges remain visible even while the row is clipped. Keyboard activation of an action that changes to another view focuses its content heading; pointer activation does not jump to that heading. Focus rings are measured against the adjacent pane, rail and masthead colors, with contrast at least 3:1. Workspace files and Import a source expose their current titles as dialog names; Escape returns to their openers, including after a missing-file validation error. Four before/after screenshots of the ordinary assembly, review and output workflows had identical rendered pixels. This is browser verification, not a screen-reader or physical-device test.

## Reproduce

Run `node --test tests/core.test.cjs tests/cli.test.cjs` and `node scripts/build.cjs`. Optional `tests/browser.py` requires Python Playwright and Chromium, `tests/print.py` also requires pypdf. Point `CHROME_BIN` at an existing executable; `QA_DIR` sets a directory for UI captures. No dependencies are needed to open the shipped HTML or to run the CLI.

## Not verified

Not tested natively on Windows or macOS, or under Firefox, Safari, mobile hardware, assistive technology, arbitrary browser storage policies, or a physical printer. Responsive emulation is not a mobile-device test. The app does not claim full CommonMark fidelity, complete WCAG certification, benchmarking at all upper limits, or independent user demand validation. Review decisions and document content still require an editor.
