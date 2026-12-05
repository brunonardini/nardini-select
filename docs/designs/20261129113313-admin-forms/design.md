# Admin forms and the user edit page

Status: Approved

## Purpose

The user detail page (`/admin/usuarios/[id]`) edits one person with two separate forms: "Nome completo" with "Salvar nome" and "Papel" with "Salvar papel". Each field saves on its own, inputs stop at 28rem, labels are 12px uppercase, and read-only data (state and dates) uses a different `dl` layout that does not line up with the fields. There is no shared standard for Admin forms.

This change sets one standard for every Admin form (grid, full-width fields, readable labels, read-only values, disabled and error states, a single save) and applies it to the user edit page first.

## Goals and non-goals

Fixed requirements:

- `TextField`, `SelectField` and other inputs fill their cell; only the form grid limits width, so responsiveness comes from the grid's columns.
- Labels are readable.
- Read-only values have one pattern and take the same space as editable inputs.
- Disabled and validation error states are defined.
- One "Salvar alterações" saves everything and returns to the listing; "Cancelar" returns to the listing without changes. No per-field save buttons.
- "Desabilitar" is not on this page (it lives in the listing card's action menu).
- Actions sit at the end of the form on every viewport; nothing is fixed to the screen.

Non-goals: unsaved-change prompts on Cancel, client-side dirty tracking, new user fields.

## Form layout

- **FormSection.** Each group of fields is a `section` with a Karvest h2 at 21px, separated by a 1px Argila rule, 28px vertical padding.
- **FormGrid.** One column below 560px of the form's own width; 12 columns from 560px (container query on the grid's container, consistent with Admin listings). Row gap 20px, column gap 24px. Each field takes `span` 12, 6 or 4 at 12 columns and always 12 at one column.
- **Page.** One centered column, max 920px, inside the existing Admin main padding. Top: back link "Usuários" (arrow-left icon) to `/admin/usuarios`, then the h1 (display name, falling back to full name, then "Usuário removido"), then the lede "Edite os dados do usuário."
- **FormActions.** After the last section, right-aligned: "Cancelar" (secondary, link) then "Salvar alterações" (primary). Below 560px of form width both share the row equally. Never sticky or fixed.

User page sections and spans:

| Section       | Field                                 | Kind                          | Span   |
| ------------- | ------------------------------------- | ----------------------------- | ------ |
| Identificação | Nome completo                         | TextField                     | 12     |
| Identificação | Nome de exibição                      | ReadOnlyField                 | 6      |
| Identificação | E-mail                                | ReadOnlyField                 | 6      |
| Acesso        | Papel                                 | SelectField                   | 6      |
| Acesso        | Estado                                | ReadOnlyField (StatusText)    | 6      |
| Histórico     | Convidado em, Cadastro, Último acesso | ReadOnlyField (LocalDateTime) | 4 each |

## Field states

- **Label.** Sentence case, Montserrat 14px (never smaller) weight 700, Café on Off-white (contrast above 10:1). Replaces the uppercase 12px label for every field; `sentenceLabel` on `TextField` becomes the only behavior and the prop is removed.
- **Editable.** Unchanged 48px control, 1.5px Café border, 8px radius, now `width: 100%`.
- **ReadOnlyField.** Same label and 48px minimum height and padding as a control. Areia at 55% fill, no border, a 16px decorative lock icon at the right in a muted Café. Not a form control and not focusable: each ReadOnlyField is its own one-item `dl` (`dt` label, `dd` value), so read-only and editable cells share one grid. Screen readers reach it in browse mode like the current `dl`. Long values wrap and the box grows. Empty values show "—". The value slot accepts rich content (StatusText, LocalDateTime).
- **Read-only vs disabled.** Read-only is data never edited on this page. Disabled is an editable field blocked for this viewer or this account; it always shows a reason line (lock icon, 13px) linked with `aria-describedby`. Disabled control: dashed Argila border, transparent fill, text at 60% Café, `cursor: not-allowed`.
- **Error.** Server-owned message. Base UI `Field.Root invalid` sets `aria-invalid`; the control gets a 2px error-rule border and error-surface fill; the label turns error-text; the message (alert icon, 13px weight 650, error-text) sits below and is linked through Base UI `Field.Error` (no `role="alert"` on the field message; the summary is the only announcement). Above the form, an `Alert` danger titled "Revise os campos antes de salvar." names the invalid fields (or the form-level refusal) and receives focus after a failed save; a row of links to each invalid field follows it. `TextField` and `SelectField` accept an `id`; the summary links target `#<id>`. When a field has both an error and a disabled reason, only the error shows (a disabled field is never validated, so this cannot happen on this page).
- **Saving.** "Salvar alterações" uses `loading` with "Salvando…"; controls are disabled through a `fieldset disabled`; "Cancelar" stays a link.

