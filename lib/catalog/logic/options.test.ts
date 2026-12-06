import { describe, expect, it } from 'vitest';

import { checkOptions, isSizeOption, maxOptions } from './options';

const SIZE = 'a1d40000-0000-4000-8000-000000000001';
const COLOR = 'a1d40000-0000-4000-8000-000000000002';

describe('options', () => {
  it('limits food and well-being to two options', () => {
    expect(maxOptions('alimento')).toBe(2);
    expect(maxOptions('bem-estar')).toBe(2);
    expect(maxOptions('vestivel')).toBe(3);
    expect(isSizeOption(' tamanho ')).toBe(true);
    expect(isSizeOption('Cor')).toBe(false);
  });

  it('accepts tidy names', () => {
    expect(
      checkOptions(
        'vestivel',
        [{ id: SIZE, name: 'Tamanho' }],
        [
          { id: SIZE, name: ' Tamanho ' },
          { id: null, name: 'Cor' },
        ],
        new Set([SIZE]),
      ),
    ).toEqual({
      ok: true,
      options: [
        { id: SIZE, name: 'Tamanho' },
        { id: null, name: 'Cor' },
      ],
    });
  });

  it('refuses empty, repeated, flavor, other label options and unknown ids', () => {
    expect(
      checkOptions(
        'alimento',
        [],
        [
          { id: null, name: '' },
          { id: null, name: 'Sabor' },
          { id: null, name: 'Cor' },
        ],
        new Set(),
      ),
    ).toEqual({
      ok: false,
      errors: {
        options: 'Use até 2 opções para este tipo.',
        'options.0': 'Informe um nome de até 40 caracteres.',
        'options.1':
          'Cada sabor é outro produto, porque o rótulo muda. Use Tamanho ou Embalagem.',
        'options.2': 'Neste tipo, as opções são só Tamanho e Embalagem.',
      },
    });
    expect(
      checkOptions(
        'brinquedo',
        [],
        [
          { id: null, name: 'Cor' },
          { id: null, name: 'cor' },
          { id: COLOR, name: 'Tamanho' },
        ],
        new Set(),
      ),
    ).toEqual({
      ok: false,
      errors: {
        'options.1': 'Esta opção já existe.',
        'options.2': 'Opção não encontrada. Recarregue a página.',
      },
    });
  });

  it('refuses removing an option the variants use', () => {
    expect(
      checkOptions(
        'brinquedo',
        [
          { id: SIZE, name: 'Tamanho' },
          { id: COLOR, name: 'Cor' },
        ],
        [],
        new Set([COLOR]),
      ),
    ).toEqual({
      ok: false,
      errors: {
        options:
          'A opção Cor está em uso pelas variantes. Exclua ou altere as variantes antes.',
      },
    });
  });
});
