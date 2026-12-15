import { act, render, screen } from '@testing-library/react';
import { use } from 'react';
import { expect, it } from 'vitest';

import { PageContent } from './page-content';

function Data({ load }: { load: Promise<string> }) {
  return <p>{use(load)}</p>;
}

it('shows the placeholder until the data arrives', async () => {
  let arrive: (value: string) => void = () => {};
  const load = new Promise<string>((resolve) => {
    arrive = resolve;
  });
  // Inside act, React retries the suspended content once the data arrives.
  await act(async () => {
    render(
      <PageContent fallback={<p>Carregando…</p>}>
        <Data load={load} />
      </PageContent>,
    );
  });
  expect(screen.getByText('Carregando…')).toBeInTheDocument();

  await act(async () => arrive('Marcas'));
  expect(await screen.findByText('Marcas')).toBeInTheDocument();
  expect(screen.queryByText('Carregando…')).not.toBeInTheDocument();
});
