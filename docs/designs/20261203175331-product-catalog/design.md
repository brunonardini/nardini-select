# Product catalog

Status: Approved

## Purpose

The site is an institutional home plus a private backoffice for users, roles and audit. There is no product data: no products, prices, photos or the facts a dog owner needs to choose well (size fit, life stage, food label data). Every later e-commerce feature (storefront, cart, checkout, stock, shipping) depends on that data.

This design adds the catalog module and its backoffice: staff create, edit, illustrate and publish products in `/admin/catalogo`. It also fixes the module map the rest of the e-commerce will follow, so later docs add modules instead of reshaping this one. The delivery order is in the [roadmap](roadmap.md).

## Goals and non-goals

Fixed requirements:

- Plan the product catalog from e-commerce architecture practice (database and modules) and from what pet shop e-commerce needs specifically.
- This release ships the backoffice only. Nothing about products is public until the storefront doc ships.
- Our backoffice is the source of truth for products, prices and (later) stock. No ERP or POS sync.
- Product photos are stored in Netlify Blobs.

Goals:

- Products with variants, each variant a sellable unit with its own SKU, optional GTIN/EAN and price in BRL.
- Every kind of dog product the shop sells: natural food, treats and chews, supplements and florais, toys, harnesses, leashes, collars and clothing, beds, bowls and ceramics, hygiene, training materials and personalized pieces. The shop sells no kibble (ração) and only items for dogs.
- Dog-specific data as first-class, filterable facts: size (porte), life stage, use, chew strength, food type and manufacturer indications, plus label data, the dog weight each size fits, and body measurements for wearables.
- A curator's note, “Por que escolhemos”, required before a product goes live, because curation is the brand (see [PRODUCT.md](../../../PRODUCT.md)).
- A publication checklist computed by a pure function, so a product cannot be activated, or stay active, with missing data.
- Made-to-order data (lead time, returns) for personalized items, as the Consumer Defense Code and Decreto 7.962/2013 expect.
- Kits: a product with its own price made of other variants.
- “Duplicar produto” and “Duplicar variante”, so a small team can enter product lines quickly.
- The first permission keys and a permission editor on the role form, so non-admin staff can manage the catalog.

Non-goals:

- Storefront pages, public image delivery, search engine, SEO, slug redirects and price per kg display (the storefront computes it from net content and price).
- Stock, reservations and stock movements (Inventory, designed with Orders, because reservations need the order lifecycle).
- Promotions, “de/por” prices, coupons, professional (B2B) prices, subscriptions (“compra programada”); all belong to `pricing`.
- Perishables (frozen or refrigerated food): not sold online and not registered.
- Medications, antiparasitics, dewormers and therapeutic diets: regulated veterinary products, not accepted by any product type. Supplements and florais are in scope (type `bem-estar`).
- Sale by weight (granel).
- Customer accounts and dog profiles (“Meu cão”); this design only stores the facts they will match against.
- Reviews, related products and bulk import (the next follow-up doc), CSV export.

## Module map

One Next.js app and one Postgres database, split into modules under `lib/<module>/` (`logic/` pure, `io/` adapters). Each module owns its tables. Another module may hold a foreign key to them, but reads them only through the owner's exported `io` functions, never with its own queries or joins. An ESLint `no-restricted-imports` rule keeps modules from importing each other's `io` internals. Orders will copy product name, SKU and price into order lines and reference `variant_id` with `ON DELETE RESTRICT`, so the catalog can change without rewriting history.

| Module                                   | Owns                                                                                          | Status             |
| ---------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------ |
| `catalog`                                | categories, brands, products, variants, options, facets, label data, size guide, images, kits | This doc           |
| `inventory`                              | stock per variant, movements, reservations                                                    | Later, with orders |
| `pricing`                                | promotions, “de/por” prices and their history, coupons, professional prices                   | Later              |
| `customers`                              | customer accounts, addresses, dog profiles                                                    | Later              |
| `cart`, `orders`, `payments`, `shipping` | checkout flow; card data never reaches our server                                             | Later              |

The base price lives on the variant in `catalog`. `pricing` will compute the final price from it and keep the history needed to prove a “de” price; it never overwrites the base price.

## Data model

