# Product catalog roadmap

How the [product catalog design](product-catalog.md) ships, one pull request at a time. Each PR passes the full validation suite on its own, leaves `main` releasable, and ships the migrations, logic and tests that its own pages use, so Knip and the coverage thresholds hold at every step. Step numbers refer to Integration and verification in the design.

## Pull requests

| #   | Scope                                                                                                                                                                                                                                                                                                                        | PR title                                            | Release |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ------- |
| 1   | The approved design doc, its diagrams and this roadmap                                                                                                                                                                                                                                                                       | `docs(catalog): approve the product catalog design` | none    |
| 2   | Role permissions (step 1): valid keys, `permission` in the route table and the guard, `MultiCheckboxField`, the “Permissões” section on the role form, `role.permissions_changed`, the privacy inventory entry                                                                                                               | `feat(admin): add role permissions`                 | minor   |
| 3   | Shared form components in Storybook: `PriceField` and `ChecklistPanel`                                                                                                                                                                                                                                                       | `chore(components): add catalog form components`    | none    |
| 4   | Product management (step 2): catalog migrations (except images and kits) with the eight categories, `lib/catalog` logic and io, seeds, categories, brands, product listing, creation, editing, variants, label and dosage data for food and well-being, duplication, the “Catálogo” navigation entry, the module import rule | `feat(catalog): manage products in the backoffice`  | minor   |
| 5   | Images (step 3): `product_images`, Netlify Blobs store, upload and read routes, `ImageUploader`, `catalog:sweep`, `CATALOG_IMAGE_STORE` in deployment docs, README and PR template                                                                                                                                           | `feat(catalog): add product images`                 | minor   |
| 6   | Publication (step 4): status actions under `catalog.publish`, the checklist, the guard that keeps active products complete                                                                                                                                                                                                   | `feat(catalog): publish and archive products`       | minor   |
| 7   | Kits (step 5): `kit_components`, the component dialog and the kit rules                                                                                                                                                                                                                                                      | `feat(catalog): add product kits`                   | minor   |

## Before PR 5

Run the probe (step 0) on a throwaway branch deployed to `staging`: load `sharp` in a Netlify function, turn a 12-megapixel JPEG into the four WebP sizes and write them to Netlify Blobs, recording time and memory. The branch is not merged. If the run takes more than half the function timeout, PR 5 writes only the 640 and 1600 widths. The probe can run any time after PR 1.

Set `CATALOG_IMAGE_STORE` in the production (`catalog-images-prod`), staging, deploy-preview and branch-deploy (`catalog-images-stg`) contexts in Netlify before merging PR 5.

## Why this order

- **Permissions first.** They stand alone, and every catalog page and action needs them. The guard change deserves its own review.
- **Schema with its screens.** CircleCI migrates production on every push to `main`. Each migration is additive and lands in the PR whose pages use it, so no code ships without a consumer.
- **Images on their own.** Upload, decoding, size limits and the Blobs store name carry the most risk, so they get a focused review.
- **Publication after images.** The checklist requires an image, so it only works after PR 5. Until then staff can enter drafts, and nothing is public.
- **Kits last.** A kit is made of active variants, which exist only after publication.

Between PRs 4 and 6, staff see “Catálogo” without images or publication. Only the backoffice can reach it, so this is accepted.

## Next docs

Bulk import is the first follow-up design. Inventory and orders, pricing, and the storefront follow, as listed in the design's module map.
