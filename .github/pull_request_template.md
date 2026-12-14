<!--
PR TITLE: Conventional Commits, in English. PRs are squash-merged with a
blank message, so the title alone becomes the commit on main and decides
the release and its notes:

  feat: ...         -> MINOR release + production deploy
  fix: ... / perf:  -> PATCH release + production deploy
  <type>!: ...      -> MAJOR release (0.x jumps to 1.0.0; reserved for the e-commerce launch)
  docs, chore, ci, build, refactor, revert, style, test -> no release, no deploy

Format: <type>[optional scope][!]: <description>
Imperative mood, lowercase, no trailing period. The whole title fits in 72
characters. A breaking change needs the ! in the title: a BREAKING CHANGE
footer in this description isn't part of the commit.
-->

## What and why

<!-- What changed and why, for the reviewer. This description doesn't go into
     the commit or the release notes; only the title does. -->

## Components

<!-- Every component in `components/` this PR creates or changes, including a
     change that comes from a shared style. One per line, by name:
     - `ComboboxField`: created
     - `TextField`: changed
     Otherwise write "No component created or changed". -->

## Screens

<!-- Every screen this PR creates or changes, including its dialogs and a
     change that comes from a shared component. One per line, by the file of
     its route:
     - `app/admin/usuarios/[id]/page.tsx`: changed
     - `app/admin/estoque/page.tsx`: created
     Otherwise write "No screen created or changed". -->

## Release impact

<!-- Check one. It must match the type in the PR title. -->

- [ ] No release (`docs`, `chore`, `ci`, `build`, `refactor`, `revert`, `style`, `test`)
- [ ] PATCH (`fix`, `perf`): bug fix or performance improvement
- [ ] MINOR (`feat`): new feature or compatible visible change
- [ ] MAJOR (`!`): breaks something for customers or for stored data

## Design

<!-- Design and architecture changes follow the design-doc workflow: the
     design document is reviewed, approved, and committed before any code. -->

- [ ] Not needed (small change: copy tweak or one-off fix)
- [ ] Approved design document: `docs/designs/<timestamp>-<feature>/design.md`

## Checks

- [ ] `npm run lint`, `npm run format:check`, `npm run knip`, `npm run typecheck`, and `npm test` pass
- [ ] `npm run test:e2e` passes, or the change can't affect a page
- [ ] `npm run test:storybook` and `npm run build-storybook` pass, or the change can't affect a component
- [ ] New or changed behavior is covered by a unit or E2E test, and unit coverage stays at 90% or more

<!-- Delete the groups below that don't apply to this PR. -->

**Interface**

- [ ] Checked on desktop and mobile, with the screenshots under Evidence
- [ ] New pages or interface states (dialogs, menus, routes) are covered by the axe scans in `e2e/accessibility.spec.ts`
- [ ] New or changed components in `components/` have stories for their variants and states, and complex interactive components use Base UI
- [ ] Added, renamed, regrouped or removed components have a story `title` in the right Storybook group and are up to date in `.storybook/home.mdx`
- [ ] The axe scans exclude nothing besides Base UI's focus guards
- [ ] User-facing copy is in Portuguese (pt-BR)
- [ ] Motion uses CSS transitions, the Web Animations API, or the View Transitions API; Motion (`motion/react`) only for springs, gestures, or interruptible motion, loaded on demand
- [ ] Animates `transform` and `opacity` (`clip-path`, `filter`, or measured height only with a reason); no layout properties
- [ ] `prefers-reduced-motion` drops movement but keeps fades; hover motion is gated behind `@media (hover: hover) and (pointer: fine)`
- [ ] Images use `next/image` and fonts use `next/font`
- [ ] Button variants and sizes, IconButton, shared loading and alerts match `DESIGN.md` and their Storybook states; the deletion red is scoped to permanent record deletion
- [ ] Error 404/500 keep their approved images/titles, safe descriptions and caller-owned recovery actions; actions adapt to the container width
- [ ] `"use client"` only where there is interactivity
- [ ] Admin pages check access and read their record before `PageContent`, with no `loading.tsx`, and navigate through `AppLink`, `Button` or `useNavigation`
- [ ] Browser preferences use the shared browser storage module for all `localStorage` access