All tables follow AGENTS.md: UUID keys, plural snake_case, `_at` timestamps. The database enforces structure (keys, `NOT NULL`, uniqueness, foreign keys) plus one check, `price_cents > 0`, as a guard on money; every other rule lives in `lib/catalog/logic/` with 100% unit coverage. Money is an integer number of centavos (`price_cents`); the currency is always BRL. Diagrams: [ERD](erd.html), [production architecture](architecture.html) and [project changes](tree.html).

- `categories`: name, slug (unique), parent (nullable, one level deep), position, `is_active`. A migration inserts eight categories with fixed UUIDs, duplicated in `db/seeds/ids.ts` like the admin role: Materiais de adestramento, Petiscos naturais, Alimentação natural, Brinquedos, Higiene e cuidados, Comedouros e acessórios, Passeio, Suplementos e bem-estar. Staff can rename, reorder and add categories (for example for beds or clothing).
- `brands`: name (unique, case-insensitive), slug (unique).
- `products`: slug (unique), name, brand (`RESTRICT`), primary category (`RESTRICT`), `product_type`, status (`draft`, `active`, `archived`), description, curator note, material, country of origin, “Cuidados e segurança” (care, washing and safety text such as “uso supervisionado; substitua quando desgastado”), MAPA registration number, `lead_time_days`, `made_to_order`, `returnable`, `search_text`, `version` (integer), `created_at`, `updated_at`, `activated_at`, `archived_at`. Material, origin, care and registration are optional for every type.
- `product_options`: up to three named options per product, unique on (`id`, `product_id`). `product_option_values`: value and position, with a composite foreign key (`option_id`, `product_id`), unique on (`id`, `option_id`, `product_id`).
- `product_variants`: SKU (unique when present), GTIN (unique when present), `price_cents`, `units_per_pack` (default 1) and net content per unit with its unit (g or ml), the dog weight range it fits in kg, product dimensions in cm and capacity in ml (beds, bowls, ceramics), shipping weight in grams and box dimensions in mm, position, `is_active`, unique on (`id`, `product_id`). SKU and GTIN stay reserved by inactive variants. All size and dimension fields are optional, except the dog weight range when the product has a “Tamanho” option.
- `variant_option_values`: (`variant_id`, `option_id`, `option_value_id`, `product_id`), primary key (`variant_id`, `option_id`), composite foreign keys to the variant and to the option value of the same product. One value per option per variant is structural; a duplicate combination across variants is checked under the product lock.
- `product_facets`: (`product_id`, `facet_key`, `value_key`), primary key on all three, index on (`facet_key`, `value_key`). Keys come from the code catalog (`lib/catalog/logic/facets.ts`), like permission keys.
- `label_details` (primary key `product_id`, for `alimento` and `bem-estar`): classification (`completo`, `complementar`, `petisco` for food; `suplemento`, `floral` for well-being), composition, manufacturer or importer name and CNPJ, usage notes, after-opening storage text and hours, energy in kcal/kg, yield in days (“rende cerca de 30 dias”), warnings (for example “não indicado para cães diabéticos”).
- `food_nutrients`: (`product_id`, `nutrient_key`, value, position). The nutrient catalog in code fixes each key's label, group (níveis de garantia or enriquecimento), bound (mínimo or máximo) and unit, so staff type only the number.
- `dosage_rows`: dog weight range in kg and an amount per day range in grams or units (“até 2 petiscos a cada 10 kg”), optionally per life stage. It serves as the feeding guide for food and the dose for supplements.
- `variant_fit` (primary key `variant_id`, wearables): neck, chest and back length ranges in cm.
- `personalization_fields`: label (for example “Nome para gravar”), max length, allowed characters (letters, digits, spaces and basic punctuation), required. Orders will store the customer's text.
- `product_images`: product, optional variant with a composite foreign key (`variant_id`, `product_id`), blob key, width, height, alt text, position.
- `kit_components`: (`kit_product_id`, `variant_id`, quantity), primary key on the first two; `variant_id` is `RESTRICT`.

Rows owned by a product cascade when a never-active draft is deleted. A variant of a product that was ever active is deactivated, never deleted.

`search_text` is the product name, brand name and variant SKUs, lowercased with accents removed by a pure function, so the backoffice search needs no Postgres extension. Every action that changes the product name, its brand or any of its variants recomputes it in the same transaction; renaming a brand recomputes it for all of that brand's products. `npm run catalog:reindex` (in `db/maintenance/`) rebuilds it after a migration or manual fix.

## Dog-specific facts

Product types decide which sections the form shows and what the checklist requires. The type list has no entry for medications or other regulated veterinary products, and the type hint says so.

