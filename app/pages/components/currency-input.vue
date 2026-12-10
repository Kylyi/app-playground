<script setup lang="ts">
import type { PlaygroundControl, PlaygroundPreset } from '~/types/playground.type'
import { PLAYGROUND_COMPONENTS } from '~/constants/playground-registry.constant'

type CurrencyInputState = {
  label: string
  currency?: string
  currencyPosition: 'prepend' | 'append'
  noCurrency: boolean
  fractionDigits: number
  step?: number | 'auto'
  min?: number
  max?: number
  noGrouping: boolean
  size: 'xs' | 'sm' | 'md' | 'lg'
  layout: 'regular' | 'inline' | 'label-inside'
  hint: string
  errorText: string
  clearable: boolean
  required: boolean
  readonly: boolean
  disabled: boolean
}

const meta = PLAYGROUND_COMPONENTS.find(c => c.id === 'currency-input')!

useHead({ title: meta.name })

const amount = ref<number | undefined>(1234.5)

const defaults: CurrencyInputState = {
  label: 'Invoice total',
  currency: undefined,
  currencyPosition: 'prepend',
  noCurrency: false,
  fractionDigits: 2,
  step: undefined,
  min: undefined,
  max: undefined,
  noGrouping: false,
  size: 'md',
  layout: 'regular',
  hint: '',
  errorText: '',
  clearable: true,
  required: false,
  readonly: false,
  disabled: false,
}

const presets: PlaygroundPreset<CurrencyInputState>[] = [
  {
    id: 'default',
    label: 'Locale default',
    props: {
      label: 'Invoice total',
      currency: undefined,
      currencyPosition: 'prepend',
      noCurrency: false,
      fractionDigits: 2,
      clearable: true,
    },
  },
  {
    id: 'eur-append',
    label: 'EUR (append + step)',
    props: {
      label: 'Subtotal',
      currency: 'EUR',
      currencyPosition: 'append',
      noCurrency: false,
      fractionDigits: 2,
      step: 10,
      min: 0,
      clearable: true,
    },
  },
  {
    id: 'no-currency',
    label: 'No symbol / ungrouped',
    props: {
      label: 'Plain decimal amount',
      noCurrency: true,
      noGrouping: true,
      fractionDigits: 3,
      step: 0.25,
    },
  },
  {
    id: 'validation-error',
    label: 'Validation error',
    props: {
      label: 'Budget cap',
      currency: 'USD',
      required: true,
      hint: 'Enter maximum approved amount',
      errorText: 'Exceeds department limit',
    },
  },
  {
    id: 'readonly',
    label: 'Read-only',
    props: {
      label: 'Settled amount',
      currency: 'USD',
      readonly: true,
      clearable: false,
    },
  },
]

const controls: PlaygroundControl<CurrencyInputState>[] = [
  { key: 'label', type: 'text' },
  {
    key: 'currency',
    type: 'select',
    options: [
      { label: 'Locale auto', value: undefined },
      { label: 'USD', value: 'USD' },
      { label: 'EUR', value: 'EUR' },
      { label: 'CZK', value: 'CZK' },
      { label: 'GBP', value: 'GBP' },
    ],
  },
  {
    key: 'currencyPosition',
    type: 'select',
    options: [
      { label: 'prepend', value: 'prepend' },
      { label: 'append', value: 'append' },
    ],
  },
  { key: 'fractionDigits', type: 'number', min: 0, max: 4 },
  {
    key: 'step',
    type: 'select',
    options: [
      { label: 'None', value: undefined },
      { label: 'auto', value: 'auto' },
      { label: '0.25', value: 0.25 },
      { label: '1', value: 1 },
      { label: '10', value: 10 },
    ],
  },
  { key: 'min', type: 'number' },
  { key: 'max', type: 'number' },
  {
    key: 'size',
    type: 'select',
    options: [
      { label: 'xs', value: 'xs' },
      { label: 'sm', value: 'sm' },
      { label: 'md', value: 'md' },
      { label: 'lg', value: 'lg' },
    ],
  },
  {
    key: 'layout',
    type: 'select',
    options: [
      { label: 'regular', value: 'regular' },
      { label: 'inline', value: 'inline' },
      { label: 'label-inside', value: 'label-inside' },
    ],
  },
  { key: 'hint', type: 'text' },
  { key: 'errorText', type: 'text', label: 'error' },
  { key: 'noCurrency', type: 'boolean' },
  { key: 'noGrouping', type: 'boolean' },
  { key: 'clearable', type: 'boolean' },
  { key: 'required', type: 'boolean' },
  { key: 'readonly', type: 'boolean' },
  { key: 'disabled', type: 'boolean' },
]

