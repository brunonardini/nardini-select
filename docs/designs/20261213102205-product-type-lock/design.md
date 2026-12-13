# Product type fixed at creation

Status: Approved

## Purpose

A product's type drives its label data, body measurements, facets, options, kit components and stock. Today the type can still change while the product is a draft that was never active, so one save has to decide what to erase, and it does not always work. A draft of type “Alimento” with “Indicação para o cão” filled, changed to “Kit”, is refused with “Corrija os campos indicados”, and the error points at a facet the form no longer shows ([issue #30](https://github.com/brunonardini/nardini-select/issues/30)).

This change fixes the type when the product is created and removes the code that repaired a change. Staff correct a wrong type by deleting the draft and creating the product again. A draft that stock movements point at cannot be deleted, so it gains another way out: it can be archived.

It amends the [catalog design](../20261203175331-product-catalog/design.md) and the [inventory and purchases design](../20261212200550-inventory-purchases/design.md).

## Goals and non-goals

Fixed requirements:

- The edit page shows “Tipo” as read-only, with “O tipo não muda depois do cadastro. Se estiver errado, exclua o rascunho e cadastre de novo.”
- The server refuses any save whose type differs from the stored one.
- “Novo produto” says in the “Tipo” hint that the type cannot change later.
- The code that only serves the change is removed: the confirmation dialog, `formLosses`, `confirmTypeChange`, and the refusal to change to or from kit when there are stock movements.
- A never-active draft with stock movements can be archived.
- Staff who can edit but not publish are told to ask someone who publishes. Permissions do not change.

Non-goals: changing the type in any other way, including from “Duplicar produto”, which keeps copying it; deleting stock history; letting `catalog.edit` delete drafts; archiving a draft that can be deleted.

## Terms

- **Never-active product**: `activated_at` is empty.
- **In use**: at least one of the product's variants is referenced by a stock movement, reversed or not. When purchases ship, a reference from a purchase counts too. This is the check that already refuses deleting a draft.

## Type field

**Creation.** “Tipo” stays a select. Its hint starts with “O tipo não muda depois do cadastro.”, followed by a list of what the less obvious types include and the sentence about products the shop does not sell. The field comes last, after “Nome”, “Marca” and “Categoria”, and takes the full width so the list has room.

**Edit page.** “Tipo” becomes a `ReadOnlyField` in the same cell, for every viewer and status, with a hint below it. The hint always starts with “O tipo não muda depois do cadastro.” For a never-active product whose status is draft, and only for a viewer with `catalog.edit`, a second sentence says how to correct it:

| Viewer         | Draft not in use                                                                        | Draft in use                                                                             |
| -------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Can publish    | “Se estiver errado, exclua o rascunho e cadastre de novo.”                              | “Se estiver errado, arquive o rascunho e cadastre de novo.”                              |
| Cannot publish | “Se estiver errado, cadastre de novo e peça a quem publica para excluir este rascunho.” | “Se estiver errado, cadastre de novo e peça a quem publica para arquivar este rascunho.” |

Active and archived products (an archived draft included), and viewers without `catalog.edit`, see only the first sentence. The long text about what each type includes no longer appears on the edit page, where there is nothing to choose.

The variants and components sections lose their “save the type change first” states. The variants section still waits for unsaved options, with “Salve as opções antes de editar as variantes.”

## Archiving a draft in use

The publication panel offers, to a viewer with `catalog.publish`:

| State                      | Buttons                   |
| -------------------------- | ------------------------- |
| Never-active draft         | Ativar, Excluir rascunho  |
| Never-active draft, in use | Ativar, Arquivar rascunho |
| Active                     | Arquivar                  |
| Archived, never active     | Restaurar rascunho        |
| Archived, was active       | Restaurar                 |

