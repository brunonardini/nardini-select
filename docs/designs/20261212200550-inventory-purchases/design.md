# Inventory and purchases

Status: Approved

## Purpose

The [catalog](../20261203175331-product-catalog/design.md) says what the shop sells, but nothing says how many units it has. Staff cannot record what arrived, what left or why, and the future storefront cannot know what is available.

This design adds two modules. `inventory` keeps the stock of each variant as a ledger of entries and exits. `purchasing` keeps suppliers and purchases, and receiving a purchase writes its entries to that ledger. Sales come later and will write exits through the same function.

## Goals and non-goals

Fixed requirements:

- Stock is controlled by records of entries and exits.
- A record can be made individually, on its own, or come from a control document: entries from purchases, exits from sales.
- Purchases are in scope. Sales are not; they get their own design later.
- A purchase is a draft until it is received. One receipt creates all its entries; there are no partial receipts.
- A purchase records its supplier and the unit cost of each item, plus freight and discount on the total.
- Lots and expiry dates are not controlled now.

Non-goals:

- Sales, reservations and public availability. The catalog design planned inventory together with orders because of reservations; this design ships the ledger first and leaves reservations to the orders design.
- Average cost, stock value and margin reports. The stored unit costs allow them later.
- Minimum stock alerts, guided stocktakes, more than one stock location, bulk import, fiscal note (NF-e) import, accounts payable.

## Terms

- **Movement**: one ledger record for one variant, with a signed whole quantity: positive for an entry, negative for an exit.
- **Balance**: the sum of a variant's movements, in sellable units (one unit is one variant as sold, so a pack of three is one unit).
- **Reversal**: a movement that cancels an earlier one with the opposite quantity.
- **Stockable variant**: any variant of a product that is not a kit. Kits have no balance; the sales design will deduct their components.

## Modules

| Module       | Owns                                       | Calls                                                                                        |
| ------------ | ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `inventory`  | `stock_movements`, `stock_balances`        | `catalog` for variant titles, state and locks; `users` for display names                     |
| `purchasing` | `suppliers`, `purchases`, `purchase_items` | `inventory` to record and reverse entries; `catalog` for variants; `users` for display names |
| `catalog`    | the same tables                            | neither module above; it gains `public.ts`, the reference check and the shared CNPJ function |

Each module exposes what others may use in `lib/<module>/public.ts`, a file that only re-exports functions from its own `io/`. ESLint gains three rules for `lib/`: no other module imports `lib/inventory/io` or `lib/purchasing/io`, as it already does for `lib/catalog/io`; nothing in `lib/catalog` imports `inventory` or `purchasing`, `public.ts` included; and `inventory` does not import `purchasing`. Pages and actions in `app/` may import `io/`, as today. The catalog's `public.ts` exports two functions: one lists variants with title, SKU, search text, product type and state, and one locks a set of variants and returns the same facts. The users' `public.ts` exports display names by id.

## Data model

Tables follow AGENTS.md. Rules live in `lib/inventory/logic/` and `lib/purchasing/logic/`; the database keeps structure and grants.

- `stock_movements`: variant (`RESTRICT`), signed quantity, balance after the movement, reason key, note, reversed movement (nullable, unique), purchase (nullable, `RESTRICT`), author (`SET NULL` when the user is deleted), `created_at`. Indexed by variant and date, and by date. The table is append-only: `app_runtime` gets `SELECT` and `INSERT` only. The migration revokes the rest, and `db/provision/roles.sql` and `db:grants` learn this exception, since both assume full grants on every public table.
- `stock_balances`: variant (primary key, `RESTRICT`), quantity, `updated_at`. A missing row means zero.
- `suppliers`: name (unique, ignoring case), CNPJ (optional, unique when present, stored as 14 uppercase characters without punctuation), `created_at`, `updated_at`.
- `purchases`: supplier (`RESTRICT`), status (`draft`, `received`, `cancelled`), `purchased_on` (a calendar date, no time), document number (optional), freight and discount in centavos, note, `version`, author, `created_at`, `updated_at`, and the date and author of receipt and cancellation. Authors are `SET NULL`, as above.
- `purchase_items`: purchase (cascade), variant (`RESTRICT`), quantity, unit cost in centavos, position; unique on (purchase, variant).

