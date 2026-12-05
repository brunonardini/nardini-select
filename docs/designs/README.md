# Design docs

Approved design docs live here, one folder per feature: `docs/designs/<timestamp>-<feature>/`. `<timestamp>` is the approval time as `YYYYMMDDHHMMSS` (like the migrations), so folders sort by date; `<feature>` is a short kebab-case slug. The folder holds every file of that design: the doc itself as `design.md`, plus any companion such as a `roadmap.md`, diagrams or image specs. Links between files of the same design are relative to the folder.

1. Draft with the `design-doc` skill. Drafts and review notes stay in `.dev/docs/<feature>/` (gitignored).
2. One fresh-context reviewer checks the draft; the findings are resolved with the author.
3. Commit the approved doc here. Code starts only after that.

When structure or ordering drives the decision, draw it with the `archify` skill (see the Diagrams section in [AGENTS.md](../../AGENTS.md)). Keep a diagram the doc depends on in its folder as `<type>.html` (for example `20261203175331-product-catalog/erd.html`) and link it from the doc; other Archify output stays in `.archify/` (gitignored).

Small changes (copy tweaks, one-off fixes) don't need a doc. Ask the `design-doc` skill for a drift check from time to time to catch differences between these docs and the code.

The current home page predates these docs; its approved spec is [design/home-content-v3.md](../../design/home-content-v3.md).