| Type                                                                                                 | Required facets                       | Required extra data                               |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------- | ------------------------------------------------- |
| `alimento` (alimentação natural, petiscos, mastigáveis)                                              | porte, fase de vida, tipo de alimento | classification, composition, net content          |
| `bem-estar` (suplementos, florais)                                                                   | —                                     | classification, composition, net content          |
| `vestivel` (coleira, peitoral, guia, roupa)                                                          | porte, uso                            | `variant_fit` on every active variant             |
| `brinquedo`                                                                                          | porte, uso, intensidade de mastigação | —                                                 |
| `adestramento`, `acessorio` (camas, comedouros, cerâmicas, peças personalizadas), `higiene`, `outro` | uso                                   | —                                                 |
| `kit`                                                                                                | none (components carry them)          | at least two component units, exactly one variant |

Every other label field (registration, nutrients, manufacturer or importer, dosage, kcal, after-opening storage, yield, warnings) is optional. A product with a “Tamanho” option needs the dog weight range on every active variant, whatever its type: KONG, Benebone and Plutos sizes are defined by the dog's weight.

One product is one formula. Composition and label data differ between flavors and life stages, so “Frango” and “Cordeiro”, or “Filhote” and “Adulto”, are separate products, for food, treats, chews and supplements alike. Their variants vary only by “Tamanho” and “Embalagem” (at most these two options; “Sabor” is refused). Other types may use up to three options (for example “Tamanho” and “Cor”).

Facets (pt-BR labels in the code catalog). “Todos os portes” and “Todas as fases” are exclusive with the specific values.

- **Porte** (multi), half-open ranges: Mini (até 5 kg), Pequeno (acima de 5 até 10 kg), Médio (acima de 10 até 25 kg), Grande (acima de 25 até 45 kg), Gigante (acima de 45 kg), or Todos os portes.
- **Fase de vida** (multi): Filhote, Adulto, Sênior, or Todas as fases.
- **Uso** (multi): Adestramento, Passeio, Enriquecimento, Mastigação, Alimentação, Higiene, Descanso.
- **Intensidade de mastigação** (single, toys): Leve, Moderada, Forte.
- **Tipo de alimento** (single, food): Refeição natural, Petisco, Mastigável, Recheio para brinquedo. The process (dehydrated, baked, autoclaved) goes in the description.
- **Indicação do fabricante** (multi, food and well-being, optional): Monoproteica, Hiperproteica, Baixa gordura, Sem grãos, Pele sensível, Digestão sensível, Dental, Pele e pelos, Articulações, Controle de peso, Calma, Redução de fósforo. The field hint says to choose only what the package states; the curator note hint says not to write health claims.

Breed is not a facet. Size and life stage cover the choice without a breed list to maintain; the dog profile can map breed to size later.

The label fields mirror what Brazilian pet food labels carry (IN MAPA 22/2009 and 30/2009, with later amendments): classification, composition, guaranteed levels, enrichment, net content, registration and manufacturer or importer. Imported brands (KONG, Benebone, Plutos) use the Brazilian importer's data from the Portuguese label. The nutrient catalog starts with umidade (máx.), proteína bruta (mín.), extrato etéreo (mín.), matéria fibrosa (máx.), matéria mineral (máx.), cálcio (mín. and máx.) and fósforo (mín.) in g/kg, plus enrichment nutrients in mg/kg or UI/kg. Staff copy the values from the package; the storefront will show them as written. Only composition and net content block publication, so a product may go live with partial label data; the storefront doc decides how to present missing fields and owns the legal review of the online presentation. The structured dosage table also lets a later portion calculator and subscription interval (package weight ÷ daily amount) work without new data.

Made-to-order: a product with personalization fields must set `made_to_order`, a `lead_time_days` from 1 to 60, and an explicit `returnable` choice, which defaults to “não” for made-to-order items with a hint about the right of withdrawal. Other products default to `returnable` and no lead time.

## Backoffice

Navigation gains “Catálogo” for viewers with `catalog.view`. Pages follow [Admin forms](../20261129113313-admin-forms/design.md) and the [Admin user listing](../20261120194937-admin-users/design.md) patterns.

