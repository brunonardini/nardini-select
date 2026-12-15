# Navigation loading and transitions

Status: Approved

## Purpose

Every Admin page is dynamic: it checks access and reads the database on each request. After a click, Next.js keeps the old page on screen until the new one arrives, and the Admin shows nothing in the meantime. People think the page froze or that the click missed.

Three things in the code cause or worsen this:

- No page has a loading state, except the invitation list in `app/admin/usuarios/page.tsx`. Each page waits for all its queries before it renders anything.
- `Button` with `href` renders a plain `<a>`, so “Novo produto”, “Cancelar” and similar buttons reload the whole document.
- After a successful save, the save button returns to its idle state while the listing is still loading.

This design adds three stages to every Admin navigation: an indicator right after the click, the destination page with placeholders once access is confirmed, and a short fade when content changes.

## Goals and non-goals

Fixed requirements:

- Every navigation between Admin pages shows that the click was received and that the page is loading.
- The indicator is a thin animated Terracota bar at the top of the page, without a percentage. The paws stay in buttons.
- After access is confirmed, the destination shows its frame with placeholders, then its data.
- Direct requests for forbidden or missing pages keep answering HTTP 403 and 404.
- Content changes with a fade of about 200ms. The header and the menu stay still.
- A new library needs the user's approval first. This design adds none.

Non-goals:

- Making queries, the database or the hosting faster. Feedback hides a wait but doesn't shorten it; slow pages are a separate investigation, with the Sentry traces that already exist.
- The public home page, which is static and has no other page to open.
- Directional slides, shared-element morphs, page titles per route, and prompts about unsaved changes.
- Changing the request handling of the user listing, which already has its own placeholders.

## Stages of a navigation

| Stage       | Starts                                     | The person sees                                          |
| ----------- | ------------------------------------------ | -------------------------------------------------------- |
| Indicator   | 100ms after the click, if still waiting    | The current page, still usable, with the bar at the top  |
| Placeholder | The server confirmed access and the record | The destination's frame with placeholders; the bar hides |
| Content     | The remaining data arrived                 | The real content, fading in                              |

A fast navigation skips stages. Below 100ms the bar never appears, so quick pages don't flash.

### Indicator

The bar is 3px tall, fixed to the top of the viewport and above the mobile drawer, so it's visible at any scroll position. It shows activity, never progress: a Terracota segment crosses an Argila track in a loop, using `transform`. With `prefers-reduced-motion: reduce`, a full-width bar pulses in opacity instead. It doesn't capture the pointer.

The bar is decorative (`aria-hidden`). A visually hidden polite live region that is always present receives “Carregando página…” once a wait passes 1 second, and is emptied when the wait ends. The delay keeps screen readers quiet during fast navigations.

A wait starts when the provider's transition becomes pending and ends when React commits its result: the destination, its 403 or 404 screen, or `app/admin/error.tsx`. If the request itself fails, Next.js loads the address as a document, which replaces the page and the bar. So no wait needs a timeout.

The current page stays interactive. Choosing another destination replaces the pending one. Both thresholds count from the first click, and the bar stays until the last destination arrives. The current page isn't dimmed.

### Placeholders

Placeholders are static Areia shapes, in the style of `CardPlaceholder`, without shimmer. They sit in a region with `aria-busy="true"` and a visually hidden “Carregando…”. The shapes are `aria-hidden` and not focusable. Two layouts cover the Admin:

- **Listing:** the toolbar, then six placeholder cards in the `CardGrid` columns, or six full-width rows for the category tree.
- **Form:** label and control pairs in the `FormGrid` columns.

Headings, the back link and the create button are real content, never placeholders. A create button whose dialog needs the data (brands, categories, balances, suppliers) is disabled until it arrives.

### Fade

When the pathname changes, the old content fades out in 80ms and the new content fades in over 200ms. Replacing a placeholder with content uses the same 200ms fade-in. Only `opacity` changes, so the fade stays under reduced motion. A search navigates once per edit. Search, filter, order and page changes only touch the query string, so they update without a fade, and the search field keeps its focus.

The fade belongs to `PageTransition`, a small client component inside `<main>` in `app/admin/layout.tsx`. It wraps the page in a `<ViewTransition>` whose `key` is the pathname. A new key makes React remove one and insert another, which is what fires `exit` and `enter` in a layout that persists. Only the page is inside it, so the header, the menu and the toasts keep their state. A different record (`/admin/catalogo/<id>`) is a different pathname, so its page starts clean.

