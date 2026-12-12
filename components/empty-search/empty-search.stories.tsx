import preview from '../../.storybook/preview';
import { expect, fn } from 'storybook/test';
import { Button } from '../button/button';
import { PageHeader } from '../page-header/page-header';
import { EmptySearch } from './empty-search';

const recover = fn();
const meta = preview.meta({
  title: 'Feedback/EmptySearch',
  component: EmptySearch,
  parameters: {
    docs: {
      description: {
        component:
          'Embedded listing feedback with a decorative transparent female Weimaraner. Optional title, description and caller-owned children. Uses h2 below PageHeader; headingLevel=1 supports standalone pages. An empty description hides the paragraph. Sizes from its container, with no viewport takeover or image panel.',
      },
    },
  },
  decorators: [
    (Story) => (
      <div style={{ width: '100%', maxWidth: 1040, margin: 'auto' }}>
        <PageHeader title="Categorias" />
        <Story />
      </div>
    ),
  ],
});

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('heading', {
        level: 2,
        name: 'Nenhum resultado por aqui.',
      }),
    ).toBeVisible();
    await expect(
      canvas.getByText(
        'Não encontramos resultados. Tente outro termo ou ajuste os filtros.',
      ),
    ).toBeVisible();
  },
});
export const CustomCopy = meta.story({
  args: {
    title: 'Nenhuma categoria por aqui.',
    description: 'As categorias ajudam a organizar o menu da loja.',
  },
});
export const WithoutDescription = meta.story({ args: { description: '' } });
export const WithActions = meta.story({
  args: {
    children: (
      <>
        <Button onClick={recover}>Tentar outra vez</Button>
        <Button variant="outline" onClick={recover}>
          Limpar filtros
        </Button>
      </>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole('button', { name: 'Limpar filtros' });
    button.focus();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(recover).toHaveBeenCalled();
  },
});
export const DisabledAction = meta.story({
  args: { children: <Button disabled>Limpar filtros</Button> },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'Limpar filtros' }),
    ).toBeDisabled();
  },
});
export const LongCopy = meta.story({
  args: {
    title: 'Ainda não encontramos registros para mostrar nesta listagem.',
    description:
      'Confira os critérios e as informações disponíveis. Os registros aparecem neste espaço quando estiverem disponíveis, mantendo o título, os filtros e as outras ações da página acessíveis acima.',
  },
});
export const NarrowContainer = meta.story({
  ...WithActions.input,
  decorators: [
    (Story) => (
      <div style={{ width: 320, maxWidth: '100%', margin: 'auto' }}>
        <Story />
      </div>
    ),
  ],
});
export const Standalone = meta.story({
  args: {
    headingLevel: 1,
    title: 'Cadastro em aprovação',
    description: '',
    children: <p>Um administrador ainda precisa aprovar o seu acesso.</p>,
  },
  decorators: [],
});
export const Mobile = meta.story({
  ...WithActions.input,
  globals: { viewport: { value: 'mobile', isRotated: false } },
});
export const Tablet = meta.story({
  ...WithActions.input,
  parameters: {
    viewport: {
      options: {
        tablet: {
          name: 'Tablet (834×1194)',
          styles: { width: '834px', height: '1194px' },
          type: 'tablet',
        },
      },
    },
  },
  globals: { viewport: { value: 'tablet', isRotated: false } },
});
export const Desktop = meta.story({
  ...WithActions.input,
  globals: { viewport: { value: 'desktop', isRotated: false } },
});
