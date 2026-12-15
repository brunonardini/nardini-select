---
name: Nardini Select
description: Curadoria especializada para cães. Uma escolha com assinatura.
colors:
  cafe: '#522e24'
  terracota: '#c1754a'
  argila: '#c8af9a'
  areia: '#e2d1be'
  off-white: '#f7efe6'
  info-surface: '#e5eff9'
  info-text: '#223e60'
  success-surface: '#e5f2e6'
  success-text: '#254b2d'
  warning-surface: '#fbf2d6'
  warning-text: '#57420e'
  error-surface: '#fce6e1'
  error-border: '#c9796b'
  error-text: '#792820'
  error-accent: '#8b2c23'
  error-rule: '#a3382d'
  error-icon-surface: '#f3c9bf'
typography:
  display:
    fontFamily: 'Karvest, sans-serif'
    fontSize: 'clamp(2.8rem,4.3vw,4.6rem)'
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: '0'
  headline:
    fontFamily: 'Karvest, sans-serif'
    fontSize: 'clamp(2.3rem,4vw,3.8rem)'
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: '0'
  title:
    fontFamily: 'Karvest, sans-serif'
    fontSize: 'clamp(1.4rem,1.8vw,1.75rem)'
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: '0'
  body:
    fontFamily: 'Montserrat, sans-serif'
    fontSize: '16px'
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: 'Montserrat, sans-serif'
    fontSize: '.875rem'
    fontWeight: 800
    lineHeight: 1.3
    letterSpacing: '.01em'
  feedback:
    fontFamily: 'Montserrat, sans-serif'
    fontSize: '12px'
    fontWeight: 400
    lineHeight: 1.65
  admin-word:
    fontFamily: 'Karvest, sans-serif'
    fontSize: '36px'
    fontWeight: 800
    lineHeight: 1
rounded:
  pill: '999px'
  menu: '8px'
spacing:
  container-gutter: '56px'
  tablet-gutter: '36px'
  mobile-gutter: '22px'
  narrow-gutter: '18px'
  section: '96px'
  mobile-section: '72px'
  button-gap: '14px'
  pillar-gap: '56px'
components:
  button-primary:
    backgroundColor: '{colors.cafe}'
    textColor: '{colors.off-white}'
    rounded: '{rounded.pill}'
    padding: '7px 21px'
    typography: '{typography.label}'
    height: '50px'
  button-outline:
    textColor: '{colors.cafe}'
    rounded: '{rounded.pill}'
    padding: '7px 21px'
    typography: '{typography.label}'
    height: '50px'
  button-outline-hover:
    backgroundColor: '{colors.cafe}'
    textColor: '{colors.off-white}'
  button-secondary:
    backgroundColor: 'transparent'
    textColor: '{colors.cafe}'
    rounded: '{rounded.pill}'
    padding: '7px 21px'
    typography: '{typography.label}'
    height: '50px'
  button-danger:
    backgroundColor: '#cb241c'
    textColor: '#fff7f2'
    rounded: '{rounded.pill}'
    padding: '7px 21px'
    typography: '{typography.label}'
    height: '50px'
  alert-default:
    backgroundColor: '{colors.off-white}'
    textColor: '{colors.cafe}'
    rounded: '{rounded.menu}'
    padding: '15px 14px'
    typography: '{typography.feedback}'
  alert-info:
    backgroundColor: '{colors.info-surface}'
    textColor: '{colors.info-text}'
    rounded: '{rounded.menu}'
    padding: '15px 14px'
    typography: '{typography.feedback}'
  alert-success:
    backgroundColor: '{colors.success-surface}'
    textColor: '{colors.success-text}'
    rounded: '{rounded.menu}'
    padding: '15px 14px'
    typography: '{typography.feedback}'
  alert-warning:
    backgroundColor: '{colors.warning-surface}'
    textColor: '{colors.warning-text}'
    rounded: '{rounded.menu}'
    padding: '15px 14px'
    typography: '{typography.feedback}'
  alert-danger:
    backgroundColor: '{colors.error-surface}'
    textColor: '{colors.error-text}'
    rounded: '{rounded.menu}'
    padding: '15px 14px'
    typography: '{typography.feedback}'
  navigation:
    backgroundColor: '{colors.off-white}'
    textColor: '{colors.cafe}'
  navigation-menu:
    backgroundColor: '{colors.off-white}'
    textColor: '{colors.cafe}'
    rounded: '{rounded.menu}'
  brand-section:
    backgroundColor: '{colors.cafe}'
    textColor: '{colors.off-white}'
  location-section:
    backgroundColor: '{colors.areia}'
    textColor: '{colors.cafe}'
