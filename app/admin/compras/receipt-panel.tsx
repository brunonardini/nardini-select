'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { FormSection } from '@/components/form-grid/form-grid';
import { Icon } from '@/components/icon/icon';
import { LocalDateTime } from '@/components/local-date-time/local-date-time';
import { StatusText } from '@/components/status-text/status-text';
import { useNotice } from '@/components/toast/toast';
import type { PurchaseDetail } from '@/lib/purchasing/io/purchases';
import { purchaseStatusLabel } from '@/lib/purchasing/logic/status';
import { cancelWarning, receiveWarning } from '@/lib/purchasing/logic/stock';
import { purchaseTotals } from '@/lib/purchasing/logic/totals';

import { cancelPurchaseAction, receivePurchaseAction } from './actions';
import styles from './purchases.module.css';

const COPY = {
  receive: {
    run: receivePurchaseAction,
    label: 'Receber compra',
    loading: 'Recebendo…',
    warning: receiveWarning,
    done: 'Compra recebida',
    failed: 'A compra não foi recebida.',
  },
  cancel: {
    run: cancelPurchaseAction,
    label: 'Cancelar compra',
    loading: 'Cancelando…',
    warning: cancelWarning,
    done: 'Compra cancelada',
    failed: 'A compra não foi cancelada.',
  },
};

/**
 * Where a saved purchase stands, and the button that moves it on. The
 * version is the one the open page shows, so a purchase someone else
 * changed is never received unseen.
 */
export function ReceiptPanel({
  purchase,
  version,
  dirty = false,
  canEdit,
}: {
  purchase: PurchaseDetail;
  version: number;
  /** Whether the form has changes that were not saved. */
  dirty?: boolean;
  canEdit: boolean;
}) {
  const router = useRouter();
  const notice = useNotice();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copy =
    purchase.status === 'draft'
      ? COPY.receive
      : purchase.status === 'received'
        ? COPY.cancel
        : null;
  const { units } = purchaseTotals(purchase);

  async function run(chosen: NonNullable<typeof copy>) {
    setPending(true);
    setError(null);
    try {
      const result = await chosen.run({ id: purchase.id, version });
      if (result.ok) {
        notice({
          variant: 'success',
          title: chosen.done,
          description: 'O estoque foi atualizado.',
        });
      } else {
        setError(Object.values(result.errors)[0] ?? 'Tente novamente.');
      }
      router.refresh();
    } catch {
      setError('Tente novamente.');
    } finally {
      setPending(false);
    }
  }

  const events = [
    { label: 'Criada', event: purchase.created },
    { label: 'Recebida', event: purchase.received },
    { label: 'Cancelada', event: purchase.cancelled },
  ];

  return (
    <div className={styles.receipt}>
      <FormSection
        title="Recebimento"
        description="Receber uma compra dá entrada de todos os itens no estoque de uma vez."
      >
        {error && copy ? (
          <Alert variant="danger" icon="error" title={copy.failed}>
            {error}
          </Alert>
        ) : null}
        <p className={styles.status}>
          Estado: <StatusText state={purchaseStatusLabel(purchase.status)} />
        </p>
        <ul className={styles.events}>
          {events.map(({ label, event }) =>
            event ? (
              <li key={label}>
                {label} em <LocalDateTime value={event.at} /> por{' '}
                {event.by ?? 'Usuário removido'}
              </li>
            ) : null,
          )}
        </ul>
        {canEdit && copy ? (
          <div>
            <Button
              type="button"
              variant={purchase.status === 'draft' ? 'primary' : 'outline'}
              leadingIcon={
                purchase.status === 'draft' ? <Icon name="check" /> : undefined
              }
              disabled={dirty || pending}
              loading={pending}
              loadingLabel={copy.loading}
              onClick={() => setConfirming(true)}
            >
              {copy.label}
            </Button>
          </div>
        ) : null}
        {canEdit && dirty ? (
          <p className={styles.hint}>Salve o rascunho antes de receber.</p>
        ) : null}
      </FormSection>
      {confirming && copy ? (
        <ConfirmDialog
          open
          onOpenChange={() => setConfirming(false)}
          label={copy.label}
          title={copy.label}
          description={copy.warning(units, purchase.items.length)}
          confirmLabel={copy.label}
          fields={{}}
          action={() => {
            setConfirming(false);
            return run(copy);
          }}
        />
      ) : null}
    </div>
  );
}