- `/admin/catalogo`: product cards (main photo, name, brand, category, status, price range, variant count). Search by name, brand or SKU; filters by status, category, type and brand; sort by name, last change or status; pagination as in the user listing. The address bar holds search, filters, sort and page (no personal data here). Empty state: “Nenhum produto cadastrado” with “Novo produto”.
- `/admin/catalogo/novo`: name, brand, category and type only, in this order. Saving creates a draft and opens its edit page, because images and variants need a product id.
- `/admin/catalogo/[id]`: one form, one “Salvar alterações”, sections Identificação, Indicação para o cão (facets), Por que escolhemos, Material e cuidados, Variantes (with size, dog weight, dimensions and units per pack), Rótulo e dosagem, Medidas do corpo or Componentes (by type), Encomenda e devolução, Personalização, Imagens. Variants, images and kit components are edited in Base UI dialogs and saved with their own action, since they are separate rows.
- “Publicação” panel: status, the checklist result (“Pendências para publicar”, each a link to its field) and Ativar, Arquivar, Restaurar, Excluir rascunho, or, for a draft in use, Arquivar rascunho and Restaurar rascunho. Ativar is disabled while anything is missing.
- “Duplicar produto” creates a draft named “Cópia de …” with a new slug and copies of facets, label data, nutrients, dosage, options, personalization, kit components, image rows (sharing the blobs) and variants without SKU or GTIN. “Duplicar variante” opens the variant dialog prefilled, without SKU or GTIN, and saves only after the option values differ from the original.
- `/admin/catalogo/categorias` and `/admin/catalogo/marcas`: small lists with create, rename, reorder (categories) and delete only when unused (the foreign key refuses it otherwise).
- Images: upload, alt text (required), main image, reorder with “Mover para cima” and “Mover para baixo” buttons, replace, and remove with confirmation.

Status rules (pure, in `lib/catalog/logic/status.ts`): draft → active and archived → active (Restaurar) only when the checklist is empty; active → archived; only a draft that was never active (`activated_at` empty) and that no stock movement or purchase points at can be deleted. One in use goes draft → archived instead, and Restaurar rascunho returns it to draft whatever its checklist. The checklist: category, brand, curator note, at least one active variant with SKU, price and shipping data, at least one image with alt text, the type's required facets and extra data, and made-to-order data when the product has personalization. A kit also needs every component variant active; a variant used by an active kit cannot be deactivated, and its product cannot be archived, until the kit changes.

Product rules (pure, in `lib/catalog/logic/`):

- The slug is generated from the name (lowercase, no accents, `[a-z0-9-]`, at most 80 characters), with `-2`, `-3` appended on collision. The form calls it “Nome na URL”. Staff can edit it while the product is a draft; it is frozen once `activated_at` is set, because the storefront doc will own redirects. `novo`, `categorias`, `marcas` and `imagens` are reserved. Category and product slugs are separate namespaces; the storefront will serve them under different paths.
- The type is set when the product is created and never changes. A save with another type is refused; a wrong type is corrected by deleting the draft, or archiving it when stock points at it, and creating the product again (see [product type fixed at creation](../20261213102205-product-type-lock/design.md)).
- Limits: 3 options (2 for `alimento` and `bem-estar`: “Tamanho” and “Embalagem”), 100 variants, 12 images and 20 kit components per product, re-checked inside the locked transaction.
- Facet values removed from the code catalog follow expand/contract: release N stops offering and reading them, release N+1 deletes their rows in a migration. A unit test checks that every seeded facet value exists in the catalog.

## Images

