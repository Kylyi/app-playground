<script setup lang="ts" vapor>
// Section: a custom #loading slot follows the loading prop like the default
// Skeleton, and blank checks keep a numeric 0 title/subtitle.
// InputBlock: noBold reaches the readonly MiniCard; the v-show editor stays
// hidden while not editable (?editable=1 starts editable).
// Item: the tag prop picks the rendered element.
const route = useRoute()

const loading = ref(route.query.loading === '1')
const editable = ref(route.query.editable === '1')
const editorValue = ref('Editor value')
const itemClicks = ref(0)
const ready = ref(false)

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-4"
    data-testid="field-shell-section-example"
    :data-ready="ready"
  >
    <button
      data-example-control
      data-testid="field-shell-toggle-loading"
      type="button"
      @click="loading = !loading"
    >
      Toggle section loading
    </button>
    <output data-testid="field-shell-loading-state">{{ loading }}</output>

    <Section
      title="Custom loading section"
      :loading
      data-testid="field-shell-custom-loading-section"
    >
      <span>Custom loading content</span>
      <template #loading>
        <span data-testid="field-shell-custom-loading">Custom loading</span>
      </template>
    </Section>

    <Section
      title="Fallback loading section"
      :loading
      data-testid="field-shell-fallback-loading-section"
    >
      <span>Fallback loading content</span>
    </Section>

    <Section
      :title="0"
      :subtitle="0"
      data-testid="field-shell-zero-section"
    >
      <span>Zero section content</span>
    </Section>

    <Section
      :title="false"
      :subtitle="false"
      data-testid="field-shell-false-section"
    >
      <span>False section content</span>
    </Section>

    <Section
      title=""
      subtitle=""
      data-testid="field-shell-empty-section"
    >
      <span>Empty section content</span>
    </Section>

    <Section
      :title="null"
      :subtitle="null"
      data-testid="field-shell-null-section"
    >
      <span>Null section content</span>
    </Section>

    <!-- InputBlock applies $attrs to both of its roots, so the hooks are on wrappers -->
    <div data-testid="field-shell-bold-block">
      <InputBlock
        label="Bold block"
        value="Bold value"
      />
    </div>
    <div data-testid="field-shell-no-bold-block">
      <InputBlock
        label="No bold block"
        value="Plain value"
        no-bold
      />
    </div>

    <button
      data-example-control
      data-testid="field-shell-toggle-editable"
      type="button"
      @click="editable = !editable"
    >
      Toggle block editable
    </button>
    <div data-testid="field-shell-editable-block">
      <InputBlock
        label="Editable block"
        :value="editorValue"
        :editable
      >
        <input
          v-model="editorValue"
          data-testid="field-shell-block-editor"
          aria-label="Block editor"
        >
      </InputBlock>
    </div>

    <Item
      tag="button"
      type="button"
      data-testid="field-shell-item-button"
      @click="itemClicks++"
    >
      Item as button
    </Item>
    <output data-testid="field-shell-item-clicks">{{ itemClicks }}</output>
  </section>
</template>
