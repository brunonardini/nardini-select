import preview from '../../.storybook/preview';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { Avatar } from '@/components/avatar/avatar';
import { StatusText } from '@/components/status-text/status-text';

import { Card, CardPlaceholder, type CardAction, type CardFact } from './card';

const facts: CardFact[] = [
  { key: 'role', label: 'Estoque', value: <StatusText state="Ativo" /> },
  { key: 'access', label: 'Último acesso', value: '20/11/2026' },
];

function List({ children }: { children: ReactNode }) {
  return (
    <ul style={{ maxWidth: 360, margin: 0, padding: 0, listStyle: 'none' }}>
      {children}
    </ul>
  );
}

const meta = preview.meta({
  title: 'Data Display/Card',
  component: Card,
  args: {
    title: 'Ana Souza',
    href: '/admin/usuarios/ana',
    leading: <Avatar name="Ana Souza" />,
    description: 'ana.souza@exemplo.com',
    facts,
  },
  argTypes: {
    actions: {
      description:
        'Optional menu entries. Each item needs a stable key, label, Icon name and exactly one of onClick or href. Set disabled to prevent activation. Empty arrays hide the trigger.',
      table: {
        type: {
          summary: 'readonly CardAction[]',
          detail:
            "type CardAction = { key: string; label: string; icon: ComponentProps<typeof Icon>['name']; disabled?: boolean } & ({ onClick: () => void; href?: never } | { href: string; onClick?: never });",
        },
        defaultValue: { summary: 'undefined' },
      },
    },
  },
  decorators: [
    (Story) => (
      <List>
        <Story />
      </List>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'One record in a listing. The title can link to the record. Facts sit below an Argila rule. A selection checkbox appears only when the grid wires onSelectedChange. Optional actions add a vertical-dots menu beside selection, or on their own. Each CardAction requires key, label, an Icon name in icon, and exactly one of onClick or href; disabled is optional. Omitted or empty actions hide the trigger. Callbacks must be supplied from a client component; link-only actions can be supplied by a Server Component. The menu supports keyboard navigation, Escape and outside dismissal.',
      },
    },
  },
});

export const Person = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('link', { name: 'Ana Souza' }),
    ).toHaveAttribute('href', '/admin/usuarios/ana');
    await expect(canvas.getByText('ana.souza@exemplo.com')).toBeVisible();
    await expect(canvas.getByText('Estoque')).toBeVisible();
    await expect(canvas.getByText('Ativo')).toBeVisible();
  },
});

export const WithoutEmail = meta.story({
  args: {
    title: 'Usuário removido',
    href: '/admin/usuarios/removido',
    leading: <Avatar name={null} />,
    description: undefined,
    facts: [
      {
        key: 'role',
        label: 'Sem papel',
        value: <StatusText state="Anonimizado" />,
      },
      { key: 'access', label: 'Último acesso', value: 'Sem registro' },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Sem papel')).toBeVisible();
    await expect(canvas.getByText('Sem registro')).toBeVisible();
    await expect(canvas.queryByText(/@/)).toBeNull();
  },
});

export const LongContent = meta.story({
  args: {
    title: 'Maria Helena do Carmo Albuquerque de Souza',
    description: 'maria.helena.do.carmo.albuquerque.de.souza@exemplo.com',
    facts: [
      {
        key: 'role',
        label: 'Termos desatualizados',
        value: <StatusText state="Termos desatualizados" />,
      },
      { key: 'access', label: 'Último acesso', value: 'Sem registro' },
    ],
  },
});

function SelectableCard() {
  const [selected, setSelected] = useState(false);
  return (
    <Card
      title="Ana Souza"
      href="/admin/usuarios/ana"
      leading={<Avatar name="Ana Souza" />}
      description="ana.souza@exemplo.com"
      facts={facts}
      selected={selected}
      onSelectedChange={setSelected}
    />
  );
}

export const Selectable = meta.story({
  render: () => <SelectableCard />,
  play: async ({ canvasElement }) => {
    const checkbox = within(canvasElement).getByRole('checkbox', {
      name: 'Selecionar Ana Souza',
    });
    await userEvent.click(checkbox);
    await expect(checkbox).toBeChecked();
    await expect(checkbox.closest('li')).toHaveAttribute('data-selected');
  },
});

export const Placeholder = meta.story({
  render: () => <CardPlaceholder />,
  decorators: [
    (Story) => (
      <ul
        aria-hidden="true"
        style={{ margin: 0, padding: 0, listStyle: 'none' }}
      >
        <Story />
      </ul>
    ),
  ],
});

const profileAction: CardAction = {
  key: 'profile',
  label: 'Ver perfil',
  icon: 'profile',
  href: '/admin/usuarios/ana',
};

function ActionExample(args: ComponentProps<typeof Card>) {
  const [selected, setSelected] = useState(false);
  const [description, setDescription] = useState(args.description);
  return (
    <Card
      {...args}
      description={description}
      selected={selected}
      onSelectedChange={setSelected}
      actions={
        args.actions ?? [
          profileAction,
          {
            key: 'history',
            label: 'Ver histórico',
            icon: 'history',
            onClick: () => setDescription('Histórico solicitado.'),
          },
        ]
      }
    />
  );
}

/** Selection followed by the menu trigger. No menu is rendered until opened. */
export const ActionsClosed = meta.story({
  render: (args) => <ActionExample {...args} />,
  parameters: {
    docs: {
      source: {
        code: `function Example() {
  const [selected, setSelected] = useState(false);
  const [description, setDescription] = useState('ana.souza@exemplo.com');

  return (
    <ul>
      <Card
        title="Ana Souza"
        description={description}
        selected={selected}
        onSelectedChange={setSelected}
        actions={[
          { key: 'profile', label: 'Ver perfil', icon: 'profile', href: '/admin/usuarios/ana' },
          { key: 'history', label: 'Ver histórico', icon: 'history', onClick: () => setDescription('Histórico solicitado.') },
        ]}
      />
    </ul>
  );
}`,
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('checkbox')).not.toBeChecked();
    await expect(
      canvas.getByRole('button', { name: 'Ações de Ana Souza' }),
    ).toHaveStyle({ borderTopWidth: '0px' });
    await expect(
      canvas.getByRole('button', { name: 'Ações de Ana Souza' }),
    ).toHaveAttribute('aria-expanded', 'false');
  },
});

/** Both behaviors in one menu: a native navigation link and an onClick action. */
export const ActionsOpen = meta.story({
  ...ActionsClosed.input,
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Ações de Ana Souza' }),
    );
    const page = within(canvasElement.ownerDocument.body);
    const menu = await page.findByRole('menu', { name: 'Ações de Ana Souza' });
    const link = within(menu).getByRole('menuitem', { name: 'Ver perfil' });
    await expect(link.tagName).toBe('A');
    await expect(link).toHaveAttribute('href', '/admin/usuarios/ana');
    await expect(
      within(menu).getByRole('menuitem', { name: 'Ver histórico' }),
    ).toBeVisible();
  },
});

