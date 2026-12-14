# Inventory and purchases roadmap

How the [inventory and purchases design](design.md) ships, one pull request at a time. Each PR passes the full validation suite on its own, leaves `main` releasable, and ships only the migrations, logic, exports and tests its own pages use, so Knip and the coverage thresholds hold at every step.

## Pull requests

| #   | Scope                                           | PR title                                           | Release | Depends on |
| --- | ----------------------------------------------- | -------------------------------------------------- | ------- | ---------- |
| 1   | The approved design doc and this roadmap        | `docs(inventory): approve inventory and purchases` | none    | —          |
| 2   | `ComboboxField` in Storybook                    | `chore(components): add a combobox field`          | none    | 1          |
| 3   | Alphanumeric CNPJ                               | `feat(catalog): accept alphanumeric CNPJ numbers`  | minor   | 1          |
| 4   | Ledger, Saldos, variant page, manual movements  | `feat(inventory): record stock entries and exits`  | minor   | 2          |
| 5   | Movimentos, the full ledger with filters        | `feat(inventory): list every stock movement`       | minor   | 4          |
| 6   | Suppliers and draft purchases                   | `feat(purchasing): manage suppliers and purchases` | minor   | 2, 3, 4    |
| 7   | Receiving, cancelling and duplicating purchases | `feat(purchasing): receive purchases into stock`   | minor   | 5, 6       |

Items 1 to 3 ship together in one pull request, titled like item 3, because they are small and change no shared rule. Items 4 and 5 also ship together, titled like item 4, and items 6 and 7, titled `feat(purchasing): record purchases and receive them into stock`.

## Tasks

### PR 2: ComboboxField

- [x] Build `components/combobox-field/` on the Base UI Combobox, with the label, description, error and disabled states of `SelectField`.
- [x] Handle Enter: choose the highlighted option while the list is open, move to the next field when it is closed.
- [x] Add unit tests and stories (empty, filtered, no match, error, disabled, mobile, Enter open and closed), and list it under Forms on the Storybook home page.

### PR 3: Alphanumeric CNPJ

- [x] Move the CNPJ functions from `lib/catalog/logic/codes.ts` to `lib/documents/logic/cnpj.ts`: normalize, validate and format both formats.
- [x] Use them in the catalog label field.
- [x] Unit tests for both formats, lowercase input, punctuation and wrong check digits.

### PR 4: Ledger and manual movements

Database and access:

- [x] Migration for `stock_movements` (without the purchase reference) and `stock_balances`, then `db:codegen` and `db:lint`.
- [x] Make movements append-only: revoke in the migration, and teach the exception to `db/provision/roles.sql` and `db:grants`.
- [x] Permission keys `inventory.view` and `inventory.edit`, and the route table entries.
- [x] `AdminNavigation` takes the set of areas the viewer can open; add the “Estoque” group with Saldos.

Modules:

- [x] `lib/catalog/public.ts` (list variants, lock variants) and `lib/users/public.ts` (display names).
- [x] ESLint rules for `inventory`, and the rule that keeps the catalog from importing it.
- [x] Pure logic: reasons, input validation, `planMovements`, reversal rules, the Saldos query.
- [x] The ledger write function, with the lock order and the repeated-id check.
- [x] Audit actions `inventory.movement_recorded` and `inventory.movement_reversed`.

Pages:

- [x] Saldos, with search, filter, sort, pagination and empty states.
- [x] The variant page, with its balance and movement history.
- [x] The movement dialog and the “Estornar” confirmation.
- [x] Catalog refusals when a variant has movements: delete a draft product, delete a variant, change the type to or from kit (removed once the type became fixed at creation).

Closing:

- [x] Seeds, the “Estoque e compras” privacy entries for movement authors and notes, and the module rules in AGENTS.md and the PR template.
- [x] E2E: entry and exit, exit above the balance, two identical submits at once, two contexts on the last unit, reverse once, catalog refusals, balance equal to the sum of movements, a view-only role.