1. The browser resizes the photo to at most 2400px on the long edge and encodes JPEG, so phone photos fit under Netlify's 6 MB function request limit. The resize lives in `lib/catalog/io/resize-image.ts` (covered by story and E2E tests); the pure `planUpload` decides accepted types and the 4.5 MB limit. The server trusts neither.
2. `POST /admin/api/catalogo/[id]/imagens` runs on the Node.js runtime with a `maxDuration`, inside `withRoute` (`catalog.edit`, which rejects cross-origin POSTs and checks the permission before reading the body). In order: reject a `Content-Length` over 4.5 MB and stop reading past it; check the product exists and has fewer than 12 images; read the magic bytes (JPEG, PNG, WebP or AVIF only); decode with `sharp` using `limitInputPixels` at 40 megapixels, `failOn: 'error'`, `pages: 1`, `animated: false`, `sharp.cache(false)` and a concurrency of 1, and refuse a decoded format outside the list; drop all metadata (EXIF can hold GPS location), auto-rotate, and write WebP derivatives at 320, 640, 1024 and 1600px wide (never upscaled). Then a locked transaction re-checks the version and the limit, inserts the row, bumps `version` and returns it.
3. Blob keys are content hashes (`<sha256 of the 1600px file>/<width>.webp`), so a key never changes content and the same photo uploaded twice, or a duplicated product, shares its blobs. This is accepted: the photos are product shots, not private files.
4. `GET /admin/api/catalogo/imagens/[key]/[width]` (`catalog.view`) checks a 64-character lowercase hex key and one of the four widths before any lookup, serves only keys referenced by a `product_images` row, and answers 404 otherwise. It sends `Content-Type: image/webp`, `X-Content-Type-Options: nosniff`, `Content-Disposition: inline`, `Vary: Cookie` and `Cache-Control: private, max-age=86400`. Admin pages render images with `next/image` and a loader that picks the nearest derivative.
5. Removing an image deletes only the row. `npm run catalog:sweep` (in `db/maintenance/`) lists keys no `product_images` row references and are older than 24 hours. It is a dry run unless given `--delete`, requires `--store`, and refuses `catalog-images-prod` unless it runs in the CircleCI production context; it is run by hand.

`lib/catalog/io/image-store.ts` has two backends: Netlify Blobs when `NETLIFY` is set, a gitignored `.data/catalog-images/` directory otherwise (development and E2E). The filesystem backend builds paths only from a validated key and width and checks the result stays under its root. The Netlify store name comes from `CATALOG_IMAGE_STORE`, checked on first use (not at import, so `next build` never needs it) against `CONTEXT`: `production` must use `catalog-images-prod`, every other context must use `catalog-images-stg`. A mismatch refuses the request and reports to Sentry. `sharp` becomes a direct dependency; the images PR states its output-tracing setup and the probe in Integration step 0 proves it loads on Netlify.

## Data flow

1. Every page, Server Action and route is listed in the guard route table. `AccessOptions` and `GuardedRoute` gain an optional `permission` key; catalog entries set `adminOnly: false` and a permission, and an entry may not set both. `getViewer` loads the viewer's grants from `role_permissions` on each request, and `withAction` and `withRoute` load them again inside the transaction, like the role today. `can(viewer, key)` checks `viewer.isAdmin || viewer.grants.includes(key)`; `decideAccess` returns `forbidden` when it fails. A disabled user, a changed role or a deleted role loses access on the next request. `lib/permissions/catalog.ts` changes from a role-to-keys map into the list of valid keys with pt-BR labels; the role form saves only keys from it. Nothing is cached in the session or cookie.
2. Server Actions validate input with zod schemas in `lib/catalog/logic/`: names 1–120 characters, slugs `[a-z0-9-]`, prices integer centavos from 1 to 10,000,000, GTIN check digit, ranges with min ≤ max, facet and nutrient keys from the code catalogs, option and component limits.
3. Status changes have their own actions, guarded by `catalog.publish`: activate, archive, restore and delete draft. The edit actions (`catalog.edit`) never accept or write `status`, `activated_at` or `archived_at`. Editing an active product (price, curator note, images) needs only `catalog.edit`.
4. Every action that changes a product or one of its rows opens a transaction, locks the product row, compares the submitted `version`, calls the pure function, writes its result and increments `version`. Each action returns `{ ok: true, version }` or `{ ok: false, errors }`. The edit page keeps its fields in client state; after a dialog save it updates only its hidden version and refreshes the lists, so unsaved fields in the main form stay. A mismatch is rejected with “Este produto foi alterado por outra pessoa. Recarregue a página.” Uniqueness conflicts (slug, SKU, GTIN) are mapped to their field.
5. When the product is active, the same action runs the checklist on the result and rejects a change that would fail it (for example removing the last image or the curator note), with the pending items listed. Replacing an image or editing a field keeps the product online.
6. Each change records an audit event. Every new action is defined in `lib/audit/logic/actions.ts` with a strict metadata schema (ids, enums, key names, integer centavos; no free text) and a pt-BR template:
   - `catalog.product_created`, `catalog.product_deleted`: `{}`; `catalog.product_duplicated`: `{ source_id }`.
   - `catalog.product_updated`: `{ fields: [keys] }`, the changed field and section names.
   - `catalog.product_status_changed`: `{ from, to }`.
   - `catalog.variant_saved`, `catalog.variant_deactivated`, `catalog.variant_removed`: `{ variant_id }`; `catalog.variant_price_changed`: `{ variant_id, from_cents, to_cents }`.
   - `catalog.image_added`, `catalog.image_removed`: `{ image_id }`.
   - `catalog.category_saved`, `catalog.category_deleted`, `catalog.brand_saved`, `catalog.brand_deleted`: `{}` (entity is the category or brand).
   - `role.permissions_changed` (entity: the role): `{ added: [keys], removed: [keys] }`.
