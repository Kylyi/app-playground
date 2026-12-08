<script setup lang="ts" vapor>
const route = useRoute()
const localePath = useLocalePath()
const ready = ref(false)
const loading = ref(route.query.loading === 'true')
const clicks = ref(0)
const plainClicks = ref(0)
const linkClicks = ref(0)
const submits = ref(0)
const query = ref('')
const burgerOpen = ref(route.query.burger === 'true')
const burgerSubmits = ref(0)
const confirmationModel = ref(false)
const confirmationCleanups = ref(0)
const confirmation = useTemplateRef<{
  showTemporarily: (onCleanup?: () => void) => void
}>('confirmation')
onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-actions-buttons"
    :data-ready="ready"
    flex="~ col gap-4"
  >
    <p>
      Btn ve formuláři: výchozí type="button" neodesílá formulář a loading blokuje
      klávesnici, implicitní odeslání i navigaci.
    </p>
    <button
      data-example-control
      type="button"
      @click="loading = !loading"
    >
      Toggle loading
    </button>

    <form
      data-testid="release-actions-form"
      flex="~ wrap gap-2 items-center"
      @submit.prevent="submits++"
    >
      <input
        v-model="query"
        name="query"
        aria-label="Query"
        data-testid="release-actions-input"
      >
      <Btn
        outlined
        type="submit"
        label="Save form"
        :loading
        data-testid="release-actions-submit"
        @click="clicks++"
      />
      <Btn
        outlined
        label="Plain in form"
        data-testid="release-actions-plain"
        @click="plainClicks++"
      />
      <Btn
        outlined
        label="Loading link"
        :to="{ path: localePath({ path: '/release-actions' }), query: { visited: 'true' } }"
        :loading
        data-testid="release-actions-link"
        @click="linkClicks++"
      />
    </form>
    <output
      data-example-output
      data-testid="release-actions-counts"
    >clicks:{{ clicks }} submits:{{ submits }} plain:{{ plainClicks }} link:{{ linkClicks }}</output>

    <form
      data-testid="release-actions-burger-form"
      flex="~ gap-2 items-center"
      @submit.prevent="burgerSubmits++"
    >
      <Burger
        v-model="burgerOpen"
        data-testid="release-actions-burger"
      />
    </form>
    <output
      data-example-output
      data-testid="release-actions-burger-state"
    >open:{{ burgerOpen }} submits:{{ burgerSubmits }}</output>

    <div
      flex="~ gap-6 items-center"
      p="x-24"
    >
      <CopyBtn
        data-testid="release-actions-copy-object"
        :model-value="{ id: 7, label: 'copy-me' }"
        label="Copy object"
      />
      <CopyBtn
        data-testid="release-actions-copy-text"
        model-value="Plain text value"
        label="Copy text"
      />
    </div>

    <div
      relative
      flex="~ gap-2 items-center"
      p="x-24"
    >
      <button
        data-example-control
        type="button"
        @click="confirmation?.showTemporarily(() => confirmationCleanups++)"
      >
        Show confirmation
      </button>
      <BtnConfirmation
        ref="confirmation"
        v-model="confirmationModel"
        label="Saved for a moment"
        position="right"
      />
    </div>
    <output
      data-example-output
      data-testid="release-actions-confirmation-state"
    >model:{{ confirmationModel }} cleanups:{{ confirmationCleanups }}</output>
  </section>
</template>