Item and purchase totals are not stored: one pure function computes them in JavaScript integers, which hold the largest total the limits allow, and never in SQL. The listing loads the items of the purchases on its page. Pages show the variant's current title and SKU.

## Movement rules

Reasons are a code catalog with pt-BR labels, like permission keys:

| Kind         | Reasons                                                                                                                           |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Manual entry | Saldo inicial, Ajuste de contagem, Devolução de cliente, Bonificação, Outro                                                       |
| Manual exit  | Venda avulsa, Ajuste de contagem, Perda ou avaria, Produto vencido, Uso interno, Brinde ou doação, Devolução ao fornecedor, Outro |
| System only  | Compra, Estorno                                                                                                                   |

- A manual quantity is a whole number from 1 to 9,999. The form asks for entry or exit and a positive number; the sign is derived. A balance is at most 1,000,000 units; an entry above that is refused. “Outro” requires a note. Notes hold up to 300 characters, with a hint not to write people's names.
- A balance never goes below zero. A refused exit says how many units exist: “Há 3 unidades em estoque. Registre a entrada que falta ou reduza a quantidade.”
- Movements are never edited or deleted. A manual movement is corrected with “Estornar”, once. Reversals and purchase movements cannot be reversed from the ledger; a purchase is cancelled as a whole. Reversing an entry is refused when it would leave a negative balance.
- Manual movements and reversals accept any stockable variant, whatever its state: goods often arrive before a product is published, and an archived product can still have units to count, return or write off. The variant picker shows the state next to the title.
- The movement's date is when it was recorded. Staff who record something late can say so in the note.

## Purchase rules

- A purchase has a supplier, a purchase date that is not in the future (America/Sao_Paulo), and 1 to 100 items, each variant once. Quantity is 1 to 9,999. Unit cost is R$ 0,00 to R$ 100.000,00; zero is a bonus item. Freight has the same range and defaults to zero. The discount defaults to zero and is at most the item total.
- The total is the items plus freight minus discount. When the invoice's unit cost does not fit whole centavos, staff round it and put the difference in freight or discount, so the total matches the paper. The field hint says so.
- A newly added item must be an active variant of a draft or active product. An item already saved, or copied by “Duplicar compra”, stays valid if its variant is later deactivated or its product archived, because the goods still arrive.
- Transitions: draft → received (“Receber compra”), received → cancelled (“Cancelar compra”). A draft can be edited or deleted. Received and cancelled purchases are read-only.
- Receiving writes one entry per item, all or none. If the delivery differs from the order, staff correct the draft first.
- Cancelling writes one reversal per entry, each pointing to the entry and to the purchase. It is refused when any reversal would leave a negative balance, and the message names every such variant with its balance. “Duplicar compra” then creates a corrected draft with the same supplier, items, costs, freight and discount, today's date, and no document number or note.

## Backoffice

The sidebar gains an “Estoque” group: Saldos, Movimentos, Compras, Fornecedores. Each link shows only to whoever may open it, so `AdminNavigation` replaces its `catalog` flag with the set of areas the viewer can open. Pages follow [Admin forms](../20261129113313-admin-forms/design.md) and [Listing empty states](../20261212152736-listing-empty-states/design.md).