Browsers without the View Transitions API swap content at once.

## Page rule

Each Admin page renders in this order:

1. `requirePage` checks access. Sign-in redirects and 403 happen here.
2. The page parses its parameters and reads the record in its address, if any. `notFound()` and redirects that depend on the record (an already received purchase) happen here.
3. The page returns its frame: `PageHeader` or `FormPage`, with the actions the role allows.
4. Every other query runs inside a child component under `<Suspense>`, with the matching placeholder as the fallback.

Nothing in steps 1 and 2 is inside a `<Suspense>`, and no Admin route has a `loading.tsx`. Next.js fixes the HTTP status when the first fallback renders, and until then it can still answer 403 or 404 ([`loading.js`, Status codes](../../../node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/loading.md)). The Admin layout awaits the viewer without a fallback, so it doesn't start the response either. The user listing already works this way: its access check runs before its `<Suspense>`.

A page whose only query is the record itself (a role, the profile, the receiving screen) or that has no query (a blank form) needs no step 4; the indicator covers it. The step 4 boundary has no `key`, so a search or filter change keeps the current results, and the focus in the search field, until the new ones arrive.

In step 4:

- A listing with no records keeps its `EmptyState` or `EmptySearch`, inside the boundary.
- A query that fails reaches `app/admin/error.tsx` as it does today. On a direct request the status is then 200 instead of 500, because the response has already started. This is accepted: the person sees the same error screen, and Sentry receives the error whatever the status. A database that is down fails earlier, in the access check.

## Data flow

1. The person activates an `AppLink`, a `Button` with `href`, or a control that calls the navigation hook.
2. `NavigationProvider`, in `app/admin/layout.tsx`, runs `router.push`, `replace` or `refresh` inside its own React transition. The transition stays pending until the new page can render.
3. The bar reads that pending state. Because the state lives in the provider, it survives a menu, drawer or dialog that closes on click.
4. The server applies the page rule and streams the frame, then the data.
5. React commits the frame, the transition ends and the bar hides. The path changed, so the content fades.

No step stores anything or sends new data. Access checks don't change.

### Links

`AppLink` is a client component that wraps `next/link`. Its `onNavigate`, which fires only for navigations in the same tab, runs the caller's own handler, cancels the default navigation and calls the provider instead, so the navigation happens once. Opening in a new tab, downloads and modifier keys keep their native behavior. Without a provider, it cancels nothing and behaves as a plain `next/link`.

`Button` with `href` renders an `AppLink` when a pure function says the address is an Admin page, and an `<a>` otherwise. `Button` itself stays usable in Server Components, because the client boundary is in `AppLink`.

| Address                                                              | Renders   |
| -------------------------------------------------------------------- | --------- |
| `/admin` or under `/admin/`, with or without a query string or hash  | `AppLink` |
| Under `/admin/api/`                                                  | `<a>`     |
| Any address with a `target` or `download`                            | `<a>`     |
| Only a hash, relative, or external                                   | `<a>`     |
| Any other path, such as `/`, `/administrador` or `/contato/whatsapp` | `<a>`     |

`/contato/whatsapp` is a redirect route and must not be prefetched. A `reload` prop forces the `<a>`; “Tentar novamente” in `app/admin/layout.tsx` uses it, because only a new document runs the failed layout again.

### Saving

A form that saved keeps its button in the loading state until the listing replaces the page. Only a refused or failed save returns it to idle. The busy state needs no timeout: the listing, an error screen, another destination or a document load all remove the form, and enabling the button again would invite a second save. Dialogs close as they do today, and the refresh behind them shows the bar.

A form whose `action` is a Server Action (accepting the terms, signing out) uses `SubmitButton`, which reads the form status and shows the paws until the action and the page it redirects to are done. The invitation form posts natively to start the Google sign-in, so it marks itself busy on submit and becomes idle again only when Back restores the page from the browser cache.

The browser's Back and Forward buttons don't go through the provider. Next.js restores those pages from its client cache, and a page that isn't there loads without the bar.

## Decisions

