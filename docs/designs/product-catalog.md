# Product catalog

Status: Approved

## Purpose

The site is an institutional home plus a private backoffice for users, roles and audit. There is no product data: no products, prices, photos or the facts a dog owner needs to choose well (size fit, life stage, food label data). Every later e-commerce feature (storefront, cart, checkout, stock, shipping) depends on that data.

This design adds the catalog module and its backoffice: staff create, edit, illustrate and publish products in `/admin/catalogo`. It also fixes the module map the rest of the e-commerce will follow, so later docs add modules instead of reshaping this one.

## Goals and non-goals

Fixed requirements:

- Plan the product catalog from e-commerce architecture practice (database and modules) and from what pet shop e-commerce needs specifically.
- This release ships the backoffice only. Nothing about products is public until the storefront doc ships.
- Our backoffice is the source of truth for products, prices and (later) stock. No ERP or POS sync.
- Product photos are stored in Netlify Blobs.

Goals:

- Products with variants (size, flavor, color, bag weight), each variant a sellable unit with its own SKU, optional GTIN/EAN and price in BRL.
- Dog-specific data as first-class, filterable facts: size (porte), life stage, use, chew strength, food type and special needs, plus food label data and a size guide for collars and harnesses.
- A curator's note, “Por que escolhemos”, required before a product goes live, because curation is the brand (see [PRODUCT.md](../../PRODUCT.md)).
- A publication checklist computed by a pure function, so a product cannot be activated with missing data.
- The first permission keys and a permission editor on the role form, so non-admin staff can manage the catalog.

Non-goals (each gets its own doc):

- Storefront pages, public image delivery, search engine, SEO and slug redirects.
- Stock, reservations and stock movements (Inventory, designed with Orders, because reservations need the order lifecycle).
- Promotions, coupons, professional (B2B) prices, subscriptions (“compra programada”).
- Customer accounts and dog profiles (“Meu cão”); this design only stores the facts they will match against.
- Reviews, related products, bulk import and CSV export.

## Module map

One Next.js app and one Postgres database, split into modules under `lib/<module>/` (`logic/` pure, `io/` adapters). Each module owns its tables; another module reads them only through the owner's exported `io` functions, never with its own queries. Orders will copy product name, SKU and price into order lines, so the catalog can change without rewriting history.

| Module                                   | Owns                                                                                       | Status             |
| ---------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------ |
| `catalog`                                | categories, brands, products, variants, options, dog facets, food data, size guide, images | This doc           |
| `inventory`                              | stock per variant, movements, reservations                                                 | Later, with orders |
| `pricing`                                | promotions, coupons, professional prices                                                   | Later              |
| `customers`                              | customer accounts, addresses, dog profiles                                                 | Later              |
| `cart`, `orders`, `payments`, `shipping` | checkout flow; card data never reaches our server                                          | Later              |

The base price lives on the variant in `catalog`. `pricing` will compute the final price from it; it never overwrites it.

## Data model

All tables follow AGENTS.md: UUID keys, plural snake_case, `_at` timestamps, structure in the database and rules in `lib/catalog/logic/`. Money is an integer number of centavos (`price_cents`); the currency is always BRL. Diagrams: [ERD](product-catalog.erd.html), [production architecture](product-catalog.architecture.html) and [project changes](product-catalog.tree.html).

- `categories`: name, slug (unique), parent (nullable, one level deep), position, `is_active`. A migration inserts the six confirmed categories with fixed UUIDs: Materiais de adestramento, Petiscos naturais, Alimentação natural, Brinquedos, Higiene e cuidados, Comedouros e acessórios. Staff can rename and reorder them.
- `brands`: name (unique, case-insensitive), slug.
- `products`: slug (unique), name, brand, primary category, `product_type`, status (`draft`, `active`, `archived`), description, curator note, `search_text`, `created_at`, `updated_at`, `activated_at`, `archived_at`.
- `product_options` and `product_option_values`: up to three named options per product (for example “Tamanho”, “Sabor”), with ordered values. `variant_option_values` links each variant to one value per option.
- `product_variants`: SKU (unique), GTIN (unique when present), `price_cents`, `compare_at_price_cents` (nullable, the “de” price), net content (grams or millilitres), shipping weight and box dimensions, position, `is_active`.
- `product_facets`: (`product_id`, `facet_key`, `value_key`), primary key on all three, plus an index on (`facet_key`, `value_key`). Facet and value keys are defined in code (`lib/catalog/logic/facets.ts`), the same way permission keys are.
- `food_details` (one row per food product): composition, additives, MAPA registration number, usage notes. `guaranteed_levels`: nutrient, `min` or `max`, value, unit, position. `feeding_guide_rows`: dog weight range in kg and grams per day range, optionally per life stage.
- `variant_fit`: optional size guide per variant: dog weight range, neck and chest girth ranges in cm.
- `personalization_fields`: optional per product (label such as “Nome para gravar”, max length, required). Orders will store the customer's text.
- `product_images`: product, optional variant, blob key, width, height, alt text, position.

