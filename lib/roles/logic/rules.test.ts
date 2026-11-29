import { describe, expect, it } from 'vitest';

import {
  canDeleteRole,
  canRenameRole,
  roleFormRefusal,
  ROLE_IN_USE_MESSAGE,
  roleName,
  ROLE_NAME_MAX,
  roleUserCountText,
  sameRoleName,
} from './rules';

describe('role rules', () => {
  it('normalizes a short name and rejects a blank or long one', () => {
    expect(roleName('  Caixa   loja ')).toBe('Caixa loja');
    expect(roleName('   ')).toBeNull();
    expect(roleName('a'.repeat(ROLE_NAME_MAX + 1))).toBeNull();
    expect(sameRoleName('Caixa', 'caixa')).toBe(true);
    expect(sameRoleName('Caixa', 'Loja')).toBe(false);
  });

  it('protects the system role and a role that still has users', () => {
    expect(canRenameRole({ isSystem: false })).toBe(true);
    expect(canRenameRole({ isSystem: true })).toBe(false);
    expect(canDeleteRole({ isSystem: false, userCount: 0 })).toBe(true);
    expect(canDeleteRole({ isSystem: false, userCount: 1 })).toBe(false);
    expect(canDeleteRole({ isSystem: true, userCount: 0 })).toBe(false);
  });
});

describe('roleUserCountText', () => {
  it('counts users in Portuguese', () => {
    expect(roleUserCountText(0)).toBe('Nenhum usuário');
    expect(roleUserCountText(1)).toBe('1 usuário');
    expect(roleUserCountText(3)).toBe('3 usuários');
  });
});

describe('roleFormRefusal', () => {
  it('puts name problems on the field', () => {
    expect(roleFormRefusal({ reason: 'taken', message: 'Já existe.' })).toEqual(
      { ok: false, nameError: 'Já existe.' },
    );
    expect(
      roleFormRefusal({ reason: 'invalid_name', message: 'Informe.' }),
    ).toEqual({ ok: false, nameError: 'Informe.' });
  });

  it('keeps other refusals on the form', () => {
    expect(
      roleFormRefusal({ reason: 'in_use', message: ROLE_IN_USE_MESSAGE }),
    ).toEqual({ ok: false, message: ROLE_IN_USE_MESSAGE });
  });
});