- **React and Next.js APIs, not a new library.** `useTransition`, `<ViewTransition>` (in the installed React 19.3) and `onNavigate` cover all three stages. `@bprogress/next`, `nextjs-toploader` and `holy-loader` offer only the bar, and follow clicks and address changes rather than the React transition. Motion would put animation code in the shared bundle for a fade that CSS does.
- **`<Suspense>` after the access check, not `loading.tsx`.** `loading.tsx` shows the placeholder sooner, but direct requests for forbidden and missing pages would answer 200.
- **Pending state in a provider, not `useLinkStatus`.** That hook works only inside the clicked link. The mobile drawer, the account popover and card menus unmount their links on click, and buttons that call the router have no link.
- **One `<ViewTransition>` in the layout keyed by pathname, not one in each page.** One per page is easy to forget in a new page.
- **An indeterminate bar, not a percentage.** The server reports no progress; DESIGN.md already forbids estimates.
- **No dimming of the current page.** Reduced opacity breaks text contrast while the page is still usable.

## Risks

- **A new page skips the rule.** In `app/admin/` and `components/`, ESLint blocks the default import of `next/link` and the `useRouter` name from `next/navigation`, except in `app-link/` and `navigation-progress/`. Other names (`redirect`, `notFound`, `usePathname`) and the public pages in `app/` aren't affected. The page rule goes in AGENTS.md and in the PR checklist.
- **A placeholder that doesn't match the content makes the page jump.** Placeholders reuse the `CardGrid` and `FormGrid` columns, and stories show each one beside the real content.
- **The fade blocks clicks or makes tests unstable.** The fade is at most 280ms. Until it ends, pointer input misses the fading content, while the header and the menu keep working. The E2E `page` fixture waits for streamed content and its fade after loading a document.

## Components

New shared components, in `components/`, each folder with its component, test and story files:

- `navigation-progress/` (`Feedback/NavigationProgress`): the provider, the `useNavigation` hook (`push`, `replace`, `refresh`) and the bar. Used by the Admin shell, every listing and every form.
- `app-link/` (`Navigation/AppLink`): used by `Button`, `Card`, `ActionMenu`, `AdminNavigation`, `ChecklistPanel` and `FormPage`.
- `page-skeleton/` (`Feedback/PageSkeleton`): `ListingSkeleton` and `FormSkeleton`, with stories for both in one file. Used by the catalog, stock, purchasing, roles and audit pages.

Changed: `Button` (`href` behavior and `reload`), and the components listed under `AppLink`. `PageTransition` and `PageContent` (the step 4 boundary with its fade) are local to `app/admin/`. The function that classifies addresses goes in `lib/navigation/logic/`.

Pages with step 4 queries: the product, brand, category, balance, movement, purchase, supplier, role and audit listings; the product page; a variant's stock page; and the forms that load choices (new product, new purchase and a draft purchase). The user listing keeps its current structure.

## Privacy

The change reads and stores no personal data. The status text is fixed, so no record name reaches it. The data inventory doesn't change.

## Integration and verification

Build order:

1. The address function, `AppLink`, the provider and the bar, with stories. Then `Button` and the other shared components.
2. The provider in the Admin layout, and every `useRouter` call in the Admin moved to `useNavigation`. The save rule in each form. The ESLint rule.
3. `PageTransition` in the Admin layout.
4. `PageSkeleton`, then the page rule, one area at a time: catalog, stock, purchasing, roles and audit.
5. DESIGN.md (bar, placeholders, fade, link buttons), AGENTS.md (page rule, `Button` links), the PR template checklist and the Storybook home page.

Steps 1 to 3 can ship before step 4 and already answer the click.

Tests:

- **Unit:** the address function, at 100%, with every row of the address table. With fake timers and a mocked router: the 100ms and 1 second thresholds, overlapping navigations, the bar staying after its link unmounts, and `AppLink` navigating once with and without a provider. `Button` rendering each kind of link. A form staying busy after a successful save and returning to idle after a refusal.
- **Stories:** the bar waiting, idle and with reduced motion; both placeholders on desktop and mobile; `AppLink` states. All run axe.
- **E2E, desktop and mobile:** with the page request (the one with a `_rsc` query) held by `page.route`, the bar appears after a click on a menu link, a card, a “Novo produto” button, a filter and a save, and hides when the request is released. A link button changes page without a document load. The search field keeps focus while results change. The existing 403 and 404 checks pass unchanged, and a direct request to a page with a step 4 boundary is checked for each: the product listing and a purchase without permission, and a product that doesn't exist. axe scans a page while the bar is visible.
- **Manual, recorded in the PR evidence:** the placeholder stage in a real page, by holding a table lock on the local database, and a failed step 4 query showing the error screen. E2E tests share one database, so a lock there would stall the others.

Run typecheck, lint, formatting, Knip, unit tests, Storybook tests and E2E, then refresh Graphify.