---

# Design System: Nardini Select

Source of truth: the brand manual _Nardini Select — Manual da Marca_ (v2, corrected). It stays with the brand sources outside Git. This file translates it to the web; when they disagree, the manual wins, except where web accessibility needs a stricter rule (marked below).

## Overview

**Creative North Star: "Uma escolha com assinatura"**

Nardini is a founder's surname, not a name invented to sound premium: every product is a signed choice. The identity says _mais seleção, menos convencional_. It is natural without being rustic and premium without being cold: earthy colors drawn from clay, ceramics and natural food, one robust contemporary sans-serif with light spacing, and the N monogram, where the founder's initial meets a dog's silhouette.

The page reads like the manual's own spreads: large quiet off-white and areia surfaces, solid Café Profundo blocks, a single terracota accent, and generous breathing room around the mark. Priority, in the manual's words: _leitura, respiro e contraste_.

**Key Characteristics:**

- The five official brand colors, with Café as the base and Terracota as the accent, plus scoped semantic colors for feedback.
- Karvest ExtraBold for headings and the Admin word; Montserrat 400/800 for body text and controls.
- Graphic blocks and diagonal cuts taken from the N monogram, used as support, never as excess.
- Official logo files, never redrawn, recolored, cropped or distorted.
- A dog shown with presence, confidence and bond: affection without infantilization.

## Colors

The official brand palette has exactly five colors. The semantic feedback colors below are reserved for interface messages. Keep decorative colors within the brand palette.

| Token       | Manual name   | Hex       | Role                                                                        |
| ----------- | ------------- | --------- | --------------------------------------------------------------------------- |
| `cafe`      | Café Profundo | `#522E24` | Base: text, logo, primary buttons, dark blocks, browser theme color         |
| `terracota` | Terracota     | `#C1754A` | Accent: highlighted heading words, short rules, monogram stems, hover rings |
| `argila`    | Argila        | `#C8AF9A` | Quiet lines (footer rules), scrollbar thumb                                 |
| `areia`     | Areia         | `#E2D1BE` | Alternate surface; light text on café                                       |
| `off-white` | Off-white     | `#F7EFE6` | Main surface; text on café                                                  |

**The 70 / 20 / 10 Rule.** The manual sets the chromatic hierarchy: base 70%, accent 20%, breathing room 10%. On screen this applies to the brand color in a composition, not to the page background: Café carries most of the color weight (type, logo, dark blocks), Terracota stays an accent, and Argila/Areia/Off-white keep it breathing. Never let Terracota become the dominant color of a view.

**The Contrast Rule (web, stricter than print).** Measured WCAG 2.2 ratios decide where each color may carry text:

- Café on Off-white 10.4:1, on Areia 7.9:1, on Argila 5.7:1: any text size.
- Off-white on Café 10.4:1, Areia on Café 7.9:1: any text size.
- Terracota on Off-white 3.1:1 and on Café 3.3:1: **large text only** (≥24px, or ≥18.66px bold), plus non-text graphics.
- Terracota on Areia 2.4:1: **never text**. Headings on Areia have no terracota highlight.
- Off-white or Café text on Terracota (3.1:1 and 3.3:1) is below 4.5:1: **never put small text, buttons or links on a terracota fill.**

This is why buttons are Café, not Terracota, and why focus rings are Café on light surfaces and Off-white on Café.

### Semantic feedback

Alert and Toast share the semantic feedback colors. A lightly tinted surface and icon circle pair with a darker title, icon and top rule. The description has its own foreground color.

| Variant   | Surface   | Border    | Description | Title and icon | Top rule  | Icon circle |
| --------- | --------- | --------- | ----------- | -------------- | --------- | ----------- |
| `info`    | `#E5EFF9` | `#7C9EBF` | `#223E60`   | `#294C76`      | `#3C6495` | `#C9DCF0`   |
| `success` | `#E5F2E6` | `#7CA880` | `#254B2D`   | `#2C5835`      | `#3E7549` | `#C9E3CC`   |
| `warning` | `#FBF2D6` | `#BEA054` | `#57420E`   | `#644C0E`      | `#8B681B` | `#F1DFA4`   |

The owner approved a pink/red error treatment for the admin login. `Alert variant="danger"` uses these shared CSS tokens from `app/globals.css`; use them for errors, never for decoration or primary actions.

