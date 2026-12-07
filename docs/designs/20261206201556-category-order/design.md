# Category order

Status: Approved

## Purpose

`/admin/catalogo/categorias` shows every category as a card in a grid. The only way to change the order is “Mover para cima” or “Mover para baixo” in each card's menu, one step per save. Cards hide the two-level structure (a subcategory is a card whose title starts with “—”), and moving a category from the end of a group to the top takes as many menu trips as places. The order of this list is the order of the shop's category menu, so it is the main thing staff change here.

The page becomes one tree list: top-level categories as rows, each followed by its subcategories, indented. Every row can be dragged by a handle, moved with the keyboard on that handle, or moved through its ⋮ menu, which gains “Mover para o início” and “Mover para o fim”. One save sets the final position directly.

## Goals and non-goals

Fixed requirements:

> Na listagem de Categorias tem a opção de mover a categoria pra cima e para baixo, com essa lista de cards ficou ruim a usabilidade. […] que funcione bem no mobile. E além da opção do menu para movimentar, que também tenha a opção do drag n drop.

The chosen layout is a tree of rows, and drag and drop uses `@dnd-kit/core` with `@dnd-kit/sortable`.

Non-goals: moving a category to another parent by dragging (the edit dialog's “Categoria principal” keeps that job), batch reorder with a separate save, undo in the toast, and changes to the brands page or to the storefront menu.

## Layout

The list sizes from the main column with container queries, like the other admin listings ([DESIGN.md, Admin Listings](../../../DESIGN.md)). The header stays `PageHeader` with “Categorias” and “Nova categoria”; it gains the lede “A ordem desta lista é a ordem do menu da loja.”

- **Below 640px of main width:** one bordered Off-white list with an Argila border and 10px radius. A top-level row has the handle, the name (bold), a meta line (“4 subcategorias · 3 produtos”, or only the product count when it has no children) and the ⋮ menu. Subcategory rows sit in a Light-tinted band indented 22px (12px on viewports under 360px), with the name in semibold and “48 produtos” as meta. An inactive category shows the tag “Inativa” after its name. Rows are at least 52px tall and every control is a 44px target.
- **From 640px:** the rows turn into columns under a header row “Categoria / Produtos / Situação” (uppercase, muted). Produtos is 140px and Situação 110px wide on both levels, so values line up. Situação uses `StatusText` style text “Ativa” or “Inativa” with its dot; the meta line and the tag are hidden with `display: none`. The list is at most 980px wide.
- The column header is decorative (`aria-hidden`). The column values are full phrases (“48 produtos”, “Ativa”) and stay in the accessibility tree, so a row reads as name, product count and situation at every width.

## Interactions

Sibling groups are ordered independently: top-level categories among themselves, subcategories within their parent. A drag never leaves its group, so the parent never changes here. Dragging a top-level row carries its subcategories with it.

- **Pointer and touch.** Dragging starts only from the handle (an `IconButton` with the new `grip` icon, accessible name “Reordenar `<nome>`”), after the pointer moves 4px. One pointer sensor serves mouse, touch and pen. The handle (44px) has `touch-action: none`; the rest of the row scrolls normally on a phone. While dragging, the row gets a Café outline and siblings slide with `transform` only. Near the viewport edges the page scrolls by itself. Dropping outside the group cancels. A drop at the same index sends nothing.
- **Keyboard on the handle.** Space or Enter picks the row up, ↑/↓ move it one place, Space or Enter drops, Esc cancels and restores. Screen reader instructions and announcements are in pt-BR and mount inside the list wrapper, within `<main>`: “`<nome>` pega. Posição 2 de 6.”, “Posição 1 de 6.”, “`<nome>` solta na posição 1 de 6.”, “Movimento cancelado. `<nome>` voltou para a posição 2.”
- **Menu ⋮** (unchanged `Card` menu behavior, now shared): Editar; Mover para cima; Mover para baixo; Mover para o início; Mover para o fim; Excluir. The move items are disabled at the ends of the group; Excluir stays disabled while the category has products or subcategories.
- **Saving.** On drop or menu move, the list shows the new order at once and the moved row is `aria-busy` while the request runs. Handles and menu move items are `aria-disabled` (still focusable) until it ends, so moves never race and focus never drops. Focus stays on the moved row's handle after a drag or keyboard move, and returns to the row's menu trigger after a menu move, on success and on failure. Success: toast “Ordem salva” / “`<nome>` agora é a `N`ª de `M`.”, with `N` and `M` from the server's answer, then a refresh. Refusal or network failure: the list returns to the server order and the toast “Não foi possível salvar a ordem” / “`<nome>` voltou para a posição anterior. Tente de novo.”
- **Read-only** (`catalog.view` without `catalog.edit`): no handles, menus or “Nova categoria”; the rows keep the same columns.
- **Empty:** `EmptyState` “Nenhuma categoria ainda” / “Categorias organizam o menu da loja.” with “Nova categoria” when the viewer can edit.
- **Motion:** siblings slide out of the way, and the dropped row settles, over 180ms `cubic-bezier(.2,0,0,1)`, with `transform` only. Under `prefers-reduced-motion: reduce` the transitions are removed; the order still changes.

## Data flow

1. The server page loads categories through `listCategories` as today and passes `canEdit` from `catalog.edit`.
2. The client list groups rows by `parentId` in the server order and renders one sortable group per sibling list.
3. A drop or a menu move computes the target index in the group and calls `moveCategoryAction({ id, position })`, where `position` is the zero-based index in the group after the move. The client keeps the reordered group as a local override; it is dropped when a new `categories` prop arrives (after the refresh) or when the action fails.
4. The action runs through `withAction` with `catalog.edit` (as today) and validates `id` as a UUID and `position` as an integer from 0 to 999.
5. `moveCategory` in `lib/catalog/io/categories.ts` locks the category's sibling rows (`FOR UPDATE`, ordered by id) and reads them by position inside the transaction, asks the pure `moveToPosition(ids, id, position)` in `lib/catalog/logic/rules.ts` for the new order (the target is clamped to the group; an unknown id returns the list unchanged), and writes dense positions 1..n only for rows whose position changed, with `updated_at`. It records `catalog.category_saved` for the moved category, as today, and returns the saved one-based position and the group size. Concurrent moves are last-write-wins; the lock keeps positions dense and unique. A missing category returns the existing “Categoria não encontrada. Recarregue a página.” refusal.
6. On success the page calls `router.refresh()`; on failure it drops the local order and shows the server's.

The `direction` input and the `neighbor` helper are removed; no migration is needed. A tab left open across the deploy sends the old shape and gets the generic refusal toast; reloading fixes it.

## Decisions

- **`@dnd-kit/core` and `@dnd-kit/sortable`, not Motion `Reorder` or a hand-written engine.** Motion has no keyboard sorting or announcements, and AGENTS.md forbids writing complex interactive controls from scratch; Base UI has no sortable list. dnd-kit brings pointer, touch and keyboard sensors, auto-scroll and live announcements.
- **One `DndContext` per sibling group, not one context with a custom collision rule.** Separate contexts make “never leave the group” structural instead of a rule to test. Each context has a stable `id` so server and client markup match.
- **Pointer-within collision with a closest-center fallback, not closest-center alone.** A top-level row with many subcategories is much taller than a childless one; closest-center picks the wrong target, while the pointer position does not. The keyboard has no pointer and uses the fallback.
- **Last-write-wins, not an expected-order check.** Two staff reordering the same group at once is rare; the server's answer drives the toast and the refresh shows the real order.
- **Absolute target position, not up/down steps.** Drag, “início” and “fim” all need it; one request per move instead of one per place.
- **Immediate save per move, not a batch mode.** Matches the menu's current behavior and the chosen layout; a failure affects one move.
- **No undo in the toast.** The toast has no action slot; the move can be reversed with the same handle or menu.
- **Extract the Card menu into `ActionMenu`, not import Card internals.** The row needs the same Base UI menu; Card keeps its API.
- **Handle as `IconButton` `secondary` with the `grip` icon, not a new IconButton variant.** Grab cursor and `touch-action` live in `SortableList`'s styles.

## Risks

- dnd-kit's last release is from December 2024. The API surface used is small (sensors, `useSortable`, announcements) and wrapped in `SortableList`, so a later swap touches one component.
- Nested contexts may let a pointer on a subcategory handle start the parent's drag. The handle is the only activator in each context; a story play test drags a subcategory and checks the parent order is unchanged.
- Touch drag on iOS can fight page scroll. `touch-action: none` sits only on the handle; verify on the mobile E2E project with touch input.

## Components

- New `components/sortable-list/`: one ordered sibling group (`DndContext` + `SortableContext`), vertical-only, no `DragOverlay` (the row itself moves), with pt-BR instructions and announcements mounted in its wrapper, a `busy` flag while saving and an `onMove(id, position)` callback. `renderItem(item, handle)` renders each row and receives the handle props; an item may render a nested `SortableList`, whose context moves along inside the parent's transform. Second consumer: product variants, which already store `position` and will need ordering.
- New `components/list-row/`: a list row with optional leading slot, title, tag, meta, the two fact columns from 640px and optional `ActionMenu`. Second consumer: the brands list, the other small catalog list.
- New `components/action-menu/`: the Base UI menu now in `components/card/card-actions.tsx`, with the same item contract (`onClick` or `href`, icon, disabled). Card uses it; its stories and tests keep passing.
- `Icon` gains `grip`; `IconButton`, `PageHeader`, `EmptyState`, `StatusText`, `ConfirmDialog` and the toast are reused.
- Page-local: `app/admin/catalogo/categorias/categories-list.tsx` (grouping, optimistic order, toasts) and the existing `CategoryDialog`.
- DESIGN.md Admin Listings gains a paragraph on ordered tree lists.

## Privacy

No personal data is read or stored. The audit entry already exists. No inventory change.

## Integration and verification

1. Add the dependencies, `grip`, `ActionMenu` (Card switched to it), `ListRow` and `SortableList` with stories first: default, read-only, long names, many rows, keyboard-grabbed, saving (disabled), mobile and desktop. Story play tests: keyboard move and drop, Esc cancel, subcategory drag leaves the parent order unchanged, a tall parent dragged past a short one lands in place, menu items disabled at the ends. A picked-up story keeps the row grabbed after its play function so axe scans that state. axe runs on every story.
2. Unit tests: `moveToPosition` at 100% (first, last, clamp, unknown id, same place); `ListRow` and `SortableList` component tests (roles, names, `aria-disabled` handles, `onMove` from the keyboard, no call for a same-index drop); `ActionMenu` keeps the Card menu tests; `categories-list` tests the local override (dropped on new props and on failure) and focus after a menu move.
3. Page integration, then E2E in `e2e/admin-catalog.spec.ts`. Each test creates its own top-level category with three subcategories, named with the worker marker, and only reorders inside it, so workers never share an order. Drag the last subcategory to the top (mouse on desktop; on mobile, touch through CDP `Input.dispatchTouchEvent`, moving past the 4px threshold) and see it first after reload; move one with “Mover para o fim”; a `catalog.view` role sees no handles or menus. Top-level drag is covered by the story tests. `e2e/accessibility.spec.ts` scans the page, an open row menu and a row picked up with the keyboard.
4. `npm run typecheck`, `lint`, `format:check`, `knip`, `test:coverage`, `test:storybook`, `build-storybook`, `test:e2e`, then `graphify update`.
