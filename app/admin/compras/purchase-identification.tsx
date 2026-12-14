import {
  FormField,
  FormGrid,
  FormSection,
} from '@/components/form-grid/form-grid';
import { ReadOnlyField } from '@/components/read-only-field/read-only-field';
import { formatDay } from '@/lib/dates/logic/sao-paulo';
import type { PurchaseDetail } from '@/lib/purchasing/io/purchases';

/** Who sold it, when and under which document, as text. */
export function PurchaseIdentification({
  purchase,
}: {
  purchase: PurchaseDetail;
}) {
  return (
    <FormSection title="Identificação">
      <FormGrid>
        <FormField span={6}>
          <ReadOnlyField label="Fornecedor">{purchase.supplier}</ReadOnlyField>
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
  );
}