**Server and data**

- [ ] All input is validated on the server
- [ ] Every new Server Action and Route Handler checks authorization
- [ ] New Server Actions are wrapped with `Sentry.withServerActionInstrumentation()`
- [ ] Card data never passes through our server
- [ ] No secrets in the repository or in client code; the WhatsApp number stays out of page text, images, and client components
- [ ] Security fixes use a neutral title and description, with no vulnerability details, alert links, or exploit steps (the PR and its release notes are public)

**Database and access**

- [ ] Migrations are forward-only and safe for the previous release (expand/contract), and `db/schema.d.ts` was regenerated
- [ ] New private entry points are listed in the guard route table
- [ ] A module reads another module's tables only through functions the owner exports in `lib/<module>/public.ts` (ESLint checks the catalog, inventory and purchasing boundaries)
- [ ] Stock changes only through `recordMovements`, and `npm run db:grants` still proves `stock_movements` is append-only
- [ ] New audit actions include their metadata schema
- [ ] Personal-data changes are reflected in `docs/privacy/backoffice-data-inventory.md`
- [ ] Production still migrates, then releases, then deploys. Republishing a deploy does not undo a committed migration

**Configuration and docs**

- [ ] On `main`, CircleCI migrates production only after lint, type checking, unit tests, and `db-check`, then releases, then deploys. PRs run the full validation suite
- [ ] Preview is its own workflow on branches other than `main`: `preview-setup`, then a manual hold, then a reset and seed of `nardini_stg`, then the `staging` alias. It does not wait for `validate`, and those jobs are not required checks
- [ ] The `retention` workflow is scheduled Monday and Friday at 06:00 UTC on `main`, deletes expired audit events and invitations with `AUDIT_MAINTAINER_URL`, and does not migrate or deploy
- [ ] App variables are set in Netlify for Production and Deploy Previews, pipeline-only variables in CircleCI, and both are documented in `docs/deployment.md` (never set `SENTRY_RELEASE` in Netlify)
- [ ] `CATALOG_IMAGE_STORE` stays `catalog-images-prod` in production and `catalog-images-stg` in deploy previews and branch deploys; uploads strip photo metadata, and the sweep never deletes from the production store outside CircleCI on `main`
- [ ] The three `Sentry.init` calls are still in sync
- [ ] Upgrading `@playwright/test` also updates the Playwright image tag in `.circleci/config.yml`
- [ ] Changing the Node.js version updates `.nvmrc`, `engines` in `package.json`, and the `cimg/node` image in `.circleci/config.yml` together
- [ ] The affected docs reflect the change, and the README stays focused on the project overview, local setup, checks, and links
- [ ] Docs, code comments, and this PR are in English; only website and business content is in Portuguese
- [ ] Project mockup skills stay versioned; generated studies stay under `tmp/mockups/`, with no temporary-study references in shipped code or durable product docs
- [ ] Archify output stays in `.archify/` (gitignored); a diagram kept on purpose sits in its design's folder as `docs/designs/<timestamp>-<feature>/<type>.html`
- [ ] This template still matches the project rules and configuration

## Evidence

<!-- Required in every PR: proof of the checks you ran on this branch, not a
     promise that they pass. See "Evidence" in AGENTS.md for how to capture
     and host the images. This repository is public: use seed or test data
     only, with no real person, phone number, token, or vulnerability detail. -->

**Tests**

<!-- One row per check you ran, with its real result. Say which ones you did
     not run and why. For behavior no automated test covers, add the manual
     steps and what you saw. -->

| Check | Command | Result |
| ----- | ------- | ------ |
|       |         |        |

**Screens**

<!-- Required for every new or changed screen, including its dialogs and
     states: desktop and mobile, and before and after for a changed screen.
     Otherwise write "No screen changed". -->

**Storybook**

<!-- Required for every new or changed component: its affected stories, as
     Storybook renders them. Otherwise write "No component changed". -->

## Rollback

<!-- Is it safe to republish the previous deploy on Netlify if this goes wrong?
     If not (data migration, external configuration), say what else is needed.
     After a rollback, the fix ships as a new PR titled fix: ... -->

- [ ] Safe to roll back by republishing the previous deploy
