<script setup lang="ts" vapor>
const ready = ref(false)
const { localesByCode, currentLocaleCode, handleSetLocale } = useLocale()

const date = ref<Datetime>('2026-03-14T12:00:00.000Z')
const amount = ref<number | null>(1234.5)
const price = ref<number | null>(1234.5)
const picked = ref<Datetime>('2026-03-14T10:00:00.000Z')

// A locale switch re-formats what the inputs show; it must not emit a new value
const emits = reactive({ date: 0, amount: 0, price: 0, picked: 0 })

// A string date with a fixed value format and a Temporal.PlainDate model without one
const editDate = ref<string | null>('2026-05-20')
const dayjsDate = shallowRef<Temporal.PlainDate>(Temporal.PlainDate.from('2026-12-09'))
const dateUpdates = ref<Array<string | null>>([])
const dayjsUpdates = ref(0)

function setDayjsDate() {
  dayjsDate.value = Temporal.PlainDate.from('2026-05-20')
}

const modelJson = computed(() => JSON.stringify({
  date: date.value,
  amount: amount.value,
  price: price.value,
  picked: picked.value,
}))

function switchTo(code: string) {
  const locale = localesByCode.value[code]

  if (locale) {
    handleSetLocale(locale)
  }
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-3 p-4"
    data-testid="release-cross-cutting-locale"
    :data-ready="ready"
    :data-locale="currentLocaleCode"
  >
    <p>Přepnutí jazyka na živé stránce: masky, měna, dny v týdnu a překlady UI vrstvy.</p>

    <div class="flex gap-2">
      <button
        data-example-control
        type="button"
        @click="switchTo('en-US')"
      >
        Switch to English
      </button>
      <button
        data-example-control
        type="button"
        @click="switchTo('cs-CZ')"
      >
        Switch to Czech
      </button>
    </div>

    <output
      data-example-output
      data-testid="release-locale-translation"
    >{{ $t('general.increase') }}</output>

    <DateInput
      v-model="date"
      data-testid="release-locale-date"
      label="Locale date"
      layout="regular"
      @update:model-value="emits.date++"
    />

    <NumberInput
      v-model="amount"
      data-testid="release-locale-number"
      label="Locale number"
      layout="regular"
      :fraction-digits="1"
      :debounce="0"
      @update:model-value="emits.amount++"
    />

    <CurrencyInput
      v-model="price"
      data-testid="release-locale-currency"
      label="Locale currency"
      layout="regular"
      :fraction-digits="2"
      :debounce="0"
      @update:model-value="emits.price++"
    />

    <div data-testid="release-locale-picker">
      <DatePicker
        v-model="picked"
        @update:model-value="emits.picked++"
      />
    </div>

    <div class="flex flex-wrap gap-2">
      <button
        data-example-control
        type="button"
        @click="editDate = null"
      >
        Empty date
      </button>
      <button
        data-example-control
        type="button"
        @click="editDate = '2026-05-20'"
      >
        Set date
      </button>
      <button
        data-example-control
        type="button"
        @click="setDayjsDate"
      >
        Set Dayjs date
      </button>
    </div>

    <DateInput
      v-model="editDate"
      data-testid="release-locale-edit-date"
      label="Locale edit date"
      layout="regular"
      format="YYYY-MM-DD"
      :utc="false"
      @update:model-value="dateUpdates.push($event as string | null)"
    />
    <output
      data-example-output
      data-testid="release-locale-edit-date-updates"
    >{{ JSON.stringify(dateUpdates) }}</output>

    <DateInput
      v-model="dayjsDate"
      data-testid="release-locale-dayjs-date"
      label="Locale Dayjs date"
      layout="regular"
      :utc="false"
      @update:model-value="dayjsUpdates++"
    />
    <output
      data-example-output
      data-testid="release-locale-dayjs-date-updates"
    >{{ dayjsUpdates }}</output>

    <output
      data-example-output
      data-testid="release-locale-model"
    >{{ modelJson }}</output>
    <output
      data-example-output
      data-testid="release-locale-emits"
    >{{ JSON.stringify(emits) }}</output>
  </section>
</template>