### PR 5: Movimentos

- [x] `/admin/estoque/movimentos` with its route table entry and navigation link.
- [x] Filters for variant, kind, reason and period in São Paulo days, kept in the address, with cursor pagination.
- [x] Unit tests for the query and the day limits; E2E for filters and empty results.

### PR 6: Suppliers and draft purchases

- [x] Migration for `suppliers`, `purchases` and `purchase_items`.
- [x] Permission keys `purchasing.view` and `purchasing.edit`, route table entries, and the Compras and Fornecedores links.
- [x] ESLint rules for `purchasing`.
- [x] Pure logic: purchase and supplier validation, totals at the limits, the São Paulo date limit, item eligibility.
- [x] Fornecedores, with its dialog, and deletion only when unused.
- [x] The purchase form: items, live total, “Novo fornecedor”, save, stale version refusal, read-only view for viewers without `purchasing.edit`.
- [x] The purchase listing, with filters, sort, pagination and “Excluir rascunho”.
- [x] Extend the catalog refusals to variants used in purchase items: deleting a draft product and deleting a variant. The same check feeds the edit page, which offers “Arquivar rascunho” for a draft in use. The type needs no check, since it is [fixed at creation](../20261213102205-product-type-lock/design.md).
- [x] Audit actions for suppliers and for purchases created, updated and deleted; seeds; privacy entries for suppliers and purchase authors and notes.
- [x] E2E: save, edit and delete a draft; stale save; supplier in use; catalog refusals; a role with only `inventory.view` is forbidden on `/admin/compras`.

### PR 7: Receiving and cancelling

- [x] Migration that adds the nullable purchase reference to `stock_movements`.
- [x] `lib/inventory/public.ts` exports the ledger write function to `purchasing`.
- [x] Pure transitions, and the entries, reversals and duplicate they produce.
- [x] The “Recebimento” panel, disabled while the form has unsaved changes, and the read-only received and cancelled states.
- [x] “Receber compra” in the card menu and in the panel, leading to the check screen, where every item is ticked before the receipt is confirmed.
- [x] “Duplicar compra” in the card menu, with a confirmation.
- [x] Purchase link on movement cards for viewers with `purchasing.view`.
- [x] Audit actions for purchases received, cancelled and duplicated.
- [x] E2E: receive and see the balances; receive a stale version; receive an item whose variant was deactivated; cancel; refuse cancelling when the balance no longer covers it; duplicate a cancelled purchase.

### Every PR

- [ ] Stories for shared components, axe on each new page, dialog and state, on desktop and mobile.
- [ ] Typecheck, lint, Prettier, Knip, unit tests with coverage, story tests and E2E, with the evidence the PR template asks for.
- [ ] Refresh the code graph.

## Rollout

1. After PR 4 reaches production, an administrator grants `inventory.view` and `inventory.edit` to the roles that need them.
2. Staff count the shelves and record “Saldo inicial” for each variant. Balances are not reliable before that.
3. After PR 6, an administrator grants the `purchasing` keys. Only these roles see costs.
4. Until PR 7 ships, goods that arrive are recorded as manual entries. A draft for those goods must not be received later, or they count twice.

## Why this order

- **Shared pieces first.** The combobox and the CNPJ change are small, stand alone and keep the larger reviews focused.
- **Ledger before purchases.** It is useful on its own, and it carries the most risk: locks, grants and repeated submits.
- **Reversal and catalog refusals with the ledger.** Without them a mistake could not be corrected, or a product with history could fail to delete with an unexpected error.
- **Drafts before receiving.** The form and the stock transitions get separate reviews. Drafts do not change stock, so `main` stays releasable in between.

## Next docs

Sales and orders, with reservations and kit deductions, write exits through the same ledger function. Bulk import, stock value and minimum stock alerts need their own designs.