`search_text` is the product name, brand name and variant SKUs, lowercased with accents removed by a pure function, so the backoffice search needs no Postgres extension. Every action that changes the product name, its brand, or any of its variants recomputes it in the same transaction; renaming a brand recomputes it for all of that brand's products.

## Dog-specific facts

Product types decide which sections the form shows and what the checklist requires:

| Type                                              | Extra data                                                                                                               |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `alimento` (ração, alimentação natural, petiscos) | food details, at least one guaranteed level, net content; feeding guide required for complete foods, optional for treats |
| `vestivel` (coleira, peitoral, guia, roupa)       | `variant_fit` on every active variant                                                                                    |
| `brinquedo`                                       | chew strength facet                                                                                                      |
| `acessorio`, `higiene`, `adestramento`, `outro`   | none beyond the common fields                                                                                            |

Facets (pt-BR labels in the code catalog):

- **Porte** (multi): Mini (até 5 kg), Pequeno (5–10 kg), Médio (10–25 kg), Grande (25–45 kg), Gigante (acima de 45 kg), or Todos os portes. Ranges are shown next to the label because brands disagree on them.
- **Fase de vida** (multi): Filhote, Adulto, Sênior, or Todas as fases.
- **Uso** (multi): Adestramento, Passeio, Enriquecimento, Mastigação, Alimentação, Higiene, Descanso.
- **Intensidade de mastigação** (single, toys): Leve, Moderada, Forte.
- **Tipo de alimento** (single, food): Seco, Úmido, Natural congelado, Desidratado, Petisco.
- **Necessidade especial** (multi, food): Pele sensível, Digestão sensível, Controle de peso, Articulações, Sem grãos. These are filters from the label, not health claims written by us.

Breed is not a facet. Size and life stage cover the choice without a breed list to maintain; the dog profile can map breed to size later.

The food fields mirror what Brazilian pet food labels must carry (IN MAPA 22/2009 and 30/2009, with later amendments): composition, guaranteed levels, net content and registration. Staff copy them from the package; the storefront will show them as written. Legal review of the online presentation belongs to the storefront doc. The structured feeding guide also lets a later portion calculator and subscription interval (bag weight ÷ daily grams) work without new data.

## Backoffice

Navigation gains “Catálogo” for viewers with `catalog.view`. Pages follow [Admin forms](admin-forms.md) and the [Admin user listing](admin-users.md) patterns.

- `/admin/catalogo`: product cards (main photo, name, brand, category, status, price range, variant count). Search by name, brand or SKU; filters by status, category, type and brand; sort by name, last change or status; pagination as in the user listing. The address bar holds search, filters, sort and page (no personal data here). Empty state: “Nenhum produto cadastrado” with “Novo produto”.
- `/admin/catalogo/novo`: name, type, category and brand only. Saving creates a draft and opens its edit page, because images and variants need a product id.
- `/admin/catalogo/[id]`: one form, one “Salvar alterações”, sections Identificação, Indicação para o cão (facets), Por que escolhemos, Variantes, Alimento or Medidas (by type), Personalização, Imagens. Variants and images are edited in Base UI dialogs and saved with their own action, since they are separate rows.
- “Publicação” panel: status, the checklist result (“Pendências para publicar”, each a link to its field) and Ativar, Arquivar or Excluir rascunho. Ativar is disabled while anything is missing.
- `/admin/catalogo/categorias` and `/admin/catalogo/marcas`: small lists with create, rename, reorder (categories) and delete only when unused.
- Images: upload, alt text (required), main image, reorder with “Mover para cima” and “Mover para baixo” buttons, remove with confirmation.

