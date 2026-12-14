'use client';

import { useRef, useState, type FormEvent } from 'react';

import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { ComboboxField } from '@/components/combobox-field/combobox-field';
import { enterToNextField } from '@/components/form-actions/enter-to-next';
import { FormActions } from '@/components/form-actions/form-actions';
import {
  FormField,
  FormGrid,
  FormSection,
} from '@/components/form-grid/form-grid';
import { Icon } from '@/components/icon/icon';
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { PriceField } from '@/components/price-field/price-field';
import { TextAreaField } from '@/components/text-area-field/text-area-field';
import { TextField } from '@/components/text-field/text-field';
import { useNotice } from '@/components/toast/toast';
import type { PurchaseDetail } from '@/lib/purchasing/io/purchases';
import { PURCHASES } from '@/lib/purchasing/logic/list-query';
import {
  DISCOUNT_MAX,
  DOCUMENT_MAX,
  draftTotals,
  ITEMS_MAX,
  type PurchaseInput,
} from '@/lib/purchasing/logic/purchase-input';

import { RecordChoice } from '../record-choice';
import { savePurchaseAction } from './actions';
import { SupplierDialog } from './fornecedores/supplier-dialog';
import { PurchaseTotals } from './purchase-totals';
import { ReceiptPanel } from './receipt-panel';

/** `key` keeps the fields of an item when another one is removed. */
type Item = PurchaseInput['items'][number] & { key: number };
type Form = Omit<PurchaseInput, 'saved' | 'items'> & { items: Item[] };

function newItem(key: number): Item {
  return { key, variantId: '', quantity: '', unitCostCents: null };
}

function initialForm(purchase: PurchaseDetail | null, today: string): Form {
  if (!purchase) {
    return {
      supplierId: '',
      purchasedOn: today,
      documentNumber: '',
      note: '',
      freightCents: 0,
      discountCents: 0,
      items: [newItem(0)],
    };
  }
  return {
    supplierId: purchase.supplierId,
    purchasedOn: purchase.purchasedOn,
    documentNumber: purchase.documentNumber ?? '',
    note: purchase.note ?? '',
    freightCents: purchase.freightCents,
    discountCents: purchase.discountCents,
    items: purchase.items.map((item, key) => ({
      key,
      variantId: item.variantId,
      quantity: String(item.quantity),
      unitCostCents: item.unitCostCents,
    })),
  };
}

/** Field id for an error key: `items.0.quantity` → `purchase-items-0-quantity`. */
function fieldId(key: string): string {
  return `purchase-${key.replace(/\./g, '-')}`;
}

const LABELS: Record<string, string> = {
  supplierId: 'Fornecedor',
  purchasedOn: 'Data da compra',
  documentNumber: 'Número do documento',
  note: 'Observação',
  items: 'Itens',
  variantId: 'Produto',
  quantity: 'Quantidade',
  unitCost: 'Custo unitário',
  freight: 'Frete e outros custos',
  discount: 'Desconto',
};

/** Where an error is, in words, for the summary above the form. */
function errorLabel(key: string): string {
  const [, index, field] = key.match(/^items\.(\d+)\.(\w+)$/) ?? [];
  return field
    ? `Item ${Number(index) + 1}: ${LABELS[field]}`
    : (LABELS[key] ?? key);
}