| Token                | Value     | Role                                    |
| -------------------- | --------- | --------------------------------------- |
| `error-surface`      | `#FCE6E1` | Pink error surface                      |
| `error-border`       | `#C9796B` | Thin boundary                           |
| `error-text`         | `#792820` | Error description and recovery guidance |
| `error-accent`       | `#8B2C23` | Error title and lock                    |
| `error-rule`         | `#A3382D` | 3px top rule                            |
| `error-icon-surface` | `#F3C9BF` | Circular lock background                |

**The Semantic Feedback Rule.** Reserve the Alert and Toast palettes for feedback. Permanent record deletion uses its own button red. Convey meaning through the title, supporting text and icon as well as color. Never render raw provider errors or sensitive response details.

## Typography

**Two families, split by role.** _Karvest ExtraBold_ sets the headings (h1, h2 and h3), plus the approved separate Admin word: the hero heading, section headings, and pillar and contact subtitles. _Montserrat_ 400 and 800 set body copy, buttons, labels, the header, and the About motto. The Admin account action rows use Montserrat 650 through the scoped variable font `--font-admin-action`. The separate Admin word beside the official logo is the only approved non-heading Karvest role; it is not a modification of the logo.

**Web fonts.** Karvest is self-hosted: `app/fonts/` keeps every Karvest weight as `.woff2`, and `app/fonts.ts` loads only `Karvest-ExtraBold.woff2` with `next/font/local`, exposed as `--font-display`. Montserrat loads from Google with `next/font/google`, exposed as `--font-brand`. `app/globals.css` sets h1, h2 and h3 to `--font-title`, which reads `--font-display` first. Other Karvest weights are added to `app/fonts.ts` when a design needs them. The OTF and TTF sources stay outside Git.

- **Display:** hero heading, 800, the last phrase in Terracota on its own line. Mobile `clamp(2.35rem,10.4vw,3.6rem)`.
- **Headline:** section headings, 800. Mobile `clamp(2.1rem,8.4vw,3.2rem)`.
- **Title:** pillar and contact headings, 800.
- **Body:** 400, 16px base, line height 1.65, `text-wrap: pretty` against orphans.
- **Label:** buttons, the header contact pill, the address street and pillar closing lines, 800.
- **Tracking:** the manual asks for _leveza no espaçamento_. Karvest is compact, so headings use `0` tracking with `word-spacing: 0.08em` to keep words apart; the small uppercase motto uses `0.14em`. Never use negative tracking on Karvest.
- No italics: the brand family is set in roman only.

## Layout

The container is capped at 1240px with 56px gutters, 36px at ≤1100px, 22px at ≤760px and 18px at ≤380px. The home has five sections (hero, brand, selection, location, contact). The desktop hero follows the proportions of the artwork. On mobile, the header and hero together fill at least one viewport. Each following section fills at least one viewport on its own.

Surface sequence on the home: hero (off-white with the monogram and dog) → brand (café) → selection (off-white) → location (areia + storefront photo) → contact and footer (off-white).

- **Hero:** an off-white header above two columns. Copy sits on the left. The dog and full N scale together on the right (46%, capped at 800px, and 48% at ≤1100px). At ≤760px the hero shows the copy and actions, vertically centered.
- **Brand:** the official seal to the left of the three-line heading at every width (215–260px above 1100px, 25% of the heading group below), copy on the right; stacks at ≤760px.
- **Selection:** three open columns; at ≤760px each pillar puts a 125px illustration (95px at ≤380px) beside its heading and concept, and the closing line runs full width below.
- **Location:** copy on areia beside the storefront photo, which fills the right half full-bleed; on mobile the photo comes first at full width.
- **Contact:** two open columns, stacked on mobile. The footer closes this section.

**The Breathing Room Rule.** Keep a clear area around every logo at least the height of the word SELECT in that logo. In code this is padding on `.brand-link` and the footer link; never place text, icons or edges inside it.

### Admin sign-in

The `/admin/entrar` surface is an Operate screen. Keep the full-viewport silver-gray Weimaraner sunrise photograph, original horizontal logo and separate Admin word. Admin uses Karvest, with Ad in Café and min in Terracota, aligned optically to Nardini and separated by a thin Argila rule. Keep every official mark unchanged.

At widths up to 700px, the photo fills the screen and a Café fade protects the bottom content and light primary action. At 701px and above, a light Off-white fade supports a 400px left content column, Café action and desktop-only back link. There is no sign-in footer or closing motto. Narrow screens may scroll vertically; never clip content or force it into a fixed height.

Use the approved WebP sources through Next's `getImageProps` art direction: mobile 768×1152 and desktop 1024×1536, with eager loading and high fetch priority for the visible photograph. Do not preload both sources. Images remain illustrative and never replace the documentary storefront photograph.

