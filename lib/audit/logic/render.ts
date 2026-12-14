import { formatPrice } from '@/lib/catalog/logic/numbers';
import {
  movementKind,
  reasonLabel,
  unitsText,
} from '@/lib/inventory/logic/reasons';
import { permissionLabel } from '@/lib/permissions/logic/check';

import { auditCatalog, type AuditAction } from './actions';

const REMOVED = 'Usuário removido';

function person(name: string | null | undefined): string {
  const trimmed = name?.trim() ?? '';
  return trimmed || REMOVED;
}

function label(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function permissionList(value: unknown): string {
  if (!Array.isArray(value)) return '';
  return value
    .filter((key): key is string => typeof key === 'string')
    .map((key) => `'${permissionLabel(key)}'`)
    .join(', ');
}

function permissionChanges(metadata: Record<string, unknown>): string {
  const added = permissionList(metadata.added);
  const removed = permissionList(metadata.removed);
  const parts = [
    added ? `concedeu ${added}` : '',
    removed ? `removeu ${removed}` : '',
  ].filter(Boolean);
  return parts.length > 0
    ? `alterou as permissões de um papel: ${parts.join('; ')}`
    : 'alterou as permissões de um papel';
}

function cents(value: unknown): string {
  return typeof value === 'number' ? formatPrice(value) : '';
}

function movement(metadata: Record<string, unknown>): string {
  const { quantity, reason } = metadata;
  if (typeof quantity !== 'number') return 'registrou um movimento de estoque';
  const kind = movementKind(quantity) === 'entry' ? 'entrada' : 'saída';
  return `registrou uma ${kind} de ${unitsText(Math.abs(quantity))} no estoque: ${reasonLabel(label(reason))}`;
}

function purchaseUnits(metadata: Record<string, unknown>): string {
  return typeof metadata.unit_count === 'number'
    ? ` de ${unitsText(metadata.unit_count)}`
    : '';
}

function roleLabel(value: unknown): string {
  return typeof value === 'string' && value.trim() ? value : 'sem papel';
}

/** pt-BR sentence. The person's name is joined at display time. */
export function renderAudit(
  action: AuditAction,
  metadata: Record<string, unknown>,
  names: { user?: string | null },
): string {
  const user = person(names.user);
  switch (action) {
    case 'bootstrap.claimed':
      return 'o primeiro admin foi criado';
    case 'user.registered':
      return `${user} entrou no sistema`;
    case 'user.terms_accepted':
      return `aceitou os termos de uso versão ${label(metadata.terms_version)}`;
    case 'user.profile_updated':
      return 'atualizou o perfil';
    case 'user.full_name_updated':
      return `alterou o nome completo de ${user}`;
    case 'user.role_changed':
      return `mudou o papel de ${user} de '${roleLabel(metadata.from_role_name)}' para '${roleLabel(metadata.to_role_name)}'`;
    case 'user.disabled':
      return `desabilitou ${user}`;
    case 'user.enabled':
      return `habilitou ${user}`;
    case 'user.deleted':
      return 'excluiu um usuário';
    case 'user.anonymized':
      return 'anonimizou um usuário';
    case 'invitation.created':
      return 'criou um convite';
    case 'invitation.canceled':
      return 'cancelou um convite';
    case 'role.created':
      return `criou o papel '${label(metadata.name)}'`;
    case 'role.renamed':
      return `renomeou o papel '${label(metadata.previous_name)}' para '${label(metadata.name)}'`;
    case 'role.permissions_changed':
      return permissionChanges(metadata);
    case 'role.deleted':
      return `excluiu o papel '${label(metadata.name)}'`;
    case 'catalog.product_created':
      return 'criou um produto';
    case 'catalog.product_duplicated':
      return 'duplicou um produto';
    case 'catalog.product_updated':
      return 'alterou um produto';
    case 'catalog.product_status_changed':
      return metadata.to === 'archived'
        ? 'arquivou um produto'
        : metadata.from === 'archived'
          ? 'restaurou um produto'
          : 'ativou um produto';
    case 'catalog.product_deleted':
      return 'excluiu um rascunho de produto';
    case 'catalog.variant_saved':
      return 'salvou uma variante de um produto';
    case 'catalog.variant_price_changed':
      return `mudou o preço de uma variante de ${cents(metadata.from_cents)} para ${cents(metadata.to_cents)}`;
    case 'catalog.variant_deactivated':
      return 'desativou uma variante de um produto';
    case 'catalog.variant_removed':
      return 'excluiu uma variante de um produto';
    case 'catalog.image_added':
      return 'adicionou uma imagem a um produto';
    case 'catalog.image_updated':
      return 'alterou uma imagem de um produto';
    case 'catalog.image_removed':
      return 'removeu uma imagem de um produto';
    case 'catalog.kit_component_saved':
      return 'salvou um componente de um kit';
    case 'catalog.kit_component_removed':
      return 'removeu um componente de um kit';
    case 'catalog.category_saved':
      return 'salvou uma categoria';
    case 'catalog.category_deleted':
      return 'excluiu uma categoria';
    case 'catalog.brand_saved':
      return 'salvou uma marca';
    case 'catalog.brand_deleted':
      return 'excluiu uma marca';
    case 'inventory.movement_recorded':
      return movement(metadata);
    case 'inventory.movement_reversed':
      return 'estornou um movimento de estoque';
    case 'purchasing.purchase_created':
      return 'criou um rascunho de compra';
    case 'purchasing.purchase_updated':
      return 'alterou um rascunho de compra';
    case 'purchasing.purchase_deleted':
      return 'excluiu um rascunho de compra';
    case 'purchasing.purchase_duplicated':
      return 'duplicou uma compra';
    case 'purchasing.purchase_received':
      return `recebeu uma compra${purchaseUnits(metadata)}`;
    case 'purchasing.purchase_cancelled':
      return `cancelou uma compra recebida${purchaseUnits(metadata)}`;
    case 'purchasing.supplier_saved':
      return 'salvou um fornecedor';
    case 'purchasing.supplier_deleted':
      return 'excluiu um fornecedor';
  }
}

export function renderKnownAudit(
  action: string,
  metadata: Record<string, unknown>,
  names: { user?: string | null },
): string {
  if (!(action in auditCatalog)) return 'registrou um evento';
  return renderAudit(action as AuditAction, metadata, names);
}

export function shownPerson(
  person: {
    displayName: string | null;
    fullName: string | null;
    anonymizedAt: string | null;
  } | null,
): string {
  if (!person || person.anonymizedAt) return REMOVED;
  const name = person.displayName?.trim() || person.fullName?.trim() || '';
  return name || REMOVED;
}