7. Success shows a toast ([Admin toast feedback](../20261121235615-admin-toast/design.md)); validation errors show under each field. A missing permission takes the existing `forbidden` path of `withAction` and `requirePage`, the same as `adminOnly` today; the interface hides or disables controls the viewer cannot use, so this only happens when grants change while a page is open. The image routes return 401 or 403, and the uploader reloads the page on either.

Permission keys: `catalog.view`; `catalog.edit` (create and change products, variants, images, kit components, categories, brands; duplicate); `catalog.publish` (activate, archive, restore, delete drafts). The role form saves the closure: granting `edit` or `publish` also grants `view`, and removing `view` removes the other two (pure function `normalizeGrants`). The role form gains a “Permissões” section with one checkbox per key; the system `admin` role stays read-only.

## Decisions

- **Products with variants, not one row per SKU.** Shared text, images and facets stay in one place; the variant is the sellable unit orders and stock will reference.
- **One product per formula, not a formula level under the product.** Label data is always correct for every variant, and the form stays simple; a product line is grouped later by brand and name in the storefront.
- **Code-defined facets and nutrients in key tables, not EAV or JSONB attributes.** Facets drive filters, so they need indexes and a closed vocabulary; EAV makes queries join-heavy and JSONB has no foreign structure.
- **Rules in code plus a single money check, not CHECK constraints for every rule.** It keeps the project rule of one place for business rules with 100% coverage; `price_cents > 0` guards money against a bad seed or manual SQL.
- **Separate modules in one database, not services.** One small team and one deploy; table ownership, `io` exports and the import rule keep the seams.
- **Integer centavos, not decimals.** No rounding drift between catalog, cart and payment.
- **No “de” price in the catalog, not a compare-at field.** Showing a former price needs proof it was charged, which the pricing module will keep.
- **A `bem-estar` type for supplements and florais, not food with a supplement classification.** Florais have no guaranteed levels, and both need dose, yield and warnings rather than a feeding guide.
- **Optional label fields beyond composition, not a full required label.** Staff can publish from what the package shows; the storefront decides how to present gaps.
- **Kits with their own price, not the sum of components.** Staff set the kit price; future inventory deducts each component.
- **Derivatives at upload, not on-request resizing.** The guarded admin route cannot be fetched by Netlify's image CDN, which has no session cookie; public delivery is the storefront's decision.
- **Integer `version`, not `updated_at`, for optimistic concurrency.** Timestamps repeat within one transaction and lose microseconds in JavaScript.

## Risks

- **Wrong store shared across environments.** Netlify Blobs stores are site-wide, not per deploy. The store name is checked against `CONTEXT` on first use, and the sweep refuses the production store outside the CircleCI production context.
- **Facet vocabulary drift.** Removing a value from code would leave rows behind; the expand/contract rule and the seed test cover it.
- **Scope of the form.** The edit page is large. Variants, images and kit components are separate dialogs, and the roadmap ships it over several PRs.

## Components

Reused: PageHeader, Card, CardGrid, Toolbar, Search, FiltersAction, OrderByAction, FormPage, FormGrid, FormActions, TextField, SelectField, Checkbox, ReadOnlyField, StatusText, Dialog, ConfirmDialog, EmptyState, Alert, toast.

New shared components, each in `components/<name>/` with tests and stories (desktop and mobile, empty, error, disabled):

- `MultiCheckboxField`: Base UI Fieldset, CheckboxGroup and Checkbox. Consumers: role permissions and multi facets.
- `PriceField`: Base UI NumberField with pt-BR BRL formatting that edits centavos. Consumers: variant dialog and, later, pricing.
- `ChecklistPanel`: a list of pending items linking to fields (no Base UI part needed). Consumers: the Publicação panel and the rejection message for active products.
- `ImageUploader`: Base UI Field and Progress around a native file input; pick, resize, progress, error, retry. One consumer today; it is shared because it is a complex control that needs its own stories, and storefront banners are the expected second consumer.