- `/admin/estoque` (Saldos): one card per stockable variant with title, SKU, product state, balance and “Sem estoque” at zero. Archived products and inactive variants show only while they have a balance. Search by name, brand or SKU; filter by “Com estoque” or “Sem estoque”; sort by name or balance; pagination as in the catalog. “Novo movimento” opens the movement dialog.
- `/admin/estoque/[variantId]`: the balance, “Registrar entrada”, “Registrar saída” and the variant's movements, newest first, with cursor pagination. An unknown id or a kit variant answers 404.
- `/admin/estoque/movimentos`: every movement, with filters for variant, kind, reason and period (whole days in America/Sao_Paulo), and the audit log's pagination. The address holds filters as ids and keys.
- A movement card shows quantity with sign, kind, reason, variant, balance after, date, author and note. Colour is never the only sign of the kind. A purchase movement links to its purchase for viewers with `purchasing.view` and is plain “Compra” for others. “Estornar” opens a confirmation dialog; a reversed movement shows “Estornado”. A missing author reads “Usuário removido”.
- `/admin/compras`: cards with supplier, purchase date, status, item count and total. Filters by supplier and status, sort by purchase date, pagination. There is no text search: a supplier can be a person trading under their own name, and a search term would sit in the address. The card menu holds “Receber compra”, which opens the check screen below, and “Duplicar compra” and “Excluir rascunho”, each with a confirmation.
- `/admin/compras/nova` and `/admin/compras/[id]`: one form. Identificação has Fornecedor (a `SelectField` with an `IconButton` “Novo fornecedor”), Data da compra, Número do documento and Observação. Itens has one `fieldset` per item (Produto as a `ComboboxField`, Quantidade as a `TextField` with `inputMode="numeric"`, Custo unitário as a `PriceField`, “Remover item 1”) and “Adicionar item”. Totais has Frete e outros custos, Desconto and the live total. “Salvar rascunho” returns to the listing with a toast. For a received or cancelled purchase, or a viewer without `purchasing.edit`, every field is a `ReadOnlyField`, “Cancelar” reads “Voltar à listagem” and the save, add and remove buttons are not rendered.
- On a saved purchase a “Recebimento” panel shows the status and its dates, and, for editors, “Receber compra” or “Cancelar compra”. “Receber compra” opens the check screen, and is disabled while the form has unsaved changes: “Salve o rascunho antes de receber.” “Cancelar compra” asks for a confirmation that names the unit count; success refreshes the page and shows a toast.
- `/admin/compras/[id]/receber` (Conferência de recebimento): for editors, only while the purchase is a draft; otherwise it leads to the purchase page. It shows the purchase data as read-only fields, “Alterar rascunho” beside the heading, and a checkbox and the quantity per item, without costs or totals, with one button that selects or clears all. “Receber” is enabled once every item is ticked, and its confirmation names the unit count and warns that a received purchase cannot be edited. The ticks help whoever checks the goods: they stay in the browser, are never sent or stored, and start empty on each load. “Cancelar” and a successful receipt return to the listing.
- `/admin/compras/fornecedores`: a list like Marcas, with a dialog to create or rename, and delete only when no purchase uses the supplier.

Each listing has its own empty state and an `EmptySearch` for filters with no match. Saldos with no stockable variant links to the catalog for viewers with `catalog.view`.

## Data flow

