'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/button/button';
import { ChecklistPanel } from '@/components/checklist-panel/checklist-panel';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { FormSection } from '@/components/form-grid/form-grid';
import { Icon } from '@/components/icon/icon';
import { StatusText } from '@/components/status-text/status-text';
import { useNotice } from '@/components/toast/toast';
import {
  statusActions,
  type ChecklistItem,
  type StatusAction,
} from '@/lib/catalog/logic/status';
import { statusLabel } from '@/lib/catalog/logic/types';

import {
  activateProductAction,
  archiveProductAction,
  deleteDraftAction,
  restoreProductAction,
} from '../status-actions';

const LISTING = '/admin/catalogo';

const RUN = {
  activate: activateProductAction,
  archive: archiveProductAction,
  restore: restoreProductAction,
  delete: deleteDraftAction,
} satisfies Record<StatusAction, unknown>;

const DONE: Record<StatusAction, { title: string; text: string }> = {
  activate: { title: 'Produto ativado', text: 'está ativo.' },
  archive: { title: 'Produto arquivado', text: 'foi arquivado.' },
  restore: { title: 'Produto restaurado', text: 'está ativo de novo.' },
  delete: { title: 'Rascunho excluído', text: 'foi excluído.' },
};

/**
 * Status, the publication checklist of the saved product and the
 * buttons that change the status (`catalog.publish`).
 */
export function PublicationPanel({
  productId,
  name,
  version,
  status,
  activatedAt,
  checklist,
  canPublish,
  onChanged,
}: {
  productId: string;
  name: string;
  version: number;
  status: string;
  activatedAt: string | null;
  checklist: readonly ChecklistItem[];
  canPublish: boolean;
  onChanged: (version: number) => void;
}) {
  const router = useRouter();
  const notice = useNotice();
  const [running, setRunning] = useState<StatusAction | null>(null);
  const [archiving, setArchiving] = useState(false);
  const actions = statusActions(status, activatedAt);
  const pending = checklist.length > 0;
  const active = status === 'active';

  async function run(action: StatusAction) {
    setRunning(action);
    try {
      const result = await RUN[action]({ id: productId, version });
      if (!result.ok) {
        notice({
          variant: 'danger',
          title: 'Não foi possível mudar o estado',
          description: result.errors.form ?? 'Tente novamente.',
        });
        router.refresh();
        return;
      }
      notice({
        variant: 'success',
        title: DONE[action].title,
        description: `O produto ${name} ${DONE[action].text}`,
      });
      if (action === 'delete') {
        router.push(LISTING);
        return;
      }
      onChanged(result.version);
    } catch {
      notice({
        variant: 'danger',
        title: 'Não foi possível mudar o estado',
        description: 'Tente novamente.',
      });
    } finally {
      setRunning(null);
    }
  }

  const description = canPublish
    ? 'Ativar põe o produto no catálogo; arquivar tira sem apagar. As pendências usam os dados salvos.'
    : 'Seu papel não ativa nem arquiva produtos. As pendências usam os dados salvos.';

  return (
    <div className="catalog-publication">
      <FormSection title="Publicação" description={description}>
        <p className="catalog-publication-status">
          Estado: <StatusText state={statusLabel(status)} />
        </p>
        <ChecklistPanel
          title="Pendências para publicar"
          items={checklist}
          doneText={
            active
              ? 'Nada pendente. O produto continua completo.'
              : 'Nada pendente. O produto pode ser ativado.'
          }
          description={
            pending
              ? active
                ? 'Este produto está ativo, mas os dados salvos não estão completos.'
                : 'Resolva os itens abaixo para ativar o produto.'
              : undefined
          }
        />
        {canPublish ? (
          <div className="catalog-publication-actions">
            {actions.includes('activate') ? (
              <Button
                leadingIcon={<Icon name="check" />}
                disabled={pending || running !== null}
                loading={running === 'activate'}
                loadingLabel="Ativando…"
                onClick={() => void run('activate')}
              >
                Ativar
              </Button>
            ) : null}
            {actions.includes('restore') ? (
              <Button
                disabled={pending || running !== null}
                loading={running === 'restore'}
                loadingLabel="Restaurando…"
                onClick={() => void run('restore')}
              >
                Restaurar
              </Button>
            ) : null}
            {actions.includes('archive') ? (
              <Button
                variant="outline"
                disabled={running !== null}
                loading={running === 'archive'}
                loadingLabel="Arquivando…"
                onClick={() => setArchiving(true)}
              >
                Arquivar
              </Button>
            ) : null}
            {actions.includes('delete') ? (
              <ConfirmDialog
                label="Excluir rascunho"
                title="Excluir rascunho"
                description={`O produto ${name}, suas variantes e imagens são apagados. Esta ação não pode ser desfeita.`}
                confirmLabel="Excluir rascunho"
                intent="delete"
                fields={{}}
                action={() => run('delete')}
              />
            ) : null}
          </div>
        ) : null}
      </FormSection>
      {archiving ? (
        <ConfirmDialog
          open
          onOpenChange={() => setArchiving(false)}
          label="Arquivar produto"
          title="Arquivar produto"
          description={`O produto ${name} sai do catálogo. Os dados ficam guardados e ele pode ser restaurado.`}
          confirmLabel="Arquivar"
          fields={{}}
          action={() => {
            setArchiving(false);
            return run('archive');
          }}
        />
      ) : null}
    </div>
  );
}
