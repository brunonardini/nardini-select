import { describe, expect, it } from 'vitest';

import { opensAdminPage } from './admin-address';

describe('opensAdminPage', () => {
  it.each([
    '/admin',
    '/admin?aba=1',
    '/admin#conteudo',
    '/admin/',
    '/admin/catalogo',
    '/admin/catalogo?pagina=2#lista',
    '/admin/apiario',
  ])('accepts %s', (href) => {
    expect(opensAdminPage({ href })).toBe(true);
  });

  it.each([
    '/',
    '/administrador',
    '/contato/whatsapp',
    '/admin/api',
    '/admin/api/usuarios',
    '/admin/../contato/whatsapp',
    '#lista',
    'catalogo',
    '',
    '//admin/catalogo',
    '//',
    'https://example.com/admin',
  ])('rejects %s', (href) => {
    expect(opensAdminPage({ href })).toBe(false);
  });

  it('rejects links that open elsewhere or download', () => {
    const href = '/admin/termos';
    expect(opensAdminPage({ href, target: '_blank' })).toBe(false);
    expect(opensAdminPage({ href, download: true })).toBe(false);
    expect(opensAdminPage({ href, download: '' })).toBe(false);
    expect(opensAdminPage({ href, download: false })).toBe(true);
  });
});