1. Every page and action is in the guard route table with one permission key. `inventory.view` opens Saldos and Movimentos. `inventory.edit` records and reverses manual movements. `purchasing.view` opens purchases and suppliers, the only places that show costs. `purchasing.edit` manages suppliers and purchases, receiving and cancelling included, without needing `inventory.edit`. Each edit key requires its view key. None requires `catalog.view`: these pages show variant titles and SKUs on their own.
2. Actions run in `withAction` with zod schemas, return `{ ok, errors }` like the catalog's, and take the clock as input to pure functions.
3. All ledger writes go through one `inventory` function that receives the open transaction and a list of movements. In this order, it: locks the distinct products of the variants in share mode, by product id, through the catalog; inserts the missing balance rows in variant id order, skipping the ones that exist; locks the balances in the same order; checks the movement ids and reversals already stored (step 4); calls the pure `planMovements`; and writes movements and balances. A refusal writes nothing. Sales will call it too.
4. The movement dialog creates the movement's UUID each time it opens and sends it with the form; it closes on success, so the next movement gets a new id. After the balance lock, if that id already exists with the same author, variant, quantity and reason, the action answers success and writes nothing, so a double click or a retry after a lost response does not count twice. Any other clash answers “Não foi possível registrar. Feche e tente novamente.” and reveals nothing about the stored record. The same lock makes a second “Estornar” find the first: “Este movimento já foi estornado.”
5. Purchase actions lock the purchase row first and compare `version`, as the catalog does with products: “Esta compra foi alterada por outra pessoa. Recarregue a página.” They then check the transition. This makes a second “Receber compra” or “Cancelar compra” a refusal, not a second set of movements. The lock order is always purchase, products by id, balances by variant id.
6. Saldos reads the variant list from the catalog and all balances, then a pure function searches, filters, sorts and pages them, as the user listing does. The browser receives one page.
7. The catalog must not delete a variant the ledger or a purchase points to. Deleting a draft product and deleting a variant are refused when one is referenced; such a draft can be archived instead. The type is [fixed at creation](../20261213102205-product-type-lock/design.md). Since the catalog cannot import the other modules, the actions in `app/admin/catalogo/` pass it a check built from functions exported by `inventory` and `purchasing`; the catalog calls it after locking the product. Share locks in step 3, also taken when a draft purchase is saved, stop a reference from appearing in between. The refusals read “Este produto tem movimentos de estoque ou compras e não pode ser excluído. Arquive o rascunho.” and, for a variant, suggest deactivating it.
8. Audit events are defined in `lib/audit/logic/actions.ts` with strict metadata and a pt-BR template. They hold ids, keys and integers only:

   | Action                                                                | Entity   | Metadata                             |
   | --------------------------------------------------------------------- | -------- | ------------------------------------ |
   | `inventory.movement_recorded`                                         | variant  | movement id, signed quantity, reason |
   | `inventory.movement_reversed`                                         | variant  | movement id, reversed movement id    |
   | `purchasing.purchase_created`, `purchase_updated`, `purchase_deleted` | purchase | none                                 |
   | `purchasing.purchase_duplicated`                                      | purchase | source purchase id                   |
   | `purchasing.purchase_received`, `purchase_cancelled`                  | purchase | item count, unit count               |
   | `purchasing.supplier_saved`, `supplier_deleted`                       | supplier | none                                 |

   Receiving and cancelling record one event each, not one per movement.

9. Permission loss, an ended session and unexpected errors take the paths `withAction` and `requirePage` already have.

## Decisions

- **Ledger plus a stored balance, not a balance summed on read.** The balance row is what concurrent exits lock, and the storefront will read it often. Both are written only in step 3.
- **Append-only movements with reversals, not editable records.** An edited quantity would erase the reason a count is off. Grants enforce it, as for audit events.
- **Purchasing as its own module, not part of inventory.** Costs and suppliers have different readers and permissions, and sales will attach to the ledger the same way.
- **One nullable foreign key per source, not a generic source type and id.** The database can check it; sales add their own column.
- **Cancelling is final, not back to draft.** A received document stays as it was; duplicating gives the correction.
- **Negative balances refused, not warned about.** A sale of units that do not exist is the error stock control must prevent.
- **“Venda avulsa” as a manual reason, not waiting for sales.** The shop sells at the counter today. The sales design decides whether to retire it.
- **Unit cost typed in centavos, not derived from a line total.** It is what was asked for and what margin needs.
- **No stock shown in the catalog pages.** It would make the catalog depend on inventory; the stock pages answer that question.

## Risks