Disabled reasons on this page come from the existing refusal messages (`userChangeMessage`), computed with `decideUserChange` for each field: for example "Você não pode alterar o próprio acesso.", the last-admin message and "Um usuário anonimizado não pode ser alterado.". When no field is editable (own account role plus a blocked name, or an anonymized account), "Salvar alterações" is not rendered and "Cancelar" reads "Voltar à listagem". A disabled account follows whatever `decideUserChange` allows; no extra rule is added.

## Data flow

1. The page loads the user, roles and active-admin count with the existing guarded reads, and computes per-field permission with `viewerCanChange` plus its refusal reason.
2. The client form posts `id` and the enabled fields (`full_name`, `role_id`) to one Server Action, `saveUser`, through `useActionState`. Disabled fields are not posted; an absent field means "no change".
3. `saveUser` returns `{ ok: false, message: 'Usuário não encontrado.' }` when the id is not a UUID. Its zod schema takes optional strings for every field, so user input never makes it throw. It runs inside `withAction` (active admin, Sentry instrumentation, one transaction). If the viewer lost access, `withAction` throws as today and the error boundary shows; no new path is added.
4. A pure rule in `lib/users/logic/` validates the posted values (name via `personName`; role is `none` or an id among the listed roles) and returns field errors without touching the database.
5. A new I/O function `updateUser` in `lib/users/io/users.ts` locks the active-admin count and loads the target once, then calls `decideUserChange` for every posted change that differs from the stored value. The server, not the client, decides permission: a forged post for a blocked field is refused. If any decision refuses, nothing is written and the refusal is returned. Only when all decisions pass does it write both columns and their audit events. No exception is used for control flow.
6. Mapping: `invalid_name` → field error on `full_name` ("Informe o nome completo."); `role_missing` → field error on `role_id` ("Papel não encontrado."); every other refusal (`self`, `last_admin`, `anonymized`, `missing`) → form-level `message` shown in the summary Alert.
7. On success the action calls `revalidatePath('/admin/usuarios')` and the detail path. The client queues the notice "Alterações salvas" / "Os dados de {nome} foram atualizados." through `useNotice`, whose `ToastProvider` lives in `app/admin/layout.tsx` and stays mounted across Admin navigations, then calls `router.push('/admin/usuarios')`.
8. "Cancelar" and the back link are plain links to `/admin/usuarios`.

The result type is `{ ok: true } | { ok: false, fields: Partial<Record<'full_name' | 'role_id', string>>, message?: string }`. Values the viewer typed are kept after a failed save.

## Decisions

- **One action for the whole form, not one per field.** Separate saves forced partial states and duplicate buttons.
- **All-or-nothing by deciding before writing, not by throwing to roll back.** Throwing inside `withAction` would be recorded by Sentry as an error; best-effort saving leaves half-saved forms.
- **Toast plus client navigation, not a redirect query string.** The toast queue already lives in the Admin layout; a query flag would need parsing and cleanup on the listing.
- **Container query grid, not viewport breakpoints.** The Admin main width changes with the sidebar; listings already size from the main column.
- **ReadOnlyField as static text, not a `readonly` input.** Read-only inputs enter the tab order and look editable to screen readers.
- **Actions at the end of the form, not a fixed bar.** A fixed bar takes space from small screens.

## Risks

- Removing `sentenceLabel` and the 28rem cap changes the profile, roles and login forms. Mitigation: review their stories and E2E screenshots; give each a FormGrid where it looks stretched.
- Navigation before the toast mounts could drop it, or the listing could show stale data. Mitigation: `revalidatePath`, and E2E asserts both the toast and the new name on the listing.
- Container queries do not run in jsdom. Mitigation: grid collapse is covered by Storybook viewport stories and E2E on mobile and desktop, not unit tests.

## Components

- Reused: `Button`, `TextField`, `SelectField`, `Alert`, `StatusText`, `LocalDateTime`, `Icon`, toast `useNotice`.
- Changed: `TextField` (full width, new label, disabled reason, error style); `SelectField` gains `disabled`, `error`, `description` with the same states.
- New shared: `components/form-grid/` (`FormGrid`, `FormSection`, `FormField` span wrapper), `components/read-only-field/`, `components/form-actions/`. Second consumers: the profile and role forms.
- Page-local: `app/admin/usuarios/[id]/user-form.tsx` (client) and `saveUser` in `app/admin/usuarios/actions.ts`; `updateUser` in `lib/users/io/users.ts`; the validation and refusal-to-field mapping in `lib/users/logic/rules.ts`; `UserActions` and `saveFullName`/`saveRole`/`disableAccount` are removed once unused.