- `statusActions` takes `inUse` as a third argument. The action set stays `activate`, `archive`, `restore` and `delete`; the panel derives the “rascunho” labels, dialog and toasts from an empty `activatedAt`.
- “Arquivar rascunho” opens a confirmation: “O produto {nome} sai dos rascunhos. Os dados e o histórico de estoque ficam guardados e ele pode ser restaurado. Para usar o mesmo SKU ou código de barras em outro produto, apague-os antes nas variantes deste.” The toast reads “Rascunho arquivado”.
- “Restaurar rascunho” returns the product to draft, not to active. It ignores the checklist, so it is enabled with items pending, and runs without a confirmation like “Restaurar”. The toast reads “Rascunho restaurado”.
- While a never-active product is archived, the checklist panel says “Restaure o rascunho para continuar o cadastro.”, both as its description when items are pending and as its text when nothing is. Neither mentions activating.
- Archiving does not require a zero balance, as for active products today. “Saldos” already shows archived products only while they have units, and their stock page still accepts exits and reversals. Staff move the units by recording an exit on the old product and an entry on the new one.
- SKU and GTIN stay unique across every status. An archived product can still be edited, so they can also be cleared after archiving.

## Data flow

Saving the product (`saveProductAction`, `catalog.edit`):

1. The form sends `productType` as loaded. `confirmTypeChange` leaves the input schema; a page open since the previous release still sends it and Zod drops it.
2. The save locks the product and compares the version, as today.
3. `checkProductInput` compares the type with the stored one before any other rule. If it differs, it returns only the `form` error “O tipo não muda depois do cadastro. Recarregue a página.” No facet, option or label error comes with it, because those would point at fields the form does not show. The form already shows a `form` error in the focused summary above the fields; it stays open with the other edits, with no link, toast or refresh.
4. The other rules run against the stored type. The save no longer writes `product_type`, and no longer deletes `variant_fit` or `kit_components` rows.

Loading the edit page: for a never-active draft, the page passes the product's variant ids to `variantsHaveMovements`, which `lib/inventory/io/` exports for pages, and gives the result to the form as `inUse`. For any other product, an archived draft included, it is false without a query. It runs the same query as `hasMovements`, the check the actions use inside their transaction.

Changing the status (`catalog.publish`), under the product lock:

1. `changeProductStatus` reads `inUse` through the check its action passes in, once, inside the transaction and after the product lock. Recording a movement locks the same product row, so no reference appears between the check and the write.
2. The pure `statusChange` receives `inUse` and decides every transition:
   - delete: a never-active draft that is not in use;
   - archive: an active product that no active kit uses, or a never-active draft in use;
   - restore: to active when the product was active before and the checklist is empty; to `draft` when it was never active, even if the checklist is empty.
3. Archiving sets `archived_at`; restoring clears it. The write has one case per target: active, archived and draft. `activated_at` is written only when the product goes active, so a restored draft keeps an editable slug.
4. The audit event stays `catalog.product_status_changed` with `from` and `to`, which already accept draft → archived and archived → draft and already read “arquivou um produto” and “restaurou um produto”.

Refusals:

- Deleting a draft that became in use after the page loaded: “Este produto tem movimentos de estoque ou compras e não pode ser excluído. Arquive o rascunho.” The panel already refreshes after a refusal and then offers “Arquivar rascunho”.
- Archiving a draft that is not in use, possible only with a stale page or a forged request: “Este rascunho não tem movimentos de estoque nem compras. Exclua-o em vez de arquivar.”

No migration is needed: status and dates have no database constraint that ties them together.

## Decisions

- **Type fixed at creation, not a repaired change.** Every new type-specific rule would need its own erase and refusal path, for a mistake usually noticed while the draft is nearly empty.
- **Compare the sent type, not ignore it.** Ignoring would save facets and label data meant for another type, or fail on them with errors about hidden fields.
- **A `form` error, not a `productType` error.** The field is not editable, so a link to it in the error summary would lead nowhere.
- **`ReadOnlyField`, not a disabled select.** The [admin forms design](../20261129113313-admin-forms/design.md) reserves disabled for a field this viewer or account cannot edit now; the type is never edited on this page.
- **Archive only drafts in use, not every draft.** An unused draft has no history to keep, and offering both buttons would leave two ways to do the same thing.
- **A never-active product is restored to draft, not to active.** Archiving must be reversible to the state it left, and first activation stays an explicit “Ativar”.
- **`inUse` passed in by the page and the action, not read by the catalog.** ESLint keeps the catalog from importing `inventory` and `purchasing`.
- **Keep `type` in `PRODUCT_FIELDS`.** Stored audit events may name it, and the same list defines their schema. New events never record it.

