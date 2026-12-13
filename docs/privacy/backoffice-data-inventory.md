# Backoffice personal-data inventory

Inventory for the backoffice described in [the access design](../designs/20261115223650-backoffice-access/design.md). Update this file in the same change as any new or changed personal data.

The controller is Nardini Select, the shop in Resende, RJ, Brazil. The legal bases below refer to LGPD art. 7 (Lei 13.709/2018): II, compliance with a legal obligation; V, performance of a contract, or preliminary steps, to which the data subject is party (the terms of use); VI, exercise of rights in legal proceedings; IX, legitimate interest.

The published notice is `/admin/privacidade` and the terms are `/admin/termos`, both at version `2026-11-20`. Legal review of those texts and the processor agreements stay in the internal risk register. They still block the production-data gate: no real data of anyone other than the owner is stored in production until that register is clear and this milestone is live.

| Data                                                          | Purpose                                    | Legal basis                  | Retention                                                                | Stored in   | Processors    |
| ------------------------------------------------------------- | ------------------------------------------ | ---------------------------- | ------------------------------------------------------------------------ | ----------- | ------------- |
| Full name, display name, email                                | Identify the user and show who acted       | V                            | Until anonymized                                                         | Neon (US)   | Neon, Netlify |
| Google account ID                                             | Sign-in                                    | V                            | Until anonymized                                                         | Neon (US)   | Neon, Google  |
| Photo URL                                                     | Show the user's picture                    | V                            | Until changed or anonymized                                              | Neon (US)   | Neon, Google  |
| Session (token, dates)                                        | Keep the user signed in                    | V                            | 12 h idle, 7 days max, deleted on logout, disable, delete, and anonymize | Neon (US)   | Neon          |
| Invited, registered, last sign-in, disabled, anonymized dates | Manage access                              | V                            | Until anonymized                                                         | Neon (US)   | Neon          |
| Terms and notice versions and dates                           | Prove acceptance and acknowledgment        | V and II                     | Until anonymized                                                         | Neon (US)   | Neon          |
| Invitation (full name typed by an admin)                      | Let the invited person join                | V (preliminary steps) and IX | 7 days, whatever the status                                              | Neon (US)   | Neon          |
| Audit events (actor UUID, action, entity, metadata)           | Security, fraud prevention, accountability | IX and VI                    | 6 months, plus up to 4 days until the next deletion                      | Neon (US)   | Neon          |
| Error reports (user UUID only, scrubbed)                      | Fix errors                                 | IX                           | Sentry plan retention                                                    | Sentry (US) | Sentry        |

`email_verified` and `photo_source` are account flags stored with the user until anonymization. They are not free text and they are not a separate purpose.

## Account administration

`/admin/usuarios` shows name, email, role, state, and last access to administrators. Those fields are already held for account administration. The listing adds no purpose and no storage. A disabled person's card also receives the stored full name, only so the anonymize confirmation can ask the administrator to type it. Anonymized people are sent without it. A search term travels only in the request body. It is not stored in the URL, browser storage, audit metadata, or logs.

`/admin/usuarios/[id]` shows the same fields plus display name and invitation, sign-up and last-access dates, and lets an administrator edit the full name and role together in one save. It adds no purpose and no storage; the existing audit events record each change.

`/admin/papeis/[id]` lets an administrator choose a role's permissions. Permission keys describe what a role may do, not a person, so they are not personal data. Each change is recorded as the audit event `role.permissions_changed`, whose metadata holds only the keys added and removed. It falls under the audit events entry above: same purpose, legal basis and retention.

Anonymization is irreversible. An administrator types the disabled user's full name. The action clears full name, display name, photo, and the linked Google account, replaces the email with `anonymized+<id>@invalid`, deletes sessions, clears the full name on an invitation that user consumed, and sets `anonymized_at`. The UUID and the audit rows stay. The interface shows "Usuário removido". A user who already acted in the audit log is not deleted.

## Catálogo

`/admin/catalogo` holds products, variants, kits, brands and categories. It collects no customer data and stores nothing about a person besides the existing audit trail. Each change is recorded as a `catalog.*` audit event (`catalog.product_created`, `catalog.product_duplicated`, `catalog.product_updated`, `catalog.product_status_changed`, `catalog.product_deleted`, `catalog.variant_saved`, `catalog.variant_price_changed`, `catalog.variant_deactivated`, `catalog.variant_removed`, `catalog.image_added`, `catalog.image_updated`, `catalog.image_removed`, `catalog.kit_component_saved`, `catalog.kit_component_removed`, `catalog.category_saved`, `catalog.category_deleted`, `catalog.brand_saved`, `catalog.brand_deleted`). Their metadata holds only ids, changed field names, product states and prices in centavos, never free text. They fall under the audit events entry above: same purpose, legal basis and retention.

