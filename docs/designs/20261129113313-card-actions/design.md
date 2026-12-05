# Card action menu

Status: Approved

## Purpose

The shared Card supports optional selection but has no compact action menu.
Add an optional menu beside the selection checkbox and document its use in Storybook.

## Goals and non-goals

The fixed requirements are:

> No card, coloque um botão do lado da opção de seleção com um ícone dos três pontos (um em cima do outro), que ao clicar nele abre um menu. Os itens desse menu entram com ícone e texto, podendo sendo clicáveis, com `onClick` ou link para outra página.
> Documente isso no storybook. Documente o ícone também no stories do Icon.

This change provides the shared Card capability and examples. It does not assign business actions to existing records or change their authorization.

## Card behavior

Add optional `actions` to Card. Each entry has a stable key, a text label, an icon from the existing Icon catalog, and exactly one of an `onClick` callback or an `href` destination. Use a TypeScript union to exclude entries with both or neither behavior. Support an optional disabled state for either kind of entry.

Omitted or empty actions leave the trigger absent. Actions work with or without selection. Keep the title and leading content on the left, with an end-aligned control group containing the optional checkbox followed by the action trigger. Neither control toggles the other or follows the title link.

The trigger uses IconButton with the borderless `secondary` variant at its normal 44px target size, with the accessible name “Ações de <title>”. Add `more-vertical` to Icon with three vertically stacked dots in currentColor. Keep it decorative like the other icons.

Click, Enter or Space opens the menu. Arrow keys navigate entries, disabled items cannot activate, Escape dismisses and returns focus to the trigger, and clicking outside dismisses. Selecting an enabled item closes the menu. A callback runs once; a link retains native link navigation and modified-click behavior.

Use Base UI Menu for semantics, focus and dismissal, following its [agent index](https://base-ui.com/llms.txt) and [Menu documentation](https://base-ui.com/react/components/menu.md). Render link items with Next Link through Base UI composition, without nesting interactive elements. Adapt the existing IconButton to composition only if the current forwarding contract requires it.

## Appearance and responsive behavior

Follow [DESIGN.md](../../../DESIGN.md) for colors, type, radii and focus indicators. Use an Off-white popup with Café text and icons, an Argila border and the existing menu radius. Highlight focused items visibly using brand colors.

Position the popup below the trigger, aligned to its end, in a portal above the card. Keep collision handling and viewport padding so narrow viewports and grid edges remain usable. Long titles and item labels wrap without displacing controls or overflowing the viewport. Use at least 44px targets for items. No authored opening movement is needed.

## Data flow

1. The caller provides display metadata and permitted actions.
2. Card renders record content and a small client menu island when actions exist.
3. Base UI manages transient menu state locally. Activating an entry invokes its callback or follows its link.
4. Existing server handlers remain responsible for validation and authorization. The UI introduces no request or persistence of its own.

## Decisions

- Use an optional typed action list instead of arbitrary menu markup so icon, label and behavior remain consistent.
- Keep the interactive menu in a Card-local client module instead of marking the whole Card as a client component. Existing callback consumers already require a client boundary; server callers can provide serializable link actions.
- Keep menu code local to Card instead of creating a generic shared menu without a second consumer.
- Add the icon to the existing Icon catalog instead of adding an icon package.

## Risks

- Portals can escape card-scoped selectors. Style popup and items with explicit CSS module classes.
- Narrow cards can squeeze the title. Keep controls nonshrinking and allow text to wrap; verify long content on mobile.
- Composition can break link or trigger behavior. Verify focus restoration, native anchor semantics and keyboard activation in browser story tests.

## Components

Extend [Card](../../../components/card/card.tsx), its CSS, tests and stories. Reuse Checkbox, IconButton and Icon. Place the client action-menu implementation in `components/card/`; its states are exercised by the public Card stories. Extend [Icon stories](../../../components/icon/icon.stories.tsx) with a dedicated vertical-dots example and the appropriate gallery entry.

## Privacy

No new personal data is read or stored. Storybook uses fictional records. No inventory change is required.

## Integration and verification

1. Read the relevant bundled Next.js guide before implementing Link composition. Verify current components using Storybook docs.
2. Add the icon, menu island and Card integration before extending the stories. Document the action item contract and examples containing both callback and link entries.
3. Cover absent and empty actions, callback invocation and closure, link href and semantics, disabled entries, selection independence, Escape and focus restoration in unit tests and browser stories.
4. Add closed, open, keyboard-focus, disabled-item, actions-without-selection, and mobile long-content Card stories. Keep an open menu after the open story play function so axe scans that state. Demonstrate a callback visibly changing local story content, and assert navigation with deterministic Storybook routing or native link checks.
5. Run the related stories with Storybook MCP test-run and obtain previews. Run typecheck, lint, format:check, knip and npm test, then refresh Graphify after source changes. No production page behavior changes require new E2E routes in this scope.