## Privacy

No new personal data. The page already shows name, display name, email, role, state and dates to administrators; the inventory entry for `/admin/usuarios/[id]` is checked and updated only to note that edits are submitted together.

## Integration and verification

1. Components with stories: TextField (FullWidth, Error, Disabled with reason), SelectField (Error, Disabled), ReadOnlyField (Default, Empty, Long, Status), FormGrid (spans at mobile/tablet/desktop), FormActions (Default, Saving, Mobile). Storybook tests with axe.
2. Unit tests: validation rules in `lib/users/logic/` at 100%; component tests for labels, `aria-invalid`, `aria-describedby`, read-only not focusable; `UserForm` field errors and pending state.
3. Page integration, then E2E: edit name and role, save, land on `/admin/usuarios` with the toast; Cancel returns with no change; empty name shows the error and summary; own account shows Papel disabled with its reason; an anonymized account shows only "Voltar à listagem". Unit tests cover the validation and mapping rules; server refusals reuse `decideUserChange`, which already has full unit coverage, so a forged post is refused by the same tested rule. No database tests exist in `lib/`, so `updateUser` is covered by E2E.
4. Update DESIGN.md (Admin forms section) and `docs/designs/20261120194937-admin-users/design.md` where it mentions the detail page.
5. Run typecheck, lint, format, Knip, unit tests with coverage, Storybook tests and E2E.

## Roles

The role pages follow the same standard.

- `/admin/papeis` is a card listing like the user listing: `PageHeader` "Papéis" with a "Novo papel" link, then one `Card` per role (name, "Papel do sistema" for admin, user count). The card menu holds "Excluir"; it is disabled for a role with users and absent for the admin role. Deleting confirms, shows "Papel excluído" and refreshes the list.
- `/admin/papeis/novo` and `/admin/papeis/[id]` use `FormPage` with one "Identificação" section: "Nome" (span 6) and, when editing, a read-only "Usuários" count (span 6). Saving ("Criar papel" or "Salvar alterações") returns to the listing with a toast; "Cancelar" returns without changes. The admin role shows the name disabled with "O papel admin não pode ser alterado." and only "Voltar à listagem".
- An invalid or duplicate name stays on the form as a field error. The duplicate check runs without letting a unique violation abort the transaction: creation uses `ON CONFLICT DO NOTHING`, and renaming looks the name up first.

## Audit log

`/admin/auditoria` follows the listing frame used for users and roles.

- `PageHeader` "Auditoria", then a `Toolbar` with `FiltersAction` ("Filtros", or "Filtros (n)" with n filters in use). The dialog "Filtrar eventos" lays Ação, Tipo, De, Até, Ator and Entidade on a `FormGrid` (span 6 each). Applying or clearing filters loads the first page; the filters stay in the address so the page can be shared and reloaded.
- Each event is a `Card` with no link (the audited record may no longer exist): actor and rendered action as the title, the local date and time as the description, and the record type as a fact.
- An invalid period shows a warning `Alert` "Período inválido". An empty result shows "Nenhum evento neste filtro." with "Limpar filtros" when filters are in use.
- Pages use the existing cursor: "Mais recentes" returns to the first page and "Próximos" continues. A total count is not shown because the cursor query does not compute one.

## Profile

`/admin/perfil` uses `FormPage` with the back link to Início and the lede "Escolha como seu nome e sua foto aparecem no Admin."

- "Identificação": "Nome de exibição" (editable, span 6) and "E-mail" as a `ReadOnlyField` (span 6). The full name is an administration field: only administrators see and edit it, on the user edit page, so the profile does not show it.
- "Foto": the avatar preview next to the native radio group "Foto exibida" ("Foto do Google" or "Sem foto"). The preview follows the choice before saving. Without a stored Google photo the first option is disabled and the group is described by "Não há uma foto do Google salva."
- One "Salvar alterações" saves both, shows "Perfil atualizado" and returns to Início; the Admin layout is revalidated so the header shows the new name and photo. "Cancelar" returns to Início without changes.
- `display_name` and `photo` refusals become field errors; anything else is a form-level message in the summary.

