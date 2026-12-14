import { z } from 'zod';

import { PRODUCT_FIELDS } from '@/lib/catalog/logic/changes';
import { MOVEMENT_REASON_KEYS } from '@/lib/inventory/logic/reasons';
import { permissionKeys, type PermissionKey } from '@/lib/permissions/catalog';

const uuid = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  );

const empty = z.object({}).strict();

/** Size of a purchase that moved stock. */
const counts = z
  .object({
    item_count: z.number().int().positive(),
    unit_count: z.number().int().positive(),
  })
  .strict();

const productStatus = z.enum(['draft', 'active', 'archived']);

const permissionKey = z.enum(
  permissionKeys as unknown as [PermissionKey, ...PermissionKey[]],
);

/**
 * Metadata holds ids, enums, and named labels only. Free text about a person
 * is not accepted. `admin` is stored as actor type `user` (the acting admin).
 */
export const auditCatalog = {
  'bootstrap.claimed': {
    actor: 'system',
    entity: 'user',
    version: 1,
    metadata: empty,
  },
  'user.registered': {
    actor: 'system',
    entity: 'user',
    version: 1,
    metadata: z.object({ invitation_id: uuid.nullable() }).strict(),
  },
  'user.terms_accepted': {
    actor: 'user',
    entity: 'user',
    version: 1,
    metadata: z
      .object({
        terms_version: z.string().min(1),
        privacy_notice_version: z.string().min(1),
      })
      .strict(),
  },
  'user.profile_updated': {
    actor: 'user',
    entity: 'user',
    version: 1,
    metadata: z
      .object({
        fields: z.array(z.enum(['display_name', 'photo_source'])).min(1),
      })
      .strict(),
  },
  'user.full_name_updated': {
    actor: 'admin',
    entity: 'user',
    version: 1,
    metadata: empty,
  },
  'user.role_changed': {
    actor: 'admin',
    entity: 'user',
    version: 1,
    metadata: z
      .object({
        from_role_id: uuid.nullable(),
        to_role_id: uuid.nullable(),
        from_role_name: z.string().nullable(),
        to_role_name: z.string().nullable(),
      })
      .strict(),
  },
  'user.disabled': {
    actor: 'admin',
    entity: 'user',
    version: 1,
    metadata: empty,
  },
  'user.enabled': {
    actor: 'admin',
    entity: 'user',
    version: 1,
    metadata: empty,
  },
  'user.deleted': {
    actor: 'admin',
    entity: 'user',
    version: 1,
    metadata: empty,
  },
  'user.anonymized': {
    actor: 'admin',
    entity: 'user',
    version: 1,
    metadata: empty,
  },
  'invitation.created': {
    actor: 'admin',
    entity: 'invitation',
    version: 1,
    metadata: empty,
  },
  'invitation.canceled': {
    actor: 'admin',
    entity: 'invitation',
    version: 1,
    metadata: empty,
  },
  'role.created': {
    actor: 'admin',
    entity: 'role',
    version: 1,
    metadata: z.object({ name: z.string().min(1) }).strict(),
  },
  'role.renamed': {
    actor: 'admin',
    entity: 'role',
    version: 1,
    metadata: z
      .object({
        name: z.string().min(1),
        previous_name: z.string().min(1),
      })
      .strict(),
  },
  'role.permissions_changed': {
    actor: 'admin',
    entity: 'role',
    version: 1,
    metadata: z
      .object({
        added: z.array(permissionKey),
        removed: z.array(permissionKey),
      })
      .strict()
      .refine((value) => value.added.length + value.removed.length > 0),
  },
  'role.deleted': {
    actor: 'admin',
    entity: 'role',
    version: 1,
    metadata: z.object({ name: z.string().min(1) }).strict(),
  },
  'catalog.product_created': {
    actor: 'user',
    entity: 'product',
    version: 1,
    metadata: empty,
  },
  'catalog.product_duplicated': {
    actor: 'user',
    entity: 'product',
    version: 1,
    metadata: z.object({ source_id: uuid }).strict(),
  },
  'catalog.product_updated': {
    actor: 'user',
    entity: 'product',
    version: 1,
    metadata: z
      .object({ fields: z.array(z.enum(PRODUCT_FIELDS)).min(1) })
      .strict(),
  },
  'catalog.product_status_changed': {
    actor: 'user',
    entity: 'product',
    version: 1,
    metadata: z
      .object({ from: productStatus, to: productStatus })
      .strict()
      .refine((value) => value.from !== value.to),
  },
  'catalog.product_deleted': {
    actor: 'user',
    entity: 'product',
    version: 1,
    metadata: empty,
  },
  'catalog.variant_saved': {
    actor: 'user',
    entity: 'product',
    version: 1,
    metadata: z.object({ variant_id: uuid }).strict(),
  },
  'catalog.variant_price_changed': {
    actor: 'user',
    entity: 'product',
    version: 1,
    metadata: z
      .object({
        variant_id: uuid,
        from_cents: z.number().int().positive(),
        to_cents: z.number().int().positive(),
      })
      .strict(),
  },
  'catalog.variant_deactivated': {
    actor: 'user',
    entity: 'product',
    version: 1,
    metadata: z.object({ variant_id: uuid }).strict(),
  },
  'catalog.variant_removed': {
    actor: 'user',
    entity: 'product',
    version: 1,
    metadata: z.object({ variant_id: uuid }).strict(),
  },
  'catalog.image_added': {
    actor: 'user',
    entity: 'product',
    version: 1,
    metadata: z.object({ image_id: uuid }).strict(),
  },
  'catalog.image_updated': {
    actor: 'user',
    entity: 'product',
    version: 1,
    metadata: z
      .object({
        image_id: uuid,
        fields: z
          .array(z.enum(['file', 'alt_text', 'variant', 'position']))
          .min(1),
      })
      .strict(),
  },
  'catalog.image_removed': {
    actor: 'user',
    entity: 'product',
    version: 1,
    metadata: z.object({ image_id: uuid }).strict(),
  },
  'catalog.kit_component_saved': {
    actor: 'user',
    entity: 'product',
    version: 1,
    metadata: z.object({ variant_id: uuid }).strict(),
  },
  'catalog.kit_component_removed': {
    actor: 'user',
    entity: 'product',
    version: 1,
    metadata: z.object({ variant_id: uuid }).strict(),
  },
  'catalog.category_saved': {
    actor: 'user',
    entity: 'category',
    version: 1,
    metadata: empty,
  },
  'catalog.category_deleted': {
    actor: 'user',
    entity: 'category',
    version: 1,
    metadata: empty,
  },
  'catalog.brand_saved': {
    actor: 'user',
    entity: 'brand',
    version: 1,
    metadata: empty,
  },
  'catalog.brand_deleted': {
    actor: 'user',
    entity: 'brand',
    version: 1,
    metadata: empty,
  },
  'inventory.movement_recorded': {
    actor: 'user',
    entity: 'variant',
    version: 1,
    metadata: z
      .object({
        movement_id: uuid,
        quantity: z
          .number()
          .int()
          .refine((value) => value !== 0),
        reason: z.enum(MOVEMENT_REASON_KEYS),
      })
      .strict(),
  },
  'inventory.movement_reversed': {
    actor: 'user',
    entity: 'variant',
    version: 1,
    metadata: z
      .object({ movement_id: uuid, reversed_movement_id: uuid })
      .strict(),
  },
  'purchasing.purchase_created': {
    actor: 'user',
    entity: 'purchase',
    version: 1,
    metadata: empty,
  },
  'purchasing.purchase_updated': {
    actor: 'user',
    entity: 'purchase',
    version: 1,
    metadata: empty,
  },
  'purchasing.purchase_deleted': {
    actor: 'user',
    entity: 'purchase',
    version: 1,
    metadata: empty,
  },
  'purchasing.purchase_duplicated': {
    actor: 'user',
    entity: 'purchase',
    version: 1,
    metadata: z.object({ source_id: uuid }).strict(),
  },
  'purchasing.purchase_received': {
    actor: 'user',
    entity: 'purchase',
    version: 1,
    metadata: counts,
  },
  'purchasing.purchase_cancelled': {
    actor: 'user',
    entity: 'purchase',
    version: 1,
    metadata: counts,
  },
  'purchasing.supplier_saved': {
    actor: 'user',
    entity: 'supplier',
    version: 1,
    metadata: empty,
  },
  'purchasing.supplier_deleted': {
    actor: 'user',
    entity: 'supplier',
    version: 1,
    metadata: empty,
  },
} as const;

export type AuditAction = keyof typeof auditCatalog;

export type AuditActor = (typeof auditCatalog)[AuditAction]['actor'];

export function storedActorType(actor: AuditActor): 'user' | 'system' {
  return actor === 'system' ? 'system' : 'user';
}

export function parseAuditMetadata(
  action: AuditAction,
  metadata: unknown,
): Record<string, unknown> {
  return auditCatalog[action].metadata.parse(metadata) as Record<
    string,
    unknown
  >;
}