Status rules (pure, in `lib/catalog/logic/status.ts`): draft → active and archived → active (Restaurar) only when the checklist is empty; active → archived; only a draft that was never active (`activated_at` empty) can be deleted. The checklist: category, brand, curator note, at least one active variant with price and shipping data, at least one image with alt text, required facets (porte, fase de vida, uso) and the type's extra data.

Product rules (pure, in `lib/catalog/logic/`):

- The slug is generated from the name (lowercase, no accents, `[a-z0-9-]`, at most 80 characters), with `-2`, `-3` appended on collision. Staff can edit it while the product is a draft; it is frozen once `activated_at` is set, because the storefront doc will own redirects. `novo`, `categorias`, `marcas` and `imagens` are reserved.
- The type can change only on a draft. The change deletes data the new type does not use (food details, guaranteed levels, feeding rows, `variant_fit`, chew strength) after a confirmation that names what will be lost.
- “Todos os portes” and “Todas as fases” are exclusive: choosing one clears the specific values, and the schema rejects a mix. Single-value facets (Intensidade de mastigação, Tipo de alimento) accept exactly one value, and only on the types that use them.
- Limits: 3 options, 100 variants and 12 images per product.

## Images

1. The browser resizes the photo to at most 2400px on the long edge and encodes JPEG, so phone photos fit under Netlify's 6 MB function request limit. Upload accepts at most 4.5 MB.
2. `POST /admin/api/catalogo/[id]/imagens` (guarded, `catalog.edit`, wrapped in `withRoute`, which rejects cross-origin POSTs) accepts one file and the product `version`. It reads the magic bytes and accepts only JPEG, PNG, WebP or AVIF; the decoded format must match them. `sharp` decodes with `limitInputPixels` at 40 megapixels and a 10-second budget, drops all metadata (EXIF can hold GPS location), auto-rotates, and writes WebP derivatives at 320, 640, 1024 and 1600px wide (never upscaled). The product's 12-image limit is checked before decoding.
3. Blob keys are content hashes (`<sha256 of the 1600px file>/<width>.webp`), so a key never changes content and the same photo uploaded twice shares its blobs. The row is inserted after the blobs are written.
4. `GET /admin/api/catalogo/imagens/[key]/[width]` (guarded, `catalog.view`) accepts only a 64-character lowercase hex key and one of the four widths, and answers 404 otherwise. It serves the blob with `Content-Type: image/webp`, `X-Content-Type-Options: nosniff` and `Cache-Control: private, max-age=31536000, immutable`. Admin pages render images with `next/image` and a loader that picks the nearest derivative.
5. Removing an image deletes only the row. Blobs are never deleted inline, because another row may share them. `npm run catalog:sweep` lists keys no `product_images` row references and deletes those older than 24 hours (so an upload still being saved is not caught).

`sharp` becomes a direct dependency and is checked to load on Netlify's function runtime in the probe (step 0 of Integration and verification) before the uploader is built.

`lib/catalog/io/image-store.ts` has two backends: Netlify Blobs when `NETLIFY` is set, a gitignored `.data/catalog-images/` directory otherwise (development and E2E). The Netlify store name comes from `CATALOG_IMAGE_STORE`: `catalog-images-prod` in production, `catalog-images-stg` in previews and staging, so fake data never mixes with real photos.

## Data flow

