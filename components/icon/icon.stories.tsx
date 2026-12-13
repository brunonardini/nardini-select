import type { ComponentProps } from 'react';
import { expect } from 'storybook/test';

import preview from '../../.storybook/preview';
import { Icon, iconNames } from './icon';

type IconProps = ComponentProps<typeof Icon>;
type IconUsage = Partial<Record<IconProps['name'], string>>;

const sections: IconUsage = {
  home: 'Admin home',
  catalog: 'Products',
  category: 'Categories',
  brand: 'Brands',
  stock: 'Stock balances',
  movement: 'Stock movements',
  purchase: 'Purchases',
  supplier: 'Suppliers',
  users: 'Users',
  roles: 'Roles',
  history: 'Audit log',
};

const arrows: IconUsage = {
  left: 'Back, previous page',
  right: 'Next page',
  up: 'Move up',
  down: 'Move down, jump to a section',
};

const controls: IconUsage = {
  menu: 'Open the mobile menu',
  close: 'Close a dialog, drawer or toast',
  collapse: 'Collapse the sidebar',
  chevron: 'Expand a select, group or menu',
  'more-vertical': 'Open the actions of a record',
  grip: 'Drag handle',
};

const actions: IconUsage = {
  plus: 'Add or create',
  edit: 'Edit',
  copy: 'Duplicate',
  trash: 'Delete or remove',
  undo: 'Reverse a stock movement',
  'visibility-off': 'Anonymize an account',
  search: 'Search',
  filter: 'Filter a listing',
  sort: 'Sort a listing',
  'sign-out': 'Sign out',
};

const feedback: IconUsage = {
  info: 'Information',
  check: 'Success, enable or publish',
  warning: 'Needs attention',
  error: 'Failure',
  lock: 'Blocked access, disabled or read-only',
};

const objects: IconUsage = {
  profile: 'Own profile',
  mail: 'Invitations',
  image: 'Photo, or its placeholder',
  pin: 'Store address',
};

const social: IconUsage = {
  instagram: 'Instagram contact',
  whatsapp: 'WhatsApp contact',
  google: 'Sign in with Google',
};

/** Every icon belongs to one group. The All icons story fails if one is missing. */
const groups = {
  'Admin sections': sections,
  Arrows: arrows,
  'Interface controls': controls,
  Actions: actions,
  'Feedback and status': feedback,
  'People, content and places': objects,
  'Social and sign-in': social,
};

const namesOf = (icons: IconUsage) => Object.keys(icons) as IconProps['name'][];

function IconGallery({
  icons,
  ...args
}: Omit<IconProps, 'name'> & { icons: IconUsage }) {
  return (
    <ul
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
        gap: 24,
        width: '100%',
        margin: 0,
        padding: 0,
        listStyle: 'none',
      }}
    >
      {namesOf(icons).map((name) => (
        <li
          key={name}
          style={{
            display: 'grid',
            justifyItems: 'center',
            alignContent: 'start',
            gap: 6,
            textAlign: 'center',
          }}
        >
          <Icon {...args} name={name} />
          <code translate="no">{name}</code>
          <span style={{ fontSize: 13, lineHeight: 1.4 }}>{icons[name]}</span>
        </li>
      ))}
    </ul>
  );
}

const meta = preview.meta({
  title: 'Foundations/Icon',
  component: Icon,
  args: { name: 'pin', width: 32, height: 32 },
  argTypes: {
    name: { control: 'select', options: [...iconNames] },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Icons drawn in currentColor, grouped by purpose, each with its current use. They are decorative (aria-hidden): give the surrounding link or button its own text. Marks that belong to a single component stay with it: the loading paws in Button, and the check and bar in Checkbox.',
      },
    },
  },
});

/** One icon. Choose its name in the controls. */
export const Playground = meta.story();

/** Every icon by group. Left out of the docs page, which shows each group below. */
export const AllIcons = meta.story({
  name: 'All icons',
  tags: ['!autodocs'],
  argTypes: { name: { control: false } },
  render: (args) => (
    <div style={{ display: 'grid', gap: 40 }}>
      {Object.entries(groups).map(([title, icons]) => (
        <section key={title}>
          <h2 style={{ fontSize: 24, marginBottom: 20 }}>{title}</h2>
          <IconGallery {...args} icons={icons} />
        </section>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    // Each icon appears once, so a new icon must join a group.
    const grouped = Object.values(groups).flatMap(namesOf);
    await expect(grouped.toSorted()).toEqual([...iconNames].toSorted());
    await expect(canvas.getAllByRole('listitem')).toHaveLength(
      iconNames.length,
    );
  },
});

/** Destinations of the admin navigation, also used by the buttons that create those records. */
export const AdminSections = meta.story({
  argTypes: { name: { control: false } },
  render: (args) => <IconGallery {...args} icons={sections} />,
});

/** Directions, with the same size and stroke. */
export const Arrows = meta.story({
  argTypes: { name: { control: false } },
  render: (args) => <IconGallery {...args} icons={arrows} />,
});

/** Parts of the interface itself. The control supplies the accessible name. */
export const InterfaceControls = meta.story({
  argTypes: { name: { control: false } },
  render: (args) => <IconGallery {...args} icons={controls} />,
});

/** What a button or menu entry does. The control text carries the meaning. */
export const Actions = meta.story({
  argTypes: { name: { control: false } },
  render: (args) => <IconGallery {...args} icons={actions} />,
});

/** Outcomes and states, as in Alert, Toast and form fields. */
export const FeedbackAndStatus = meta.story({
  argTypes: { name: { control: false } },
  render: (args) => <IconGallery {...args} icons={feedback} />,
});

/** What a piece of content is about. */
export const PeopleContentAndPlaces = meta.story({
  argTypes: { name: { control: false } },
  render: (args) => <IconGallery {...args} icons={objects} />,
});

/** Monochrome marks of external services, with the same dimensions. */
export const SocialAndSignIn = meta.story({
  name: 'Social and sign-in',
  argTypes: { name: { control: false } },
  render: (args) => <IconGallery {...args} icons={social} />,
});

/** Terracota icons and Off-white labels on the Café surface. */
export const OnCafe = meta.story({
  ...SocialAndSignIn.input,
  name: 'On Café',
  args: { width: 44, height: 44, color: 'var(--terracota)' },
  decorators: [
    (Story) => (
      <div
        style={{
          background: 'var(--cafe)',
          color: 'var(--off-white)',
          padding: 24,
        }}
      >
        <Story />
      </div>
    ),
  ],
});