- **Wrong opening balances.** The shop already has goods on the shelf. Staff record “Saldo inicial” per variant before relying on the numbers; a draft purchase is not a substitute, since it would invent a supplier and a cost.
- **Balance and ledger drift** through manual SQL. The application writes both only in step 3 of the data flow, and an E2E test checks that they agree.
- **Growth of the in-memory listing.** Beyond about 2,000 stockable variants, the search moves to SQL behind the same function.

## Components

Reused: PageHeader, Card, CardGrid, Toolbar, FormPage, FormGrid, FormActions, TextField, TextAreaField, SelectField, PriceField, ReadOnlyField, StatusText, LocalDateTime, Dialog, ConfirmDialog, ActionMenu, IconButton, EmptyState, EmptySearch, Alert, toast.

New shared: `ComboboxField` (Base UI Combobox; group `Forms`), a single choice with search, the same label, description, error and disabled states as `SelectField`, and a “Nenhum resultado encontrado” state. Enter chooses the highlighted option while the list is open; when it is closed, Enter moves to the next field like any other input. Consumers: the movement dialog, the movement filter and purchase items. `AdminNavigation` changes as described above.

Page-local: the movement dialog and movement card in `app/admin/estoque/`; the purchase form, item fieldset, “Recebimento” panel, receipt check and supplier dialog in `app/admin/compras/`. Every form and dialog form sets `enterToNextField`.

CNPJ functions move from `lib/catalog/logic/codes.ts` to `lib/documents/logic/cnpj.ts` and accept the alphanumeric format that Receita Federal issues since July 2026. The catalog label field uses the same function.

## Privacy

No customer data is collected. The [personal-data inventory](../../privacy/backoffice-data-inventory.md) gains an “Estoque e compras” section:

- **Author of movements and purchases** (user UUID; the display name is read from the account and shown to staff with the view keys). Purpose: accountability for stock. Legal basis IX. Kept as long as the record, beyond the 6 months of the audit trail. Anonymizing the user leaves only “Usuário removido”.
- **Supplier name and CNPJ**, which identify a person when the supplier is an individual business. Purpose: record who supplied the goods. Legal bases II and IX. Kept while a purchase refers to the supplier. No CPF, contact person, phone or email is stored.
- **Notes** on movements and purchases, with the hint not to write people's names. Notes, supplier names and CNPJs never go to audit metadata, logs or addresses.
- The new audit actions, under the existing audit entry.

## Integration and verification

The [roadmap](roadmap.md) breaks the work into PRs and tasks. Each PR ships the migrations, logic, seeds, privacy entries and tests its pages use. The order is:

1. Shared pieces: `ComboboxField` and the CNPJ functions.
2. Inventory: the ledger with manual movements and reversals, then the Movimentos page.
3. Purchasing: suppliers and draft purchases, then receiving, cancelling and duplicating.

Unit tests (100% of `logic/`): `planMovements` (entries, exits, several lines for one variant, refusal below zero and above the maximum, repeated ids, reversal rules), reason and quantity validation, listing query, purchase validation, totals at the limits, transitions, the São Paulo date limit, duplication, CNPJ in both formats, route table and permission closure. Component tests: the purchase form (add and remove items, live total, disabled “Receber compra”, read-only states) and the movement dialog.

E2E, each on products it creates: record an entry and an exit and see the balance; refuse an exit above the balance; submit the same movement twice at once and count it once; two contexts exit the last unit and only one succeeds; reverse once and not twice; save, edit, receive and cancel a purchase; refuse cancelling when the balance no longer covers it; deactivate a variant and still receive it; receive a stale version and be refused; duplicate a cancelled purchase; refuse deleting a product or variant with movements or purchase items, and archive such a draft; the balance equals the sum of movements; a role with only `inventory.view` sees no costs and no edit controls, and is forbidden on `/admin/compras`. `db:grants` proves `app_runtime` cannot update or delete movements.

Axe scans every new page, dialog, open combobox, empty and error state on desktop and mobile. Each PR passes the full validation suite in AGENTS.md and refreshes the code graph.