/** The callback updates local content and closes the menu without changing selection. */
export const ActionCallback = meta.story({
  ...ActionsClosed.input,
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole('checkbox'));
    await userEvent.click(
      canvas.getByRole('button', { name: 'Ações de Ana Souza' }),
    );
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await page.findByRole('menuitem', { name: 'Ver histórico' }),
    );
    await expect(canvas.getByText('Histórico solicitado.')).toBeVisible();
    // The menu leaves the page only after its closing transition.
    await waitFor(() =>
      expect(page.queryByRole('menu')).not.toBeInTheDocument(),
    );
    await expect(canvas.getByRole('checkbox')).toBeChecked();
  },
});

/** Space/Enter open, arrows navigate and Escape restores focus to the trigger. */
export const ActionsKeyboardFocus = meta.story({
  ...ActionsClosed.input,
  play: async ({ canvas, canvasElement }) => {
    const trigger = canvas.getByRole('button', { name: 'Ações de Ana Souza' });
    trigger.focus();
    await userEvent.keyboard(' ');
    const page = within(canvasElement.ownerDocument.body);
    await waitFor(() =>
      expect(page.getByRole('menuitem', { name: 'Ver perfil' })).toHaveFocus(),
    );
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() =>
      expect(
        page.getByRole('menuitem', { name: 'Ver histórico' }),
      ).toHaveFocus(),
    );
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
    // The menu leaves the page only after its closing transition.
    await waitFor(() =>
      expect(page.queryByRole('menu')).not.toBeInTheDocument(),
    );
    await userEvent.keyboard('{Enter}');
    await waitFor(() =>
      expect(page.getByRole('menuitem', { name: 'Ver perfil' })).toHaveFocus(),
    );
  },
});

const disabledAction = fn();

/** Disabled callbacks and destinations remain visible and cannot activate. */
export const DisabledActions = meta.story({
  args: {
    actions: [
      profileAction,
      {
        key: 'history',
        label: 'Ver histórico',
        icon: 'history',
        disabled: true,
        onClick: disabledAction,
      },
      {
        key: 'roles',
        label: 'Ver papéis',
        icon: 'roles',
        disabled: true,
        href: '/admin/papeis',
      },
    ],
  },
  beforeEach: () => {
    disabledAction.mockClear();
  },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Ações de Ana Souza' }),
    );
    const page = within(canvasElement.ownerDocument.body);
    const item = await page.findByRole('menuitem', { name: 'Ver histórico' });
    await expect(item).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(item);
    await expect(disabledAction).not.toHaveBeenCalled();
    const destination = page.getByRole('menuitem', { name: 'Ver papéis' });
    await expect(destination).toHaveAttribute('aria-disabled', 'true');
    await expect(destination).not.toHaveAttribute('href');
    await userEvent.click(destination);
    await expect(page.getByRole('menu')).toBeVisible();
  },
});

/** The action menu is independent from the optional selection control. */
export const ActionsWithoutSelection = meta.story({
  args: { actions: [profileAction] },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole('checkbox')).not.toBeInTheDocument();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Ações de Ana Souza' }),
    );
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole('menu'),
    ).toBeVisible();
  },
});

/** The popup stays inside the viewport while long titles and labels wrap. */
export const MobileActions = meta.story({
  args: {
    title: 'Maria Helena do Carmo Albuquerque de Souza',
    actions: [
      {
        ...profileAction,
        label: 'Ver o perfil completo e os dados de acesso desta pessoa',
      },
    ],
  },
  globals: { viewport: { value: 'mobile', isRotated: false } },
  render: (args) => <ActionExample {...args} />,
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: /Ações de Maria/ }),
    );
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole('menu'),
    ).toBeVisible();
  },
});