The route's copy, exact spacing and image framing are recorded in [.impeccable/surface-admin-sign-in.md](.impeccable/surface-admin-sign-in.md). The implementation decision record is [docs/designs/20261119195810-admin-sign-in/design.md](docs/designs/20261119195810-admin-sign-in/design.md).

## Elevation & Depth

Flat. Depth comes from color blocks (café panels against off-white), photography and the monogram shapes. The only shadow is the structural one under the open navigation menu (`0 14px 30px #522e2433`). No card shadows, glows or glass.

## Shapes

- **Pills** (`999px`) for actions; **8px** for the navigation menu; photographs keep square corners.
- **Monogram graphics:** blocks, curves and diagonal cuts derived from the N. The hero graphic follows the manual's construction sketch, with a Café left stem and diagonal and a Terracota right stem. The manual says _usar como apoio, nunca como excesso_: at most one monogram graphic per view.
- **Short rules:** 40×2px Terracota lines introduce closing lines and the motto. Small round bullets, if used, are Terracota.

## Components

### Buttons

Pill with a Montserrat label at 14px and weight 800. Minimum heights are 44px for compact, 50px for standard, and 56px for large. Standard is the default. Use compact for back and dismiss actions. The mobile hero sets its own 48px minimum.

- **Primary:** Café fill, Off-white text. Hover adds an inset 2px Terracota ring and a 2px lift.
- **Secondary:** transparent, Café text, and a 1px Argila border. Hover adds a quiet Areia fill. On Café, use Off-white text and a warm border and hover tint.
- **Outline:** transparent, Café text. Hover fills with Café and turns the text Off-white.
- **Danger:** reserved for permanent record deletion. The subdued opener pairs the trash icon with visible text. The solid confirmation uses deletion red (#CB241C), a deeper hover (#A91B15), and pale text (#FFF7F2). See the [approved palette and confirmation behavior](docs/designs/20261121235615-button/design.md).
- All enabled text buttons lift 2px on hover within 150ms. Press scales to 0.98 and takes precedence. A 2px focus ring sits 3px from the boundary and adapts to the surface and variant. Reduced motion keeps color transitions.
- Hover effects are gated behind `(hover: hover) and (pointer: fine)`.

### Button icons, surface context and loading

IconButton is a native action with a required accessible name and a decorative icon. Normal is the default and measures 44×44px with a 21px icon. Small measures 36×36px with an 18px icon. Use small for the admin mobile menu trigger and icon-only dismiss controls. The default `outline` variant uses 8px corners and a quiet border. The `secondary` variant removes the border while keeping the same sizing, hover, press, disabled treatment and focus ring; use it for the Card action-menu trigger. Use visible labels for dangerous actions or ambiguous icons.

`leadingIcon` places a decorative icon to the left of the label; `trailingIcon` places one to the right. Both work for native links and actions, and both can be supplied together. Use the existing Icon family or another accessible decorative SVG. The login uses the monochrome Google G on the left. The home's down arrows remain on the right via `trailingIcon`. Never encode either position as part of a button variant or hard-code Google into the shared Button.

Primary colors follow the surrounding surface through inherited `--button-primary-background`, `--button-primary-text` and `--button-focus-color` custom properties. Defaults are Café fill, Off-white text and Café focus on a light surface. A dark surface can invert the first two and use Off-white focus; Storybook demonstrates `button-surface-dark`. The login sets that context on mobile and returns to light-surface defaults on desktop. The route owns full width and outer spacing; shared primary sizing, typography, border and interaction behavior stay consistent.

Every action variant supports `loading` and `loadingLabel` (default: "Carregando…"). Loading disables the action, sets `aria-busy`, replaces both optional icons with the same three 14×16px paws, and shows the loading label. Login and the invitation use "Conectando ao Google…". A form sent to the server uses `SubmitButton`, which stays loading until the next page appears ("Aceitando…" for the terms, "Saindo…" for signing out). Labels remain readable while busy; do not dim the whole control. Links have icon slots but no loading/disabled action state: a link to an Admin page reports its wait to the navigation bar.

Paws pulse forever with a 1.2s cycle and 0/0.15/0.3s stagger. This expresses activity, never progress. Animate opacity and scale; reduced motion keeps opacity and removes scaling. There is no timeout, estimated percentage or progress track. Busy actions do not lift or scale on hover/press. Keyboard focus stays visible against the surrounding surface.

### Navigation progress and placeholders

While an Admin page loads, a 3px bar sits at the top of the viewport, above everything else: a Terracota segment crosses an Argila track. It appears after 100ms, so fast pages don't flash, and is announced after one second as “Carregando página…”. Like the paws, it shows activity and never an estimate. Under reduced motion the whole bar pulses in opacity. The current page stays usable and is not dimmed.

Content that still waits for data shows static Areia placeholders in the columns of the card grid, the category rows or the form grid, without shimmer. Headings, the back link and the create button are real; a create button whose dialog needs the data stays disabled until it arrives. Never use a spinner for a page. See [Navigation loading and transitions](docs/designs/20261214195805-navigation-loading/design.md).

### Dialogs

Dialog and ConfirmDialog show a small IconButton in the top-right corner. Its accessible name defaults to “Fechar”. ConfirmDialog uses “Fechar confirmação”. Use the shared dialog action row to align footer actions to the right. Put secondary actions first and the primary or destructive submit action last so reading, focus, and visual order agree. The row wraps at narrow widths.

### Alert variants

Use `components/alert/Alert` with a short `title` and a safe description or recovery instruction in `children`. Omitting `variant` or setting `variant="default"` uses the neutral Off-white background, Cafe text, Argila border and Areia icon circle. Set `variant="danger"` for failures and blocked access. Use its default lock for access restrictions and set `icon="error"` for an operational failure that calls for a circled exclamation mark. Its approved pink surface has a 1px boundary, 3px red top rule, 8px corners, 15×14px padding and 11px icon gap. The 20px decorative icon sits in a 34px tinted circle. Montserrat sets the 13px/800 title and 12px/400 body at 1.65 line height. There are no shadows or entrance animations.

Use `info` for informational updates and `success` for completed actions. Both use `role="status"`, with a blue information icon for `info` and a green check for `success`. Use the yellow `warning` variant with a warning triangle when the message needs prompt attention. Warning, default and danger use `role="alert"`. The title and body carry the message for assistive technology. The icons are decorative and hidden from assistive technology.

The alert fills the available width and wraps long content. Its parent sets any max-width and outer spacing. The login content column constrains the alert. Login titles distinguish "Acesso negado" from a failed attempt, retain recovery guidance and re-enable the Google action after a provider or network failure.

Storybook covers all five alert variants and shows how a parent can constrain an alert. The button stories cover left and right icon placement, primary on dark surfaces, secondary navigation, loading for all action variants, and disabled and keyboard-focus states. The alert icons, Google mark and directional arrows use the shared `Icon` component.

### Toast

Toast reports an outcome beside the current task. It uses the shared feedback colors and one of three variants. Success uses a check and expires after 4 seconds. Warning uses a triangle and expires after 8 seconds. Danger uses a circled exclamation and stays until dismissed.

Show up to three cards, oldest first, and queue additional notices in arrival order. Repeats with the same variant and title increment a counter on the first card. Their timer keeps its remaining duration. Pause the visible timers on mouse hover, keyboard focus within the stack, and while the document is hidden.

Use an 8px radius, a 3px top rule, a 34px icon circle and a small IconButton for dismissal. Montserrat sets the 13px bold title and the 12px description. Use a 12px inset on phones. From 650px, anchor a 350px viewport to the bottom right with a 19px inset. From 1000px, use 374px and a 25px inset. Respect safe areas and allow the stack to scroll in short viewports.

Cards enter with an 180ms fade and a 7px upward translation. Reduced motion keeps a short fade. Close or expiry removes the card immediately. Success and warning announcements are polite. Danger announcements are assertive. The invitation dialog hosts the same toast viewport within its modal focus boundary.

### Error 500

The shared `Error500` renders the approved silver-gray Weimaraner on a
destroyed sofa, with the fixed Karvest title "Eu não sei o que aconteceu…".
Its only content props are optional `description` (default: "Não conseguimos
carregar esta página.") and `children` for recovery controls. Keep the image
and title fixed. Explanations must be safe, never raw exception messages.

The component centers within its parent's available space and owns no viewport
height or application shell. It uses Off-white, Café, and the existing Button
variants. Actions stretch and stack on narrow containers; at 600px of container
width they become a centered wrapping row. Container queries preserve the
mobile arrangement inside narrow desktop content areas. The photo uses
`next/image`, a transparent WebP, and reserved geometry. No entrance motion.
The approved error heading is 32px/1.12 on narrow containers and 36px/1.12 on
wide containers. Supporting copy is 15px/1.7 and 16px/1.7 respectively. The
illustration caps at 480px; the text/action group caps at 580px, with 22px side
padding. These scoped sizes define the approved mobile-first composition.

Storybook documents full-screen, constrained, mobile, pending, keyboard focus,
and custom-description states under **Feedback / Error500**. The approved
decision and integration details live in [docs/designs/20261120194937-error-500/design.md](docs/designs/20261120194937-error-500/design.md).

### Error 404

`Error404` uses the approved silver-gray Weimaraner searching beneath a rug
and the fixed Karvest title "Procurei em todo canto.". Its optional description
defaults to "Até debaixo do tapete. Mas esta página não foi encontrada.";
`children` supplies recovery actions. The image and title stay fixed. Layout,
container breakpoint, typography and spacing follow Error 500 above. Use the
optimized transparent WebP through `next/image` and keep the image decorative.

The root `app/not-found.tsx` renders this component for unmatched URLs and
`notFound()` cases, with "Voltar ao início" and "Voltar". Next.js owns status
and noindex behavior. Storybook documents the component under **Feedback / Error404**;
[the approved design](docs/designs/20261120194937-error-404/design.md) records the route behavior.

### Navigation

The off-white header holds the official horizontal logo on the left (210px, 180px at ≤1100px, 160px at ≤760px) and Café links on the right, with a Terracota underline on hover and a Café outlined contact pill that scrolls to `#contato`. At ≤760px, a 44px toggle (two strokes that become a cross) opens an Off-white menu with Café links (Base UI `NavigationMenu`, `components/site-header/`). The menu opens on press, announces expansion, closes on selection, on Escape, and on a click outside, and returns focus to the toggle.

### Private Admin Navigation

The Admin signature combines the official dog-and-N symbol with “Admin” in Karvest ExtraBold on Off-white. The word matches the height and placement of the original Nardini wordmark, including the flat-top i dot.

Below 700px, the signature is centered between the menu and account buttons. The bordered menu button matches the 36px avatar circle. The account's touch target is 44px. The menu opens a Café modal drawer from the left with a named icon-only close button. From 700px, the Café sidebar is 190–270px wide and collapses to 72px. The sidebar toggle has a keyboard-accessible tooltip. The compact sidebar shows the destination icons with accessible names. Off-white fill and Café text mark the current section. The browser remembers the sidebar width as a display preference.

The account popover groups the viewer’s name and access state with the actions available to the viewer. “Perfil” and “Sair” are matching full-width rows with 14px Montserrat at weight 650, 21px outline icons and no underline. See [Admin navigation and browser preferences](docs/designs/20261120194937-admin-navigation/design.md).

### Admin Listings

Admin listings size themselves from the main column with container queries, not from the viewport. Horizontal padding is 16px, 24px from 460px of main width and 32px from 760px (12px on viewports under 360px). Page titles use Karvest at 27/30/34/36px at the same tiers plus 1000px.

The toolbar is full width: `Toolbar.Content` takes the remaining space, the 44px `Search` fills that space, and `Toolbar.Actions` stays as wide as its 44px Café outline pills with 18px icons. Below 460px of main width, the content takes its own row and the actions wrap below. Filter and sort panels are Base UI popovers with a Café border. Person cards are Off-white with an Argila border and no shadow, in one, two or three columns at the same thresholds. The name links to the record; role, state and last access sit below an Argila rule. Loading uses one non-interactive Areia placeholder card per slot. The paginator pairs “Por página” with the range (“1–6 de 24”), “Página X de Y” and 44px arrows with the same 8px radius as Select that turn Argila when disabled.

The shared pieces are `PageHeader` (the heading, with an optional action on the right), `Card` (one record, with an optional selection checkbox), `CardGrid` (the responsive list, an optional page-selection bar and the paginator), `Toolbar` (`Toolbar.Content` and `Toolbar.Actions`), `Search`, `FiltersAction` (commit or clear a set of fields) and `OrderByAction` (apply a sort). Storybook documents `Card` and `CardGrid` under **Data Display**, and `PageHeader` and the `Toolbar` pieces under **Backoffice**. The user listing uses the title with the invite action, the person card, the grid and the paginator, and the toolbar. It leaves the selection bar off: account changes stay on the detail page.

Ordered lists, such as the categories, are a tree of rows instead of cards (`ListFrame` and `ListRow` in `components/list-row/`, `SortableList` in `components/sortable-list/`). One Off-white frame with an Argila border and 10px radius holds the rows; child rows sit indented 22px (12px under 360px viewports) on a light Areia band. Below 640px of list width a row stacks its title, a tag such as “Inativa” and a meta line; from 640px the facts become fixed-width columns under a decorative uppercase header, so values line up across levels. Each sibling group reorders on its own: a 44px grip handle (`grip` icon, “Reordenar <nome>”) drags by pointer or touch after 4px, or moves with Space, the arrows and Space again; Esc cancels. The lifted row gets a Café outline and its siblings slide by `transform` over 180ms. The row's ⋮ menu (`ActionMenu`) offers the same moves one step or to the start or end. Each move saves at once; the row shows “Salvando…” and every handle is `aria-disabled` until the answer arrives. See [Category order](docs/designs/20261206201556-category-order/design.md).

`StatusText` (`components/status-text/`) writes an account state next to a decorative 8px dot: a filled Café dot for Ativo, filled Terracota for Pendente, a Terracota ring for Termos desatualizados, an Argila ring for Desabilitado and a filled Argila dot for Anonimizado. Catalog records use the same dots: filled Café for Ativa, an Argila ring for Inativa. The text always carries the meaning. A counted disclosure (Areia surface, mail icon, Off-white count pill and a chevron that turns down when open) holds secondary lists such as pending invitations; it fades its content in without animating height. See [Admin user listing](docs/designs/20261120194937-admin-users/design.md).

### Admin Forms

Admin forms share one layout so screens line up. `FormSection` groups fields under a Karvest h2 at 21px and closes with a 1px Argila rule. `FormGrid` sizes from its own width with a container query: one column below 560px, twelve columns from there, with 20px row and 24px column gaps. `FormField` places a field with `span` 12, 6 or 4. Inputs fill their cell; only the grid limits width.

- **Labels:** sentence case, Montserrat 14px weight 700, Café. Never uppercase and never smaller than 14px.
- **Editable fields:** `TextField` and `SelectField` keep the 48px control with a 1.5px Café border and 8px corners. Help that explains several options is a short list below a full-width `SelectField`, not one long paragraph. Measures use `MeasureField`: the unit sits inside the control on the right, the label does not repeat it, and only digits and the allowed decimal places can be typed.
- **Read-only values:** `ReadOnlyField` shows data the form never edits, with the same label, 48px minimum height and padding as a control, on Areia at 55% with a small lock icon at the right. It is a one-item description list, not a control, so it stays out of the tab order. Long values wrap; empty values show "—". An optional description sits below the value, in the message row of the grid, like the help of an input.
- **Disabled:** dashed Argila border, transparent fill, text at 60% Café. A disabled field always explains why with a lock line (`disabledReason`).
- **Error:** the server owns the message. The control turns invalid with a 2px error-rule border on error-surface, the label turns error-text, and the message sits below with the error icon at 13px. A danger `Alert` above the form summarizes the problem, takes focus after a failed save, and is followed by links to each invalid field.
- **Actions:** `FormActions` closes the form on every viewport, right-aligned: "Cancelar" (secondary link back to the list) then the primary save. Below 560px the two share the row. Never fix actions to the screen. One save button submits the whole form; there are no per-field saves.

`FormPage` frames every form page: a back link to the listing, the Karvest heading and a one-line lede above a column of at most 920px. The back link is named "Voltar para …" for assistive technology so it never repeats a navigation link's name. The user edit page, the role pages (Novo papel and editing a role) and Perfil apply this pattern; Perfil has no listing, so it returns to Início after saving. Listings own the record actions: the role listing uses the same `Card` grid as users, and deleting an unused role lives in its card menu. The audit log uses the same listing frame: `PageHeader`, a `Toolbar` whose `FiltersAction` dialog lays its fields on a `FormGrid`, one `Card` per event (actor and action as the title, date as the description, record type as a fact), and "Mais recentes" and "Próximos" links for cursor pages. See [Admin forms](docs/designs/20261129113313-admin-forms/design.md).

### Brand Marks

Use the files exported from the official artwork; never rebuild, redraw, recolor, crop or distort them. The dots of the “i” in Nardini are part of the drawing and must not be redrawn or rounded.

| Version                | File                                 | Use                                                                    |
| ---------------------- | ------------------------------------ | ---------------------------------------------------------------------- |
| Horizontal (preferred) | `public/images/logo-horizontal.png`  | Header and footer, on light surfaces only                              |
| Seal                   | `public/images/selo.png`             | Brand section, on Café; labels and seals in print                      |
| Symbol (N + dog)       | `app/icon.png`, `app/apple-icon.png` | Favicon and avatar, cut from the official horizontal file on Off-white |

The horizontal logo has no reversed version: never place it on Café or Terracota. The vertical version exists in the brand sources but isn't used on the site.

### Pillar Groups

Three open groups, each with an illustration, a heading, a short concept and a closing line in 800 weight under a short Terracota rule. No cards or boxed containers.

### Contact Options

WhatsApp and Instagram each pair a 52px line icon (1.6 stroke) with a heading, a short paragraph and a primary button. No form exists on this build.

### Imagery

- **The brand dog** is the approved illustration in the logo, symbol and seal, drawn from Bacon, a real dog: sober, attentive and imposing. Never alter it.
- **The hero dog** is a photographic silver-gray Weimaraner that follows that reference (proportions, dropped ears, long muzzle, elegant neck). Keep it as its own transparent asset over the full N. It is not shown at ≤760px.
- **The storefront** (`loja-frente.jpg`) is the real shop with the printed phone strip concealed.

### Motion

The one authored moment is the hero dog rising 24px into place over 0.9s (`cubic-bezier(.16,1,.3,1)`), from an already visible state. Buttons fade color and lift 2px over 0.2s. Under `prefers-reduced-motion: reduce` all movement is removed (dog, lift, press, menu stroke rotation); color fades stay.

Admin pages cross with a fade: the old page leaves in 80ms and the new one arrives in 200ms, and content that replaces a placeholder uses the same 200ms. Only opacity changes, and the header and the menu stay still. Search, filters and pages of a listing update without a fade.

## Do's and Don'ts

### Do:

- **Do** check every piece against the manual's approval checklist: right logo version, enough contrast, official palette, readable type, unaltered dog, breathing room around the mark.
- **Do** write in the brand voice: specialist but close, secure without sounding technical, affectionate without infantilizing. Say _cão_ and _cães_; say “Curadoria especializada para cães” and “Escolhas melhores também são cuidado.”
- **Do** keep Café as the base and Terracota as the accent, and only on the surfaces the Contrast Rule allows.
- **Do** keep text, links and images independent in code; never rasterize text.
- **Do** use real storefront photography to help visitors recognize the shop.

### Don't:

- **Don't** expand the five-color brand palette with decoration. Use the documented colors for feedback and permanent deletion in their assigned components.
- **Don't** redraw, recolor, crop, distort or regenerate any brand mark, including with AI (the earlier regenerated transparent seal was removed for this reason).
- **Don't** put the horizontal logo on Café or Terracota, or put buttons and small text on a Terracota fill.
- **Don't** combine a giant dog, the seal and text in the same panel.
- **Don't** call the store a pet shop, or write “Tudo para o seu pet em um só lugar” or “Mimos fofinhos para seu doguinho.” The brand is _seleção com critério_.
- **Don't** turn the pillars or contact options into decorative cards.
- **Don't** display the phone number in the interface or the storefront image.
- **Don't** replace the silver-gray Weimaraner with a golden or caramel Labrador.
- **Don't** add a feed, prices, a product catalog or checkout to the institutional home.

### Empty listings and searches

`EmptyState` centers a compact illustration and message below the page header
and existing listing controls. Its fixed transparent landscape shows the female
Weimaraner pointing amid grass, three birds, hills, sun, clouds, stones and a path.
The default title is "Por aqui, ainda nada."; the default description is
"Os registros cadastrados vão aparecer aqui.". `title`, `description` and
caller-owned `children` may be customized; an empty description omits its paragraph.

`EmptySearch` handles queries and filters with no matches. Its transparent
Weimaraner-and-empty-boxes image has no Areia panel or other background square.
Defaults: "Nenhum resultado por aqui." and "Não encontramos resultados. Tente
outro termo ou ajuste os filtros.". Recovery controls are caller-owned children.
The caller preserves real search, filtering, pagination and permission behavior.

Both use Karvest headings at 23–24px, Montserrat descriptions at 14px, Café text
and the inherited surface. They default to h2 below PageHeader; headingLevel=1
supports a standalone page such as pending approval. Arbitrary children, including
paragraphs and forms, remain supported. Actions stack in narrow containers and
wrap into a row from 600px of container width. The empty-list image is contained
at up to 330×220px, growing to 360×240px from that breakpoint. EmptySearch starts
with a 250×175px image above the copy, then uses a 240px image column beside it.
No viewport-height takeover, clipping, background panel or decorative motion.

Create actions belong in PageHeader. Loading and errors keep their existing
feedback. A positive total with an empty page uses neutral pagination copy and
a first-page action, rather than claiming that no records exist. Storybook lists
both under Feedback. See [Listing empty states](docs/designs/20261212152736-listing-empty-states/design.md).