/** A new purchase, or a saved draft with its receipt panel. */
export function PurchaseForm({
  purchase,
  suppliers,
  choices,
  today,
}: {
  purchase: PurchaseDetail | null;
  suppliers: { id: string; name: string }[];
  /** Variants an item can take. */
  choices: { value: string; label: string }[];
  /** Today in America/Sao_Paulo, the last date a purchase can have. */
  today: string;
}) {
  const navigation = useNavigation();
  const notice = useNotice();
  const summary = useRef<HTMLDivElement>(null);
  const [initial] = useState(() => initialForm(purchase, today));
  const [version] = useState(purchase?.version ?? 0);
  const [form, setForm] = useState(initial);
  const nextKey = useRef(initial.items.length);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((current) => ({ ...current, [key]: value }));
  const setItem = (key: number, changes: Partial<Item>) =>
    setForm((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.key === key ? { ...item, ...changes } : item,
      ),
    }));
  const field = (key: string) => ({ id: fieldId(key), error: errors[key] });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    try {
      const result = await savePurchaseAction({
        ...form,
        items: form.items.map(({ variantId, quantity, unitCostCents }) => ({
          variantId,
          quantity,
          unitCostCents,
        })),
        saved: purchase ? { id: purchase.id, version } : null,
      });
      if (result.ok) {
        notice({
          variant: 'success',
          title: 'Rascunho salvo',
          description: 'Receba a compra quando a mercadoria chegar.',
        });
        // Stays busy until the listing replaces the form.
        navigation.push(PURCHASES);
      } else {
        setPending(false);
        setErrors(result.errors);
        requestAnimationFrame(() => summary.current?.focus());
      }
    } catch {
      setPending(false);
      notice({
        variant: 'danger',
        title: 'Não foi possível salvar',
        description: 'Tente novamente.',
      });
    }
  }

  function removeItem(key: number) {
    set(
      'items',
      form.items.filter((item) => item.key !== key),
    );
    // Item errors are keyed by position, which just changed.
    setErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([name]) => !name.startsWith('items')),
      ),
    );
  }

  const errorKeys = Object.keys(errors).filter((key) => key !== 'form');

  return (
    <>
      {purchase ? (
        <ReceiptPanel
          purchase={purchase}
          dirty={JSON.stringify(form) !== JSON.stringify(initial)}
          canEdit
        />
      ) : null}
      <form
        onSubmit={submit}
        noValidate
        aria-label="Dados da compra"
        onKeyDown={enterToNextField}
      >
        {Object.keys(errors).length > 0 ? (
          <div ref={summary} tabIndex={-1}>
            <Alert
              variant="danger"
              icon="error"
              title="Revise os campos antes de salvar."
            >
              {errors.form ?? 'Corrija os campos indicados.'}
            </Alert>
            {errorKeys.length > 0 ? (
              <ul className="form-error-links">
                {errorKeys.map((key) => (
                  <li key={key}>
                    <a href={`#${fieldId(key)}`}>{errorLabel(key)}</a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        <fieldset disabled={pending} className="form-fieldset">
          <FormSection title="Identificação">
            <FormGrid>
              <FormField span={6}>
                <RecordChoice
                  {...field('supplierId')}
                  name="supplierId"
                  label="Fornecedor"
                  createLabel="Novo fornecedor"
                  canCreate
                  defaultValue={form.supplierId}
                  options={suppliers}
                  optionLabel={(supplier) => supplier.name}
                  onValueChange={(value) => set('supplierId', value)}
                  dialog={(close, saved) => (
                    <SupplierDialog
                      supplier={null}
                      onClose={close}
                      onSaved={(supplier) => {
                        notice({
                          variant: 'success',
                          title: 'Fornecedor criado',
                          description: `O fornecedor ${supplier.name} já está escolhido.`,
                        });
                        saved(supplier);
                      }}
                    />
                  )}
                />
              </FormField>
              <FormField span={6}>
                <TextField
                  {...field('purchasedOn')}
                  label="Data da compra"
                  type="date"
                  max={today}
                  value={form.purchasedOn}
                  onChange={(event) => set('purchasedOn', event.target.value)}
                />
              </FormField>
              <FormField>
                <TextField
                  {...field('documentNumber')}
                  label="Número do documento (opcional)"
                  value={form.documentNumber}
                  onChange={(event) =>
                    set('documentNumber', event.target.value)
                  }
                  maxLength={DOCUMENT_MAX}
                  autoComplete="off"
                  description="O número da nota fiscal ou do pedido."
                />
              </FormField>
              <FormField>
                <TextAreaField
                  {...field('note')}
                  label="Observação (opcional)"
                  value={form.note}
                  onChange={(event) => set('note', event.target.value)}
                  description="Até 300 caracteres. Não escreva nomes de pessoas."
                />
              </FormField>
            </FormGrid>
          </FormSection>

          <FormSection
            title="Itens"
            description="Cada produto aparece uma vez. A quantidade é em unidades vendidas: um pacote com três conta como uma. Custo zero é para bonificação."
          >
            <FormGrid>
              {form.items.map((item, index) => {
                const key = `items.${index}`;
                return (
                  <FormField key={item.key}>
                    <fieldset className="catalog-group">
                      <legend>{`Item ${index + 1}`}</legend>
                      <FormGrid>
                        <FormField>
                          <ComboboxField
                            {...field(`${key}.variantId`)}
                            label="Produto"
                            name={`${key}.variantId`}
                            placeholder="Busque por nome ou SKU"
                            defaultValue={item.variantId}
                            options={choices}
                            onValueChange={(variantId) =>
                              setItem(item.key, { variantId })
                            }
                          />
                        </FormField>
                        <FormField span={6}>
                          <TextField
                            {...field(`${key}.quantity`)}
                            label="Quantidade"
                            value={item.quantity}
                            onChange={(event) =>
                              setItem(item.key, {
                                quantity: event.target.value,
                              })
                            }
                            inputMode="numeric"
                            maxLength={5}
                            autoComplete="off"
                          />
                        </FormField>
                        <FormField span={6}>
                          <PriceField
                            {...field(`${key}.unitCost`)}
                            label="Custo unitário"
                            name={`${key}.unitCost`}
                            minCents={0}
                            value={item.unitCostCents}
                            onValueChange={(unitCostCents) =>
                              setItem(item.key, { unitCostCents })
                            }
                          />
                        </FormField>
                      </FormGrid>
                      <div>
                        <Button
                          type="button"
                          variant="secondary"
                          size="compact"
                          leadingIcon={<Icon name="trash" />}
                          onClick={() => removeItem(item.key)}
                        >
                          {`Remover item ${index + 1}`}
                        </Button>
                      </div>
                    </fieldset>
                  </FormField>
                );
              })}
              <FormField>
                <div id={fieldId('items')} tabIndex={-1}>
                  {errors.items ? (
                    <p className="text-field-error">
                      <Icon name="error" className="text-field-message-icon" />
                      {errors.items}
                    </p>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    leadingIcon={<Icon name="plus" />}
                    disabled={form.items.length >= ITEMS_MAX}
                    onClick={() =>
                      set('items', [...form.items, newItem(nextKey.current++)])
                    }
                  >
                    Adicionar item
                  </Button>
                </div>
              </FormField>
            </FormGrid>
          </FormSection>

          <FormSection
            title="Totais"
            description="Quando o custo unitário da nota não fecha em centavos, arredonde e lance a diferença no frete ou no desconto, para o total bater com o papel."
          >
            <FormGrid>
              <FormField span={6}>
                <PriceField
                  {...field('freight')}
                  label="Frete e outros custos"
                  name="freight"
                  minCents={0}
                  value={form.freightCents}
                  onValueChange={(cents) => set('freightCents', cents)}
                />
              </FormField>
              <FormField span={6}>
                <PriceField
                  {...field('discount')}
                  label="Desconto"
                  name="discount"
                  minCents={0}
                  maxCents={DISCOUNT_MAX}
                  value={form.discountCents}
                  onValueChange={(cents) => set('discountCents', cents)}
                />
              </FormField>
            </FormGrid>
            <PurchaseTotals {...draftTotals(form)} />
          </FormSection>
        </fieldset>
        <FormActions>
          <Button href={PURCHASES} variant="secondary">
            Cancelar
          </Button>
          <Button type="submit" loading={pending} loadingLabel="Salvando…">
            Salvar rascunho
          </Button>
        </FormActions>
      </form>
    </>
  );
}
