'use client';

import { useState, type ReactNode } from 'react';

import { AppLink } from '@/components/app-link/app-link';
import { Badge } from '@/components/badge/badge';
import { Button } from '@/components/button/button';
import { Card, type CardFact } from '@/components/card/card';
import { CardGrid, CardGridList } from '@/components/card-grid/card-grid';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { LocalDateTime } from '@/components/local-date-time/local-date-time';
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { useNotice } from '@/components/toast/toast';
import type { MovementItem } from '@/lib/inventory/io/movements';
import { variantStockHref } from '@/lib/inventory/logic/movements-query';
import {
  canReverse,
  kindLabel,
  movementKind,
  reasonLabel,
  shortUnitsText,
  signedUnitsText,
  unitsText,
} from '@/lib/inventory/logic/reasons';
import { purchaseHref } from '@/lib/purchasing/logic/list-query';

import { reverseMovementAction } from './actions';
import styles from './stock.module.css';

/** Movement cards, newest first, with cursor pages. */
export function MovementsList({
  items,
  showVariant = false,
  canEdit,
  firstHref,
  nextHref,
  empty,
}: {
  items: MovementItem[];
  /** Names the product on each card, where the page does not. */
  showVariant?: boolean;
  canEdit: boolean;
  /** Address of the first page, on the pages after it. */
  firstHref: string | null;
  nextHref: string | null;
  /** Shown when there is no movement. */
  empty: ReactNode;
}) {
  return (
    <>
      <CardGrid>
        {items.length === 0 ? (
          empty
        ) : (
          <CardGridList>
            {items.map((movement) => (
              <MovementCard
                key={movement.id}
                movement={movement}
                showVariant={showVariant}
                canEdit={canEdit}
              />
            ))}
          </CardGridList>
        )}
      </CardGrid>
      {firstHref || nextHref ? (
        <nav className={styles.pager} aria-label="Páginas de movimentos">
          {firstHref ? (
            <Button href={firstHref} variant="secondary">
              Mais recentes
            </Button>
          ) : null}
          {nextHref ? (
            <Button href={nextHref} variant="outline">
              Próximos
            </Button>
          ) : null}
        </nav>
      ) : null}
    </>
  );
}

function MovementCard({
  movement,
  showVariant,
  canEdit,
}: {
  movement: MovementItem;
  showVariant: boolean;
  canEdit: boolean;
}) {
  const navigation = useNavigation();
  const notice = useNotice();
  const [confirming, setConfirming] = useState(false);
  const kind = movementKind(movement.quantity);
  const moved = signedUnitsText(movement.quantity);

  async function reverse() {
    const failure = {
      variant: 'danger' as const,
      title: 'Não foi possível estornar',
    };
    try {
      const result = await reverseMovementAction(movement.id);
      if (!result.ok) {
        notice({
          ...failure,
          description: Object.values(result.errors)[0] ?? 'Tente novamente.',
        });
        navigation.refresh();
        return;
      }
      notice({
        variant: 'success',
        title: 'Movimento estornado',
        description: 'O saldo foi atualizado.',
      });
      navigation.refresh();
    } catch {
      notice({ ...failure, description: 'Tente novamente.' });
    }
  }

  const facts: CardFact[] = [
    {
      key: 'date',
      label: 'Data',
      value: <LocalDateTime value={movement.createdAt} />,
    },
    { key: 'kind', label: 'Tipo', value: kindLabel(kind) },
    {
      key: 'balance',
      label: 'Saldo depois',
      value: shortUnitsText(movement.balanceAfter),
    },
    {
      key: 'author',
      label: 'Autor',
      value: movement.author ?? 'Usuário removido',
    },
    {
      key: 'reason',
      label: 'Motivo',
      value: movement.purchaseId ? (
        <>
          {movement.reason === 'compra'
            ? null
            : `${reasonLabel(movement.reason)} · `}
          <AppLink href={purchaseHref(movement.purchaseId)}>Compra</AppLink>
        </>
      ) : (
        reasonLabel(movement.reason)
      ),
    },
  ];
  const state = movement.reversed ? <Badge>Estornado</Badge> : null;

  return (
    <Card
      {...(showVariant
        ? {
            title: movement.variant.title,
            href: variantStockHref(movement.variant.id),
            description: (
              <span className={styles.moved}>
                <strong>{moved}</strong>
                {state}
              </span>
            ),
          }
        : { title: moved, description: state })}
      facts={facts}
      actions={
        canEdit && canReverse(movement)
          ? [
              {
                key: 'reverse',
                label: 'Estornar',
                icon: 'undo',
                onClick: () => setConfirming(true),
              },
            ]
          : []
      }
    >
      {movement.note ? <p className={styles.note}>{movement.note}</p> : null}
      {confirming ? (
        <ConfirmDialog
          open
          onOpenChange={setConfirming}
          label="Estornar movimento"
          title="Estornar movimento"
          description={`Registra uma ${kind === 'entry' ? 'saída' : 'entrada'} de ${unitsText(Math.abs(movement.quantity))} de ${movement.variant.title}. O movimento continua no histórico, e um estorno não pode ser desfeito.`}
          confirmLabel="Estornar movimento"
          fields={{ id: movement.id }}
          action={async () => {
            setConfirming(false);
            await reverse();
          }}
        />
      ) : null}
    </Card>
  );
}