## Risks

- **A wrong type noticed late costs the typed data.** The hint on “Novo produto” comes before the choice, and the old draft stays available to copy from until it is deleted.
- **A SKU left on an archived draft blocks the new product.** The archive confirmation says to clear it, and the existing duplicate SKU refusal still appears on the variant.
- **Rolling back the release.** The previous release would offer “Restaurar” for an archived draft and activate it if its checklist is empty. No data is lost, and the product can be archived again.

## Components

- `ReadOnlyField` (`components/read-only-field/`) gains an optional `description`, rendered as a second `dd` in the message row that `TextField` and `SelectField` use, so the cells of a `FormGrid` row stay aligned. Fields without it render as today. New stories: with a description, and with a description beside an editable field in a `FormGrid`.
- `ConfirmDialog`, `ChecklistPanel`, `Button` and the toast are reused unchanged.
- The type hint is a pure function, `typeEditHint`, in `lib/catalog/logic/types.ts`.
- Removed: `formLosses`, `typeChangeLosses`, `typeChanged`, the dialog and its state in `product-form.tsx`, `savedType` in `VariantsSection`, `unsaved` in `ComponentsSection`, the kit stock check in `saveProduct` with its `variantsInUse` parameter, and the `deleteFacets` E2E fixture.

## Privacy

No personal data is read or stored. The audit events keep their current shape, so the inventory needs no entry.

## Integration and verification

One PR, built in this order so no commit leaves a wrong draft without a way out:

1. `statusChange` and `statusActions` with `inUse`, the status save, the edit page check and the publication panel.
2. `ReadOnlyField` description, with stories and `DESIGN.md`.
3. The fixed type: hints, read-only field, server refusal and the removals.
4. Documents: the type rule, the status rules and the type change mentions in the catalog design; data flow step 7 and its refusal text in the inventory design; PR 6 of its roadmap, whose catalog refusals no longer include the type.

Tests:

- **Unit, logic (100%).** `checkProductInput`: a different or unknown type returns only the `form` error, for a draft and an active product, even with facets of another type; a payload that still has `confirmTypeChange` parses without it. Audit: `catalog.product_status_changed` accepts and renders draft → archived and archived → draft. `statusChange` and `statusActions`: every row of the panel table, both refusals, and restore to draft with items pending and with none. `typeEditHint`: each cell of the hint table, plus active, archived and view-only.
- **Unit, components.** `ProductForm`: “Tipo” is text, not a combobox, with the right hint; the payload carries the stored type; a `form` refusal shows in the summary without field links and keeps the edits. `NewProductForm`: the hint. `PublicationPanel`: buttons, dialogs, toasts and the checklist text. `ReadOnlyField`: the description is a `dd` under the same label. The type change tests are deleted.
- **Stories.** The new `ReadOnlyField` stories, with axe.
- **E2E.** In `admin-catalog.spec.ts`, the editor flow checks that the edit page shows the type without a combobox. In the same file, a page is loaded, the stored type is changed directly in the test database without a new version, and the save is refused with the `form` message. In `admin-inventory.spec.ts`, the test that changed the type to Kit is replaced: the panel of a draft with movements offers “Arquivar rascunho” and not “Excluir rascunho”; a movement recorded after the page loads makes “Excluir rascunho” fail with the new message; archiving and restoring return the product to draft with `activated_at` empty. While it is archived, clearing the SKU of its variant lets a new product use that SKU.
- **Accessibility.** `accessibility.spec.ts` scans a draft in use, its archive dialog and the archived draft, on desktop and mobile. The existing draft scan covers the read-only type.
- **Suite.** Typecheck, lint, Prettier, Knip, unit tests with coverage, story tests and E2E.
