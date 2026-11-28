export const ROLE_NAME_MAX = 40;

export const ROLE_NAME_MESSAGE = 'Informe um nome de até 40 caracteres.';
export const ROLE_SYSTEM_MESSAGE = 'O papel admin não pode ser alterado.';
export const ROLE_IN_USE_MESSAGE = 'Este papel ainda tem usuários.';
export const ROLE_TAKEN_MESSAGE = 'Já existe um papel com esse nome.';

export function roleName(value: string): string | null {
  const name = value.trim().replace(/\s+/g, ' ');
  if (!name || name.length > ROLE_NAME_MAX) return null;
  return name;
}

export function sameRoleName(left: string, right: string): boolean {
  return left.toLowerCase() === right.toLowerCase();
}

export function canRenameRole(role: { isSystem: boolean }): boolean {
  return !role.isSystem;
}

export function canDeleteRole(role: {
  isSystem: boolean;
  userCount: number;
}): boolean {
  return !role.isSystem && role.userCount === 0;
}

export function roleUserCountText(count: number): string {
  if (count === 0) return 'Nenhum usuário';
  return count === 1 ? '1 usuário' : `${count} usuários`;
}

export type RoleFormResult =
  | { ok: true; name: string }
  | { ok: false; nameError?: string; message?: string };

/** Places a refused save on the name field, or on the whole form. */
export function roleFormRefusal(result: {
  reason: string;
  message: string;
}): RoleFormResult {
  if (result.reason === 'invalid_name' || result.reason === 'taken') {
    return { ok: false, nameError: result.message };
  }
  return { ok: false, message: result.message };
}