const {
  state,
  activePresetId,
  isIsolated,
  events,
  codeSnippet,
  syncedUrl,
  applyPreset,
  setProp,
  reset,
  toggleIsolated,
  logEvent,
  clearEvents,
} = usePlaygroundState({
  tag: 'CurrencyInput',
  defaults,
  presets,
  controls,
})

function handleUpdate(val: number | null | undefined) {
  amount.value = val ?? undefined
  logEvent('update:modelValue', amount.value)
}

// Section: Invoice line-item total across currencies with originalValue tracking
type InvoiceCurrencyCode = 'USD' | 'EUR' | 'CZK'

type CurrencyConfig = {
  code: InvoiceCurrencyCode
  position: 'prepend' | 'append'
  baselineUnitPrice: number
  locale: string
}

const CURRENCY_CONFIGS: Record<InvoiceCurrencyCode, CurrencyConfig> = {
  USD: { code: 'USD', position: 'prepend', baselineUnitPrice: 49.5, locale: 'en-US' },
  EUR: { code: 'EUR', position: 'append', baselineUnitPrice: 45, locale: 'de-DE' },
  CZK: { code: 'CZK', position: 'append', baselineUnitPrice: 1150, locale: 'cs-CZ' },
}

const invoiceCurrency = ref<InvoiceCurrencyCode>('USD')
const activeCurrencyConfig = computed(() => CURRENCY_CONFIGS[invoiceCurrency.value])
const unitPrice = ref<number | undefined>(CURRENCY_CONFIGS.USD.baselineUnitPrice)
const lineQuantity = ref<number | undefined>(4)
const includeVat = ref(true)

const isUnitPriceDirty = computed(() => unitPrice.value !== activeCurrencyConfig.value.baselineUnitPrice)
const lineSubtotal = computed(() => (unitPrice.value ?? 0) * (lineQuantity.value ?? 0))
const lineVat = computed(() => (includeVat.value ? lineSubtotal.value * 0.21 : 0))
const lineTotal = computed(() => lineSubtotal.value + lineVat.value)