1. Every page, Server Action and route is listed in the guard route table. `AccessOptions` and `GuardedRoute` gain an optional `permission` key; catalog entries set `adminOnly: false` and a permission, and an entry may not set both. `getViewer` loads the viewer's grants from `role_permissions` on each request (and again inside the action transaction, like the role today). `can(viewer, key)` then checks `viewer.isAdmin || viewer.grants.includes(key)`, so the admin bypass lives in `can` and `decideAccess` returns `forbidden` when it fails. `lib/permissions/catalog.ts` changes from a role-to-keys map into the list of valid keys with pt-BR labels; the role form saves only keys from it. Nothing is cached in the session or cookie.
2. Server Actions are wrapped with `Sentry.withServerActionInstrumentation()` and validate input with zod schemas in `lib/catalog/logic/`: names 1–120 characters, slugs `[a-z0-9-]`, prices integer centavos from 1 to 10,000,000, compare-at price above price, GTIN check digit, ranges with min ≤ max, at most 3 options and 100 variants, facet values from the code catalog.
3. Every action that changes a product or one of its rows (variants, options, facets, food, fit, personalization, images) opens a transaction, locks the product row, compares the submitted `version` (the product's `updated_at`) with the stored one, calls the pure function, writes its result and bumps `updated_at`. The action returns the new version, and the open form replaces its own, so a dialog save never makes the main “Salvar alterações” stale. A mismatch is rejected with “Este produto foi alterado por outra pessoa. Recarregue a página.”
4. When the product is active, the same action runs the checklist on the result and rejects a change that would fail it (for example removing the last image or the curator note), with the pending items listed. Archive first to make such a change.
5. Each change records an audit event. Every new action is defined in `lib/audit/logic/actions.ts` with a strict metadata schema (ids, enums, key names, integer centavos; no free text) and a pt-BR template:
   - `catalog.product_created`, `catalog.product_updated`, `catalog.product_deleted`: `{}`.
   - `catalog.product_status_changed`: `{ from, to }`.
   - `catalog.variant_saved`, `catalog.variant_removed`: `{ variant_id }`; `catalog.variant_price_changed`: `{ variant_id, from_cents, to_cents, compare_from_cents, compare_to_cents }`.
   - `catalog.image_added`, `catalog.image_removed`: `{ image_id }`.
   - `catalog.category_saved`, `catalog.category_deleted`, `catalog.brand_saved`, `catalog.brand_deleted`: `{}` (entity is the category or brand).
   - `role.permissions_changed`: `{ added: [keys], removed: [keys] }`.
6. Success shows a toast ([Admin toast feedback](admin-toast.md)); validation errors show under each field; a uniqueness conflict (slug, SKU, GTIN) names the field. A missing permission takes the existing `forbidden` path of `withAction` and `requirePage`, the same as `adminOnly` today; the interface hides or disables controls the viewer cannot use, so this only happens when grants change while a page is open. The image routes return 401 or 403, and the uploader reloads the page on either.

Permission keys: `catalog.view`; `catalog.edit` (create and change drafts and active products, variants, images, categories, brands); `catalog.publish` (activate, archive, restore, delete drafts). The role form saves the closure: granting `edit` or `publish` also grants `view`, and removing `view` removes the other two (pure function `normalizeGrants`). The role form gains a “Permissões” section with one checkbox per key; the system `admin` role stays read-only.

## Decisions

- **Products with variants, not one row per SKU.** Shared text, images and facets stay in one place; the variant is the sellable unit orders and stock will reference.
- **Code-defined facets in a key table, not EAV or JSONB attributes.** Facets drive filters, so they need indexes and a closed vocabulary; EAV makes queries join-heavy and JSONB has no foreign structure. New facets are a code change, which matches a curated, small catalog.
- **Typed tables for food and fit data, not free text.** Structured guaranteed levels and feeding rows enable label display, portion calculation and subscription intervals later.
- **Separate modules in one database, not services.** One small team and one deploy; table ownership and `io` exports keep the seams for later.
- **Integer centavos, not decimals.** No rounding drift between catalog, cart and payment.
- **Derivatives at upload, not on-request resizing.** The guarded admin route cannot be fetched by Netlify's image CDN, which has no session cookie; public delivery is the storefront's decision.
- **Optimistic concurrency on `updated_at`, not last write wins.** Two staff editing one product must not silently overwrite each other.

## Risks

- **Wrong store shared across environments.** Netlify Blobs stores are site-wide, not per deploy. `CATALOG_IMAGE_STORE` is required in Netlify contexts; the adapter refuses to start without it, and production checks it equals `catalog-images-prod`, like the database name check.
- **Facet vocabulary drift.** Removing a facet value from code would leave orphan rows. Values are only added; a removal ships with a migration that deletes its rows.
- **Scope of the form.** The edit page is large. Building variants and images as separate dialogs keeps each save small and testable.

## Components

Reused: PageHeader, Card, CardGrid, Toolbar, Search, FiltersAction, OrderByAction, FormPage, FormGrid, FormActions, TextField, SelectField, Checkbox, ReadOnlyField, StatusText, Dialog, ConfirmDialog, EmptyState, Alert, toast.

New shared components, each in `components/<name>/` with tests and stories (desktop and mobile, empty, error, disabled):

- `PriceField`: BRL input that edits centavos. Second consumer: pricing and orders.
- `ImageUploader`: pick, resize, progress, error, retry. One consumer today; it is shared because it is a complex control that needs its own stories, and storefront banners are the expected second consumer.
- `ChecklistPanel`: list of pending items linking to fields. Consumers: the Publicação panel and the rejection message when an edit would break an active product.
- `MultiCheckboxField`: a fieldset of checkboxes for multi facets. Second consumer: role permissions.

Page-local in `app/admin/catalogo/`: product form, variant dialog, food and fit sections, image list.

## Privacy

The catalog stores no personal data. Audit events reuse the existing entry (actor UUID only). Uploaded photos lose all metadata on upload; staff are told in the uploader hint not to photograph customers or staff. The inventory gets a short “Catálogo” section saying so.

## Integration and verification

0. Probe: deploy a branch to `staging` with a route that loads `sharp`, converts a 12-megapixel JPEG to the four derivatives and writes them to Netlify Blobs; record time and memory. If it exceeds half the function timeout, derivatives drop to 640 and 1600 before the uploader is built.
1. Migrations: catalog tables and the six categories; then `db:codegen`, grants check and `db:lint`. Seeds add fake brands and products of each type and write fixture images through the image store, which picks its backend by `NETLIFY` (filesystem locally and in E2E, `catalog-images-stg` when seeding staging). E2E creates its own products per worker, named with the worker marker, like the per-worker users in backoffice access.
2. Permissions: valid keys, `normalizeGrants`, `can` with grants, `permission` in the route table and access options, role form checkboxes, `role.permissions_changed`. E2E: a role with only `catalog.view` sees the catalog without edit controls; after its grant is removed in a second context, a save takes the forbidden path and the product is unchanged; the image routes answer 403.
3. Pure logic with 100% coverage: zod schemas, slug generation, reserved slugs and freezing, `search_text`, GTIN check digit, option combinations, exclusive and single facets, type change cleanup list, checklist per type, status transitions including restore, the active-product guard, image limits, facet catalog, version comparison, derivative width choice, `normalizeGrants`.
4. Image store adapter and routes. E2E: upload a fixture with EXIF GPS and check the served file has none; a PNG renamed `.jpg` is accepted by bytes and an HTML file renamed `.jpg` is refused; a 13th image is refused; a malformed key or width answers 404.
5. Components in Storybook with play functions and axe; then pages.
6. E2E: create a food product, fail activation with the checklist shown, complete it and activate; removing its last image is refused while active; a variant dialog save followed by the main save succeeds; a stale save from a second context is rejected; archive and restore; delete a never-active draft; a brand rename updates search results. Axe on the listing, form, each dialog and the checklist, desktop and mobile.
7. Typecheck, lint, Prettier, Knip, unit tests with coverage, story tests, E2E; refresh the code graph; update README env examples, `docs/deployment.md` (`CATALOG_IMAGE_STORE`) and the PR template.

## References

Architecture: [commercetools product modeling](https://docs.commercetools.com/learning-model-your-product-catalog/product-modeling/modeling-products), [Shopify product model](https://shopify.dev/docs/api/admin/migrate/new-product-model/product-model-components), [module boundaries with bounded contexts](https://milanjovanovic.tech/blog/module-boundaries-bounded-contexts). Pet retail: [Baymard pet food and care UX](https://baymard.com/industries/pet-food-and-care-ux), [Cobasi ração para cachorro](https://www.cobasi.com.br/c/cachorro/racao). Labels: [IN MAPA 30/2009](https://wikisda.agricultura.gov.br/dipoa_baselegal_aa/in_30-2009_rotulagem_alimentos_para_animais_de_companhia.pdf), [IN MAPA 22/2009](https://www.legisweb.com.br/legislacao/?id=78101).
