# Gatherleaf

**A local edition desk for handbooks, playbooks and handoffs.** Choose sections from source files, arrange a reader's edition, and see exactly what changed when the sources come back. A refresh never silently replaces the text you already approved.

Open **Gatherleaf.html** in a recent desktop browser. There is no account, server, installation, build step, or upload. The same document compiler is available as a dependency-free Node CLI.

## A first edition in five minutes

1. Open the built-in **First-week field guide**. The left-hand order is the reader's order; select a section and follow an internal link. Try **Move up** and watch the section numbers change.
2. In **Review**, select **team/review · changed**. The old and new instructions are displayed line by line. Choose **Accept source revision** to use the new text, or **Keep pinned copy** to retain the old wording intentionally.
3. Read the review item, then mark it resolved when you have checked it. **Output** lists every reason a document is not ready. It will not release a final file while a review decision, internal reference or checklist item is unresolved.
4. Download **print HTML** (open the downloaded file and use the browser's Print / Save as PDF), or **Markdown**. Exported HTML is self-contained and has no scripts.
5. **Workspace files → Download workspace** saves editable JSON including source revisions, accepted snapshots, notes and order. This is different from a reader export. **New edition** starts fresh; save the old workspace first.

## Build your own handbook

- In **Sources → Import file**, choose a UTF-8 Markdown or plain-text file. Pick an enduring source key, e.g. `support`.
- Select H1/H2/H3 heading boundaries, or **Whole file**. Give important headings explicit identifiers: `## Take the shift {#start}`. Keys use lowercase ASCII letters, digits or hyphens (up to 64 characters). For scripts without ASCII transliteration use explicit keys. Repeated keys are rejected. Text before the first matching heading is retained as `preamble`.
- Add exactly the sections you want. A link such as `[[support/start]]` resolves to the target's current **edition** number, not its original file position. A missing target blocks final output. Referencing a section does not silently import it.
- To update an existing source, select it and choose **Refresh from file**. Use its revised file rather than creating a new source id. A renamed heading with the same explicit key is an ordinary change; without a stable key a rename may be reported as removed + new.
- Missing sections retain their accepted text. Pin the snapshot if intentional, otherwise remove the section or correct/reimport the file. Pinned sections are deliberately not updated; resume tracking when ready. Review notes belong to a section and are never printed in the final edition.
- An example pair, `examples/support-v1.md` and `support-v2.md`, lets you try a real revision cycle without personal files. `examples/first-week.gatherleaf.json` is a portable starting workspace.

## CLI and reproducible builds

Requires Node 18+ with no npm install. Start with `node cli.cjs --help`. Example from this directory:

```sh
node cli.cjs new "Support handoff" > 01.json
node cli.cjs import 01.json support 2 examples/support-v1.md > 02.json
node cli.cjs add 02.json support start escalate > 03.json
node cli.cjs refresh 03.json support examples/support-v2.md > 04.json
node cli.cjs status 04.json
node cli.cjs diff 04.json support/escalate
node cli.cjs accept 04.json support/escalate > 05.json
node cli.cjs build 05.json html > handoff.html
```

Output goes to stdout. **Never redirect into the input file:** shells truncate the target before the command starts. Use a new path at every step. The example uses a UTF-8 shell; on Windows CMD use the same commands, or use modern PowerShell's UTF-8 redirection. A workspace can be piped as `-`. Exit 0 = success, 2 = bad arguments/input, 3 = valid but review blocked. `proof` prints visibly marked draft HTML even when final publication is blocked. A failed `build` prints no document.

## Portability, scope and limits

- Browsers normally keep one active edition in IndexedDB. File-origin storage support/persistence is browser-dependent; if blocked, a banner says memory-only. Private mode, moving the HTML file and clearing browser data may lose local state. **Save a workspace file** for backup or moving between machines. This is not cloud sync.
- Save operations compare revisions in one database transaction; a stale tab is not allowed to overwrite a newer edition. Download the stale copy if needed and reload.
- HTML supports paragraphs, bullet lists, nested headings rendered at section subhead level, single-backtick inline code, backtick/tilde fenced blocks and Gatherleaf references. Raw HTML is shown as text. It is **not** a full CommonMark renderer. Markdown export retains other source syntax; Markdown readers differ in support for inline HTML anchors; use HTML for fixed anchors and print. Material from unknown parties should be treated as untrusted in other Markdown readers.
- UTF-8 only. Up to 1 million JS characters per source import, 128 sources, 4,000 sections per source/edition, 250 review notes per section, 12 million serialized workspace characters. Source names and content are inside workspace backups by design. Diff output remains exact, but large replacement regions use coarse delete/add rather than a minimal line diff.
- No file watching, OCR, embedded assets, network fetches, PDF/Word import, multiuser editing, or legal sign-off. It is a human review aid, not a claim that the document's content is correct.

## Development

```sh
node scripts/build.cjs
node --test tests/*.test.cjs
```

The build reproducibly inlines the four source assets into one offline file. On platforms without shell globbing use `node --test tests/core.test.cjs tests/cli.test.cjs`. Optional real Chromium UI suite: `python tests/browser.py` after installing Playwright and a browser, or set `CHROME_BIN` to an existing Chromium executable. For a source release, run `python scripts/package.py ../gatherleaf-source.zip` with a **new** filename outside the project. The ZIP contains only declared product files: working editions, reader exports and extra notes under `docs/` stay out. Edits *inside* a declared file are still included. The packager uses only the Python standard library. Check the release contract with `python tests/package.py` (also uses Node for the sample walkthrough).

See [design and architecture](docs/design.md), [validation](docs/QA.md) and [roadmap](docs/roadmap.md). Original software and sample documents: MIT.