function formatMoney(value: number): string {
  const { code, locale } = activeCurrencyConfig.value

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function selectInvoiceCurrency(code: InvoiceCurrencyCode) {
  invoiceCurrency.value = code
  unitPrice.value = CURRENCY_CONFIGS[code].baselineUnitPrice
}

function resetUnitPrice() {
  unitPrice.value = activeCurrencyConfig.value.baselineUnitPrice
}
</script>

<template>
  <ComponentPlayground
    :meta
    :state
    :controls="controls as any"
    :presets="presets as any"
    :active-preset-id
    :is-isolated
    :code-snippet
    :synced-url
    :events
    @apply-preset="applyPreset"
    @update-prop="setProp($event.key as keyof CurrencyInputState, $event.value as never)"
    @reset="reset"
    @toggle-isolated="toggleIsolated"
    @clear-events="clearEvents"
  >
    <div class="input-stage">
      <CurrencyInput
        data-testid="demo-currency-input"
        :model-value="amount"
        :label="state.label"
        :currency="state.currency"
        :currency-position="state.currencyPosition"
        :no-currency="state.noCurrency"
        :fraction-digits="state.fractionDigits"
        :step="state.step"
        :min="state.min"
        :max="state.max"
        :no-grouping="state.noGrouping"
        :size="state.size"
        :layout="state.layout"
        :hint="state.hint || undefined"
        :errors="state.errorText ? [state.errorText] : undefined"
        :clearable="state.clearable"
        :required="state.required"
        :readonly="state.readonly"
        :disabled="state.disabled"
        @update:model-value="handleUpdate"
        @clear="logEvent('clear')"
      />

      <span
        class="model-readout"
        data-testid="model-value"
      >
        v-model: {{ JSON.stringify(amount) }}
      </span>
    </div>

    <template #sections>
      <PlaygroundSection
        id="invoice-line-total"
        title="Invoice line-item calculator"
        description="Compute unit price × quantity across USD, EUR, and CZK while tracking price changes against originalValue."
      >
        <div class="invoice-wrap">
          <div class="currency-switch">
            <Btn
              v-for="code in (['USD', 'EUR', 'CZK'] as const)"
              :key="code"
              :label="code"
              size="xs"
              no-uppercase
              :outlined="invoiceCurrency !== code"
              @click="selectInvoiceCurrency(code)"
            />
            <Toggle
              v-model="includeVat"
              label="Include 21% VAT"
              size="sm"
            />
          </div>

          <div class="invoice-inputs">
            <CurrencyInput
              v-model="unitPrice"
              label="Unit price"
              :currency="activeCurrencyConfig.code"
              :currency-position="activeCurrencyConfig.position"
              :original-value="activeCurrencyConfig.baselineUnitPrice"
              :min="0"
              :step="5"
              :autofocus="false"
              clearable
            />

            <NumberInput
              v-model="lineQuantity"
              label="Quantity"
              :min="0"
              :max="999"
              :step="1"
              :autofocus="false"
            />
          </div>

          <div class="invoice-summary">
            <div class="summary-row">
              <span>Subtotal</span>
              <span class="model-readout">{{ formatMoney(lineSubtotal) }}</span>
            </div>
            <div class="summary-row">
              <span>VAT (21%)</span>
              <span class="model-readout">{{ formatMoney(lineVat) }}</span>
            </div>
            <div class="summary-row summary-row--total">
              <span>Line total</span>
              <span class="summary-total-value">{{ formatMoney(lineTotal) }}</span>
            </div>
          </div>

          <div class="invoice-footer">
            <span class="model-readout">
              baseline: {{ formatMoney(activeCurrencyConfig.baselineUnitPrice) }} | modified: {{ isUnitPriceDirty }}
            </span>
            <Btn
              label="Revert unit price"
              size="xs"
              outlined
              no-uppercase
              :disabled="!isUnitPriceDirty"
              @click="resetUnitPrice"
            />
          </div>
        </div>
      </PlaygroundSection>
    </template>
  </ComponentPlayground>
</template>

<style scoped lang="scss">
.input-stage {
  display: flex;
  width: 100%;
  max-width: 24rem;
  flex-direction: column;
  gap: 0.75rem;
}

.invoice-wrap {
  display: flex;
  width: 100%;
  max-width: 36rem;
  flex-direction: column;
  gap: 0.875rem;
}

.currency-switch {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.invoice-inputs {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
  gap: 0.75rem;
}

.invoice-summary {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  border-radius: 0.5rem;
  border: 1px solid var(--color-line-soft);
  background-color: var(--color-surface-alt);
  padding: 0.75rem 1rem;
  font-size: 0.875rem;
}

.summary-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--color-muted);

  &--total {
    border-top: 1px solid var(--color-line-soft);
    padding-top: 0.5rem;
    font-weight: 600;
    color: var(--color-ink);
  }
}

.summary-total-value {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.875rem;
  color: var(--color-ink);
}

.invoice-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.model-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: var(--color-subtle);
}
</style>
