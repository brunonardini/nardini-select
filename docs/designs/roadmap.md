# Product catalog roadmap

How the [product catalog design](product-catalog.md) ships, one pull request at a time. Each PR passes the full validation suite on its own and leaves `main` releasable.

## Pull requests

| #   | Scope                                                                                                                                                              | PR title                                                  | Release |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- | ------- |
| 1   | The approved design doc, its diagrams and this roadmap                                                                                                             | `docs(catalog): approve the product catalog design`       | none    |
| 2   | Role permissions: valid keys, `permission` in the route table and the guard, the “Permissões” section on the role form, the `role.permissions_changed` audit event | `feat(admin): add role permissions`                       | minor   |
| 3   | Catalog migrations (tables and the six categories), `lib/catalog/logic` at 100% coverage, `lib/catalog/io`, seeds                                                  | `chore(catalog): add the catalog schema and domain logic` | none    |
| 4   | Shared components in Storybook: `PriceField`, `MultiCheckboxField`, `ChecklistPanel`, `ImageUploader`                                                              | `chore(components): add catalog form components`          | none    |
| 5   | Categories, brands, product listing, product creation and editing with variants (drafts only), the “Catálogo” navigation entry                                     | `feat(catalog): manage products in the backoffice`        | minor   |
| 6   | Images: Netlify Blobs store, upload and read routes, uploader, `catalog:sweep`, `CATALOG_IMAGE_STORE`                                                              | `feat(catalog): add product images`                       | minor   |
| 7   | Publication checklist, activate, archive and restore, and the guard that keeps active products complete                                                            | `feat(catalog): publish and archive products`             | minor   |

## Before PR 6

Run the probe from step 0 of the design's integration plan on a throwaway branch deployed to `staging`: load `sharp` in a Netlify function, turn a 12-megapixel JPEG into the four WebP sizes and write them to Netlify Blobs, recording time and memory. The branch is not merged. If the run takes more than half the function timeout, PR 6 writes only the 640 and 1600 widths. The probe can run any time after PR 1, so its result is known before PR 6 starts.

## Why this order

- **Permissions first.** They stand alone, and every catalog page and action needs them. The guard change deserves its own review.
- **Schema before screens.** CircleCI migrates production on every push to `main`, so the tables arrive before any page uses them, following expand/contract. `chore` keeps a release from shipping with nothing visible.
- **Images on their own.** Upload, decoding, size limits and the Blobs store name carry the most security risk, so they get a focused review. Set `CATALOG_IMAGE_STORE` in every Netlify context before merging PR 6.
- **Publication last.** The checklist requires an image, so it only works after PR 6. Until then staff can enter drafts, and nothing is public.

Between PRs 5 and 7, staff see “Catálogo” without images or publication. Only the backoffice can reach it, so this is accepted. To hide it instead, move the navigation entry to PR 7.
