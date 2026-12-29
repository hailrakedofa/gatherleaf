# Design and architecture

## Product decision

The handoff between reusable sources and a small *reviewed* handbook is the product, not a general-purpose editor. Four official workflows informed that choice:

- [Asciidoctor: tagged regions](https://docs.asciidoctor.org/asciidoc/latest/directives/include-tagged-regions/): reusable units need stable identifiers instead of fragile line positions. Our units are selected-level Markdown headings; the original file is never modified.
- [Quarto: book cross-references](https://quarto.org/docs/books/book-crossrefs.html): readers need meaningful references across chapter files; print numbering must reflect the assembled order.
- [MadCap Flare: single-sourcing tutorial](https://docs.madcapsoftware.com/flare2025r2/Flare-Single-Sourcing-Tutorial.pdf): edits to a reused source can affect several appearances. Gatherleaf explicitly separates source refresh from acceptance so a reviewed edition need not immediately adopt fresh text.
- [Read the Docs: pull request previews](https://docs.readthedocs.com/platform/stable/pull-requests.html): review decisions benefit from seeing changed text and the actual rendered result. Here both work offline, without a repository or CI service.

These are established workflows, not market-demand measurements or claims that competing products lack a feature. Gatherleaf does not reuse their code, branding or graphics.

## Two alternatives considered

**A. Three-pane authoring IDE:** persistent sources, outline tree and proof beside one another. Good for authors with a large monitor. It squeezed the proof and gave equal prominence to unselected source fragments and approved material.

**B. Editorial edition desk (chosen):** the outline is a folio index with discrete section numbers. A broad cream proof page shows exactly one accepted section, with its source and stable key directly under its title. Separate source, review and output desks reuse the rail without moving the reader around a dashboard. On narrow screens the rail becomes a bounded, scrollable list above the page. Selection uses a left bar plus a contrasting background, review diffs have explicit +/− signs, controls use actual verbs. No marketing hero, sign-up funnel, fabricated score or metric.

## Modules

- `src/core.js`: pure schema validation, source parser, immutable commands, state classification, link integrity and review queue, line comparison, shared document compiler. A workspace is plain versioned JSON. Applying an invalid command leaves its input untouched.
- `src/ui.js`: outline/source/review/proof views, file import and export, stateful dialogs and persistence. Local selection and filters are presentation state. One IndexedDB read/write transaction checks and increments the active workspace revision; a conflict never silently writes back.
- `src/demo.js`: small hand-built example with a genuine changed source and an unresolved checklist item. No usage counters or synthetic success claims.
- `src/index.html` and `style.css`: semantic shell, keyboard skip navigation, document order and reading surface. Draft proof is a scriptless sandboxed frame. Final HTML emits static, escaped content and a print stylesheet.
- `cli.cjs`: reads/writes the same open workspace format; operation outputs are suitable for an external build or version-control workflow. No API server is needed.

## Invariants

An outline entry is uniquely identified by source ID plus section key. It contains its own accepted title/body; it never dereferences the current source at export. Automatic numbering and anchors depend only on selected outline order and stable IDs. Changed or missing tracking entries and unresolved references/notes block final export regardless of which interface is used. Explicit pinning is the only way to release an intentionally stale snapshot without editing or removing it. Adding a new source heading does not change the edition until selected.

A line diff trims identical prefixes/suffixes, performs LCS inside a bounded middle window, and falls back to exact delete/add for large windows. Replay of either side reconstructs the corresponding input. No probabilistic matching guesses where renamed headings went.
