import type { ReactNode } from 'react';
import { expect } from 'storybook/test';

import preview from '../../.storybook/preview';
import { Card } from '../card/card';
import { CardGrid, CardGridList } from '../card-grid/card-grid';
import { FormField, FormGrid } from '../form-grid/form-grid';
import { TextField } from '../text-field/text-field';
import { FormSkeleton, ListingSkeleton } from './page-skeleton';

/** The grids size from the main column, as in the Admin pages. */
function Column({ children }: { children: ReactNode }) {
  return <div style={{ containerType: 'inline-size' }}>{children}</div>;
}

const meta = preview.meta({
  title: 'Feedback/PageSkeleton',
  component: ListingSkeleton,
  subcomponents: { FormSkeleton },
  parameters: {
    docs: {
      description: {
        component:
          'Static placeholders for the part of an Admin page that waits for data, under its real heading. `ListingSkeleton` follows the card grid, or full-width rows; `FormSkeleton` follows the form grid. Use them as the `fallback` of `PageContent`. Assistive technology reads only “Carregando…”.',
      },
    },
  },
  decorators: [
    (Story) => (
      <Column>
        <Story />
      </Column>
    ),
  ],
});

export const Listing = meta.story({
  args: { toolbar: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Carregando…').parentElement).toHaveAttribute(
      'aria-busy',
      'true',
    );
    await expect(canvas.queryByRole('listitem')).not.toBeInTheDocument();
  },
});

export const ListingOnMobile = meta.story({
  args: { toolbar: true },
  globals: { viewport: { value: 'mobile' } },
});

/** Full-width rows, for the category tree. */
export const Rows = meta.story({ args: { layout: 'rows' } });

export const Form = meta.story({ render: () => <FormSkeleton /> });

export const FormOnMobile = meta.story({
  render: () => <FormSkeleton />,
  globals: { viewport: { value: 'mobile' } },
});

/** Each placeholder above the content that replaces it. */
export const BesideContent = meta.story({
  name: 'Beside the content',
  render: () => (
    <div style={{ display: 'grid', gap: 32 }}>
      <ListingSkeleton />
      <CardGrid>
        <CardGridList>
          {['Bifinho', 'Coleira', 'Ração'].map((title) => (
            <Card
              key={title}
              title={title}
              description="Campo Manso · Petiscos"
              facts={[
                { key: 'state', label: 'Estado', value: 'Ativo' },
                { key: 'price', label: 'Preço', value: 'R$ 29,90' },
              ]}
            />
          ))}
        </CardGridList>
      </CardGrid>
      <FormSkeleton />
      <FormGrid>
        <FormField span={6}>
          <TextField label="Nome" name="nome" />
        </FormField>
        <FormField span={6}>
          <TextField label="Documento" name="documento" />
        </FormField>
      </FormGrid>
    </div>
  ),
});
