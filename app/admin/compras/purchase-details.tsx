import { Button } from '@/components/button/button';
import { FormActions } from '@/components/form-actions/form-actions';
import {
  FormField,
  FormGrid,
  FormSection,
} from '@/components/form-grid/form-grid';
import { ReadOnlyField } from '@/components/read-only-field/read-only-field';
import { formatPrice } from '@/lib/catalog/logic/numbers';
import { formatDay } from '@/lib/dates/logic/sao-paulo';
import { unitsText } from '@/lib/inventory/logic/reasons';
import type { PurchaseDetail } from '@/lib/purchasing/io/purchases';
import { PURCHASES } from '@/lib/purchasing/logic/list-query';
import { purchaseTotals } from '@/lib/purchasing/logic/totals';

import { PurchaseTotals } from './purchase-totals';
import { ReceiptPanel } from './receipt-panel';

/** A purchase nobody can edit any more, or one the viewer may only read. */
export function PurchaseDetails({
  purchase,
  canEdit,
}: {
  purchase: PurchaseDetail;
  canEdit: boolean;
}) {
  return (
    <>
      <ReceiptPanel
        purchase={purchase}
        version={purchase.version}
        canEdit={canEdit}
      />
      <FormSection title="Identificação">
        <FormGrid>
          <FormField span={6}>
            <ReadOnlyField label="Fornecedor">
              {purchase.supplier}
            </ReadOnlyField>
          </FormField>
          <FormField span={6}>
            <ReadOnlyField label="Data da compra">
              {formatDay(purchase.purchasedOn)}
            </ReadOnlyField>
          </FormField>
          <FormField>
            <ReadOnlyField label="Número do documento">
              {purchase.documentNumber}
            </ReadOnlyField>
          </FormField>
          <FormField>
            <ReadOnlyField label="Observação">{purchase.note}</ReadOnlyField>
          </FormField>
        </FormGrid>
      </FormSection>
      <FormSection title="Itens">
        <FormGrid>
          {purchase.items.map((item, index) => (
            <FormField key={item.variantId}>
              <fieldset className="catalog-group">
                <legend>{`Item ${index + 1}`}</legend>
                <FormGrid>
                  <FormField>
                    <ReadOnlyField label="Produto">
                      {[item.title, item.sku].filter(Boolean).join(' · ')}
                    </ReadOnlyField>
                  </FormField>
                  <FormField span={6}>
                    <ReadOnlyField label="Quantidade">
                      {unitsText(item.quantity)}
                    </ReadOnlyField>
                  </FormField>
                  <FormField span={6}>
                    <ReadOnlyField label="Custo unitário">
                      {formatPrice(item.unitCostCents)}
                    </ReadOnlyField>
                  </FormField>
                </FormGrid>
              </fieldset>
            </FormField>
          ))}
        </FormGrid>
      </FormSection>
      <FormSection title="Totais">
        <FormGrid>
          <FormField span={6}>
            <ReadOnlyField label="Frete e outros custos">
              {formatPrice(purchase.freightCents)}
            </ReadOnlyField>
          </FormField>
          <FormField span={6}>
            <ReadOnlyField label="Desconto">
              {formatPrice(purchase.discountCents)}
            </ReadOnlyField>
          </FormField>
        </FormGrid>
        <PurchaseTotals {...purchaseTotals(purchase)} />
      </FormSection>
      <FormActions>
        <Button href={PURCHASES} variant="secondary">
          Voltar à listagem
        </Button>
      </FormActions>
    </>
  );
}
