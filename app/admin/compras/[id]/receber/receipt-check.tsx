'use client';

import { useState } from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { Checkbox } from '@/components/checkbox/checkbox';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { FormActions } from '@/components/form-actions/form-actions';
import { FormSection } from '@/components/form-grid/form-grid';
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { useNotice } from '@/components/toast/toast';
import { unitsText } from '@/lib/inventory/logic/reasons';
import type { PurchaseDetail } from '@/lib/purchasing/io/purchases';
import { PURCHASES } from '@/lib/purchasing/logic/list-query';
import { receiveWarning } from '@/lib/purchasing/logic/stock';
import { checkedText, purchaseTotals } from '@/lib/purchasing/logic/totals';

import { receivePurchaseAction } from '../../actions';
import styles from '../../purchases.module.css';

/**
 * The items to tick as the goods are checked. The ticks only unlock
 * “Receber”: they are never sent or stored, and start empty on each load.
 */
export function ReceiptCheck({ purchase }: { purchase: PurchaseDetail }) {
  const navigation = useNavigation();
  const notice = useNotice();
  const [checked, setChecked] = useState<readonly string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { items } = purchase;
  const { units } = purchaseTotals(purchase);
  const complete = checked.length === items.length;

  async function receive() {
    setPending(true);
    setError(null);
    try {
      const result = await receivePurchaseAction({
        id: purchase.id,
        version: purchase.version,
      });
      if (!result.ok) {
        setPending(false);
        setError(Object.values(result.errors)[0] ?? 'Tente novamente.');
        return;
      }
      notice({
        variant: 'success',
        title: 'Compra recebida',
        description: 'O estoque foi atualizado.',
      });
      // Stays busy until the listing replaces the page.
      navigation.push(PURCHASES);
    } catch {
      setPending(false);
      setError('Tente novamente.');
    }
  }

  return (
    <>
      <FormSection title="Itens">
        <div className={styles.checkBar}>
          <p role="status">{checkedText(checked.length, items.length)}</p>
          <Button
            type="button"
            variant="outline"
            size="compact"
            disabled={pending}
            onClick={() =>
              setChecked(complete ? [] : items.map((item) => item.variantId))
            }
          >
            {complete ? 'Remover seleção' : 'Selecionar todos'}
          </Button>
        </div>
        <ul className={styles.checkList}>
          {items.map((item) => (
            <li key={item.variantId}>
              <Checkbox
                className={styles.checkItem}
                label={[item.title, item.sku].filter(Boolean).join(' · ')}
                checked={checked.includes(item.variantId)}
                disabled={pending}
                onCheckedChange={(ticked) =>
                  setChecked((current) =>
                    ticked
                      ? [...current, item.variantId]
                      : current.filter((id) => id !== item.variantId),
                  )
                }
              />
              <strong className={styles.checkQuantity}>
                {unitsText(item.quantity)}
              </strong>
            </li>
          ))}
        </ul>
      </FormSection>
      {error ? (
        <Alert variant="danger" icon="error" title="A compra não foi recebida.">
          {error}
        </Alert>
      ) : null}
      <FormActions>
        <Button href={PURCHASES} variant="secondary">
          Cancelar
        </Button>
        <Button
          type="button"
          disabled={!complete}
          loading={pending}
          loadingLabel="Recebendo…"
          onClick={() => setConfirming(true)}
        >
          Receber
        </Button>
      </FormActions>
      {confirming ? (
        <ConfirmDialog
          open
          onOpenChange={() => setConfirming(false)}
          label="Receber compra"
          title="Receber compra"
          description={receiveWarning(units, items.length)}
          confirmLabel="Receber compra"
          fields={{}}
          action={() => {
            setConfirming(false);
            return receive();
          }}
        />
      ) : null}
    </>
  );
}
