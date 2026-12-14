'use client';

import { useState } from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { FormSection } from '@/components/form-grid/form-grid';
import { Icon } from '@/components/icon/icon';
import { LocalDateTime } from '@/components/local-date-time/local-date-time';
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { StatusText } from '@/components/status-text/status-text';
import { useNotice } from '@/components/toast/toast';
import type { PurchaseDetail } from '@/lib/purchasing/io/purchases';
import { receivePurchaseHref } from '@/lib/purchasing/logic/list-query';
import { purchaseStatusLabel } from '@/lib/purchasing/logic/status';
import { cancelWarning } from '@/lib/purchasing/logic/stock';
import { purchaseTotals } from '@/lib/purchasing/logic/totals';

import { cancelPurchaseAction } from './actions';
import styles from './purchases.module.css';

/**
 * Where a saved purchase stands. A draft leads to the screen where the
 * goods are checked and received; a received purchase is cancelled here.
 */
export function ReceiptPanel({
  purchase,
  dirty = false,
  canEdit,
}: {
  purchase: PurchaseDetail;
  /** Whether the form has changes that were not saved. */
  dirty?: boolean;
  canEdit: boolean;
}) {
  const navigation = useNavigation();
  const notice = useNotice();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setPending(true);
    setError(null);
    try {
      const result = await cancelPurchaseAction({
        id: purchase.id,
        version: purchase.version,
      });
      if (result.ok) {
        notice({
          variant: 'success',
          title: 'Compra cancelada',
          description: 'O estoque foi atualizado.',
        });
      } else {
        setError(Object.values(result.errors)[0] ?? 'Tente novamente.');
      }
      navigation.refresh();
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
        {error ? (
          <Alert
            variant="danger"
            icon="error"
            title="A compra não foi cancelada."
          >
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
        {canEdit && purchase.status === 'draft' ? (
          <div>
            {dirty ? (
              <Button
                type="button"
                leadingIcon={<Icon name="check" />}
                disabled
              >
                Receber compra
              </Button>
            ) : (
              <Button
                href={receivePurchaseHref(purchase.id)}
                leadingIcon={<Icon name="check" />}
              >
                Receber compra
              </Button>
            )}
          </div>
        ) : null}
        {canEdit && purchase.status === 'received' ? (
          <div>
            <Button
              type="button"
              variant="outline"
              loading={pending}
              loadingLabel="Cancelando…"
              onClick={() => setConfirming(true)}
            >
              Cancelar compra
            </Button>
          </div>
        ) : null}
        {canEdit && dirty ? (
          <p className={styles.hint}>Salve o rascunho antes de receber.</p>
        ) : null}
      </FormSection>
      {confirming ? (
        <ConfirmDialog
          open
          onOpenChange={() => setConfirming(false)}
          label="Cancelar compra"
          title="Cancelar compra"
          description={cancelWarning(
            purchaseTotals(purchase).units,
            purchase.items.length,
          )}
          confirmLabel="Cancelar compra"
          fields={{}}
          action={() => {
            setConfirming(false);
            return cancel();
          }}
        />
      ) : null}
    </div>
  );
}
