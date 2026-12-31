# Roadmap

The 1.0 deliverable is a working standalone edition compiler and review desk. Future work is deliberately tied to evidence about how editors use it:

1. **Multiple editions with shared sources:** test the current JSON format against onboarding, support, and training editions drawn from one source library. Introduce independent acceptance decisions and export manifests before adding UI.
2. **Richer Markdown fidelity:** adopt an audited offline parser only with a regression corpus covering headings, fenced/indented code, labels, internal links, nested lists, tables and print output. Preserve the current clean-text/offline option.
3. **Word-processing interchange:** a tested DOCX adapter with fidelity notes and export round-trip checks. Do not silently flatten unsupported content.
4. **Source refresh at folder scale:** explicit folder selection, deterministic matching and a complete non-destructive preview. No remote includes or file watching by default.
5. **Review history and reconciliation:** support selective workspace merge and per-section acceptance history. Never infer approval from an automatic merge.
6. **Wider verification:** native Windows/macOS, Firefox/Safari, screen readers and long-document print testing. Add a version-migration fixture before changing the schema.

No roadmap item is implied to be available today.