Page-local in `app/admin/catalogo/`: product form, variant, image and kit component dialogs (Base UI Dialog; confirmations with AlertDialog), label, dosage, body measurement and made-to-order sections. Each dialog has stories and axe checks for open, validation error, saving and, where it applies, uploading and confirm states; focus returns to the trigger on close.

## Privacy

The catalog does not collect personal data about customers. It does process staff data: audit events record the acting user's UUID, and free-text fields (curator note, alt text) are written by staff. The [personal-data inventory](../../privacy/backoffice-data-inventory.md) gains a “Catálogo” section listing the new audit actions under the existing audit entry (purpose, legal basis IX and VI, 6-month retention through `db:retain`), the free-text fields with a hint not to write people's names, and the upload rule that strips all photo metadata. The permissions PR adds `role.permissions_changed` to the same entry.

## Integration and verification

The [roadmap](roadmap.md) assigns each step to a PR; each PR ships the logic, migrations and tests its pages use.

0. Probe: deploy a branch to `staging` with a route that loads `sharp`, converts a 12-megapixel JPEG to the four derivatives and writes them to Netlify Blobs; record time and memory. If it exceeds half the function timeout, derivatives drop to 640 and 1600 before the uploader is built.
1. Permissions: valid keys, `normalizeGrants`, `can` with grants, `permission` in the route table and access options, `MultiCheckboxField`, role form checkboxes, `role.permissions_changed`. Unit tests: the route table, grants for role changed, role deleted and user disabled. E2E: the role form saves and reloads permissions. Catalog-specific permission E2E runs in the product PR.
2. Product management: migrations for the catalog tables (except images and kits) and the eight categories, then `db:codegen`, grants check and `db:lint` (squawk comments on new-table indexes). Pure logic at 100%: schemas, slugs, `search_text`, GTIN, option combinations, facet rules, required data per type (including the dog weight range for “Tamanho” options and the refused “Sabor” option on food and well-being), made-to-order rules, duplication plan, version comparison. Seeds add fake brands and products of each type without images. E2E creates its own products per worker, named with the worker marker. E2E: create, edit and duplicate; a dialog save followed by the main save succeeds; a stale save from a second context is rejected; a brand rename updates search; a role with only `catalog.view` sees no edit controls, and after its grant is removed a save takes the forbidden path and changes nothing.
3. Images: `product_images` migration, image store with unit tests for backend choice and store-name check against a fake Blobs client, routes, uploader, sweep, `CATALOG_IMAGE_STORE` in `docs/deployment.md` for the production, staging, deploy-preview and branch-deploy contexts, README and PR template. E2E: EXIF GPS removed; a PNG renamed `.jpg` accepted and an HTML file refused; an animated file and a decompression-bomb fixture refused; a 13th image refused; malformed key or width and unreferenced keys answer 404; a viewer without `catalog.view` gets 403. Unit tests: filesystem paths with `..`, encoded slashes and uppercase hex.
4. Publication: status actions, checklist per type, the active-product guard, `ChecklistPanel`. E2E: activation fails with the checklist shown, then succeeds; an edit-only role cannot activate; removing the last image of an active product is refused while replacing it works; archive and restore; delete a never-active draft.
5. Kits: `kit_components` migration, component dialog, kit rules (active components, deactivation and archive refused while used). E2E: build and activate a kit; archiving a component's product is refused.
6. Every PR: components in Storybook with play functions and axe; axe on each new page, dialog and the checklist, desktop and mobile; typecheck, lint, Prettier, Knip, unit tests with coverage, story tests, E2E; refresh the code graph.

## References

Architecture: [commercetools product modeling](https://docs.commercetools.com/learning-model-your-product-catalog/product-modeling/modeling-products), [Shopify product model](https://shopify.dev/docs/api/admin/migrate/new-product-model/product-model-components), [module boundaries with bounded contexts](https://milanjovanovic.tech/blog/module-boundaries-bounded-contexts). Pet retail: [Baymard pet food and care UX](https://baymard.com/industries/pet-food-and-care-ux), [Cobasi ração para cachorro](https://www.cobasi.com.br/c/cachorro/racao). Labels: [IN MAPA 30/2009](https://wikisda.agricultura.gov.br/dipoa_baselegal_aa/in_30-2009_rotulagem_alimentos_para_animais_de_companhia.pdf), [IN MAPA 22/2009](https://www.legisweb.com.br/legislacao/?id=78101).
