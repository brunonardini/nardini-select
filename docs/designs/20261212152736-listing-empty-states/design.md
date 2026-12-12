# Listing empty states

Status: Approved

## Purpose

Separate a listing with no records from a search or filter with no matches.
Both states use the female silver-gray Weimaraner and remain embedded below
page headings and controls. The current EmptyState renders an h1 even when a
PageHeader already exists, and several listings use unrelated text-only states.

## Fixed requirements

The standard EmptyState uses the approved landscape illustration. A separate
EmptySearch uses the approved empty-boxes illustration with transparent alpha
and no background panel.

The standard empty illustration shows the female Weimaraner pointing over a
small grassy landscape, with three birds, a ridge, sun, clouds, stones and a path.
The search illustration shows her between empty cardboard boxes. Both retain
transparent alpha and their entire silhouettes. Neither has a background panel.
Existing source images are preserved.

Production assets are public/images/empty-state-landscape.webp and
public/images/empty-search-boxes.webp, with self-contained provenance sidecars.
Visually confirm alpha against both light and dark surfaces and preserve every
paw, tail, bird and prop with object-fit: contain; never flatten onto a color.

## Components and copy

EmptyState remains a synchronous presentation component with optional title, description and
children. The default title is “Por aqui, ainda nada.” and the default description
is “Os registros cadastrados vão aparecer aqui.”. Callers can supply meaningful
listing-specific copy without replacing the illustration. An explicitly empty
description omits the paragraph. Children remain arbitrary React content, so
existing approval messages and forms continue to work; they are not forcibly
interpreted as buttons.

EmptySearch is a new shared synchronous presentation component with the same content inputs.
Its default title is “Nenhum resultado por aqui.” and its default description is
“Não encontramos resultados. Tente outro termo ou ajuste os filtros.”. Children
provide caller-owned recovery actions using existing Button components.
Clearing a search is optional and performed by the listing, not by EmptySearch.
No component reads query parameters or changes navigation by itself.

Both components use an h2 by default. An explicit headingLevel of 1 supports a
standalone page without a PageHeader, including the pending-approval screen.
Illustrations are decorative Next Image assets with reserved dimensions and
responsive sizes. Both components work in server and client import trees, with no
server-only imports, client directive or new dependency.

## Layout

Use Café text, Off-white inherited surface, Karvest headings and Montserrat body.
The standard state is centered vertically and horizontally within a compact
listing content area; it never claims the remaining viewport or hides controls.
Its contained image is up to 330×220px, growing to 360×240px from 600px of
container width. The search state starts vertically with a contained 250×175px
image; from 600px it places an approximately 240px image column beside the text.
The search image surface remains transparent at every size.

Use container queries so wide screens with narrow main columns retain the
mobile composition. Headings use 23–24px and descriptions 14px with comfortable
line height. Content grows naturally with long copy and narrow containers.
Caller-provided action groups stack below 600px and wrap horizontally above it.
Preserve non-button children and avoid selectors that restyle arbitrary forms.

## Integration

Products, brands and categories use EmptyState for a genuinely empty list.
Keep PageHeader, lede and permitted create actions above the state; remove any
duplicate create action inside it. Categories currently omit their header when
empty, so move that header outside the branch. Preserve all editing permissions.
Product search/filter zero results use EmptySearch and the existing clear-filters
navigation. User listing zero results use EmptySearch with its existing toolbar,
focus destination and recovery action. Audit filter zero results use EmptySearch
with their existing controls; this requires no new search or filtering behavior.
A zero-result page reached by pagination is described neutrally, without claiming
that all stored records are absent. When total is positive but the current page
has no items, use EmptySearch with title “Nenhum registro nesta página.” and
description “Volte à primeira página para continuar.”, and the existing
pagination navigation as “Voltar à primeira página”. Query or filter emptiness
uses EmptySearch; a zero total with no active criteria uses EmptyState.
Small nested empty messages in product forms
and invitation disclosures remain unchanged.

The pending-approval screen keeps “Cadastro em aprovação”, its explanatory copy
and sign-out form, with an explicit h1. It must not imply a missing-record problem.
No auth, database, loading, error, pagination, persistence or access rules change.

## Decisions and risks

- Keep two semantic components rather than one public image-switching API:
  consumers express whether records are absent or a query returned no matches.
- Preserve configurable titles and arbitrary children rather than breaking
  existing approval callers. Use a heading-level input to prevent duplicate h1s.
- Use transparent optimized WebP assets with provenance rather than runtime
  dependencies on temporary files. Keep the female identity and all image edges.

Long text and constrained columns can overflow; validate 320px containers and
short desktop windows. Search recovery must keep its existing URL semantics.
No personal data is introduced, stored or logged; no inventory update is needed.

## Documentation and verification

Implement shared components and Storybook first, then integrate the listings.
Update DESIGN.md, the relevant visual context and the Storybook home index.
Document Feedback/EmptyState and Feedback/EmptySearch, defaults, custom copy,
actions, read-only use, long text, narrow containers and mobile/tablet/desktop.

Unit tests verify defaults, overrides, heading levels, arbitrary children and
query-versus-empty integration with existing recovery behavior and permissions.
Story interactions verify keyboard-accessible recovery and disabled controls.
Render both components at 390×844, 834×1194 and 1440×900, plus a 320px column;
run the project's WCAG 2.2 A/AA and best-practice axe rules. Validate affected
listing states and the pending-approval page with seeded data in E2E, including
axe and desktop/mobile screenshots. Missing infrastructure is a blocked check
to report, not a reason to declare the integration verified.
Run typecheck, lint, formatting, Knip, unit tests and affected Storybook tests;
record actual results and limitations. Refresh Graphify after implementation.