Staff write free text about products: description, curator note ("Por que escolhemos"), care, label texts, personalization labels and photo alt text. The curator note and alt text hints ask staff not to write people's names.

Product photos are product shots, not personal data, but a phone photo can carry the place it was taken. The upload route drops all photo metadata (EXIF, including GPS location) before it stores anything; only WebP copies without metadata reach Netlify Blobs. Photos are served only to signed-in staff with `catalog.view`. A removed photo's files stay until `npm run catalog:sweep` deletes them, at least 24 hours later. The listing keeps its search, filters and page in the address bar; a product search term names products, brands or SKUs, not people.

## Estoque e compras

`/admin/estoque` holds the stock ledger: each entry and exit of a product variant, and the balance it leaves. `/admin/compras` holds the purchases that bring stock in and their suppliers. Neither collects customer data.

| Data                                                                                        | Purpose                                             | Legal basis | Retention                                                           | Stored in | Processors |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------- | ----------- | ------------------------------------------------------------------- | --------- | ---------- |
| Author of a stock movement (user UUID)                                                      | Accountability for stock                            | IX          | As long as the movement                                             | Neon (US) | Neon       |
| Note on a movement (free text, up to 300 characters)                                        | Explain an unusual movement, such as a damaged item | IX          | As long as the movement                                             | Neon (US) | Neon       |
| Author of a purchase, and who received or cancelled it (user UUID)                          | Accountability for stock and spending               | IX          | As long as the purchase                                             | Neon (US) | Neon       |
| Supplier name and CNPJ, which identify a person when the supplier is an individual business | Record who supplied the goods                       | II and IX   | While a purchase refers to the supplier; then until staff delete it | Neon (US) | Neon       |
| Note on a purchase (free text, up to 300 characters)                                        | Explain an unusual purchase                         | IX          | As long as the purchase                                             | Neon (US) | Neon       |

Movements are never edited or deleted, so the author's UUID outlives the 6 months of the audit trail. The display name is not copied: it is read from the account and shown to staff with `inventory.view`. Anonymizing the user leaves "Usuário removido", and deleting the account clears the UUID. The note field asks staff not to write people's names.

Recording and reversing a movement create the audit events `inventory.movement_recorded` and `inventory.movement_reversed`. Their metadata holds only ids, the quantity and the reason key, never the note. They fall under the audit events entry above: same purpose, legal basis and retention.

Suppliers, purchases and their costs are shown only to staff with `purchasing.view`. No CPF, contact person, phone or email of a supplier is stored, and the form asks staff not to enter a person's CPF. A draft purchase can be deleted; a received or cancelled one is kept. The people on a purchase are handled like the author of a movement: only the UUID is stored, anonymizing leaves "Usuário removido", and deleting the account clears it.

Purchases and suppliers create the audit events `purchasing.purchase_created`, `purchasing.purchase_updated`, `purchasing.purchase_deleted`, `purchasing.purchase_duplicated`, `purchasing.purchase_received`, `purchasing.purchase_cancelled`, `purchasing.supplier_saved` and `purchasing.supplier_deleted`. Their metadata holds only the id of the purchase a copy came from and item and unit counts, never a name, a CNPJ, a note or a cost. They fall under the audit events entry above.

The listings keep their filters in the address bar as ids, keys and dates. Compras has no text search, so a supplier's name never reaches an address. A search term in Saldos names products, brands or SKUs, not people.

## Browser storage

The browser does not store personal data for the backoffice. It stores only:

| Key                                       | Value                        | Purpose                              |
| ----------------------------------------- | ---------------------------- | ------------------------------------ |
| `nardini-select:admin-users:page-size:v1` | Page size `6`, `12`, or `24` | How many people the users list shows |
| `nardini-select:admin-nav:v1`             | `collapsed` or `expanded`    | Whether the sidebar is collapsed     |

## Where the data lives

Neon Postgres is in AWS US East (Ohio). Netlify runs the application in `us-east-2`. Google provides sign-in and, when present, the photo. Sentry receives scrubbed error reports. The notice discloses this international transfer. There is no advertising use and no sale of the data.

## Retention job

Monday and Friday at 06:00 UTC, `npm run db:retain` connects as `audit_maintainer` and deletes `audit.events` with `occurred_at` older than six calendar months and `invitations` with `created_at` older than seven days. The job writes nothing else. See [the deployment guide](../deployment.md#retention).
