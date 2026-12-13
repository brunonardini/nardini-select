'use client';

import { useState } from 'react';

import { Button } from '@/components/button/button';
import { balanceText, type MovementKind } from '@/lib/inventory/logic/reasons';

import { MovementDialog } from '../movement-dialog';
import styles from '../stock.module.css';

/** The balance of one variant and the buttons that move it. */
export function VariantBalance({
  variant,
  balance,
  canEdit,
}: {
  variant: { id: string; title: string };
  balance: number;
  canEdit: boolean;
}) {
  const [kind, setKind] = useState<MovementKind | null>(null);
  return (
    <div className={styles.balance}>
      <p>{balanceText(balance)}</p>
      {canEdit ? (
        <div className={styles.actions}>
          <Button type="button" onClick={() => setKind('entry')}>
            Registrar entrada
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setKind('exit')}
          >
            Registrar saída
          </Button>
        </div>
      ) : null}
      {kind ? (
        <MovementDialog
          variant={variant}
          kind={kind}
          onClose={() => setKind(null)}
        />
      ) : null}
    </div>
  );
}
