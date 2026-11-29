<script setup lang="ts">
// Prototype: Gentl `Selector` next to a UI SDK combobox and menu, styled with Uno.
// Imports are explicit on purpose: the @ui-sdk/vue Nuxt module registers unprefixed
// `Menu`, `Dialog`, `Tooltip`, `Tabs`, `Tree`, `Drawer`... which collide with Gentl's.
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '@ui-sdk/vue/combobox'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@ui-sdk/vue/menu'

const ROW = 32
const options = Array.from({ length: 10_000 }, (_, i) => ({ id: `item-${i + 1}`, label: `Item ${i + 1}` }))

// Gentl
const gentlValue = ref<string>()

// UI SDK: the combobox owns keys, filtering, aria and the popup; we only window the rows
const sdkValue = ref<string | null>(null)
const scrollerEl = useTemplateRef<HTMLDivElement>('scrollerEl')
const { y: scrollTop } = useScroll(scrollerEl)
const { height: viewport } = useElementSize(scrollerEl)

const sdkItems = options.map(o => ({ value: o.id, label: o.label }))

function visible(items: typeof sdkItems) {
  const start = Math.max(0, Math.floor(scrollTop.value / ROW) - 4)
  const end = Math.min(items.length, Math.ceil((scrollTop.value + (viewport.value || 288)) / ROW) + 4)

  return items.slice(start, end).map((item, offset) => ({ item, index: start + offset }))
}

function onHighlight(_value: unknown, { index }: { index: number }) {
  const el = scrollerEl.value
  if (!el || index < 0) {
    return
  }

  const top = index * ROW
  if (top < el.scrollTop) {
    el.scrollTop = top
  } else if (top + ROW > el.scrollTop + el.clientHeight) {
    el.scrollTop = top + ROW - el.clientHeight
  }
}

const lastAction = ref('')
</script>

<template>
  <div
    flex="~ col gap-8"
    p="8"
    max-w="2xl"
  >
    <h1 text="xl" font="bold">
      UI SDK prototype
    </h1>

    <section flex="~ col gap-2">
      <h2 font="semibold">
        Gentl Selector (10,000 options)
      </h2>
      <Selector
        v-model="gentlValue"
        :options="options"
        option-key="id"
        option-label="label"
        emit-key
        label="Gentl"
        data-test="gentl-selector"
      />
      <span text="sm" data-test="gentl-value">Value: {{ gentlValue ?? '-' }}</span>
    </section>

    <section flex="~ col gap-2">
      <h2 font="semibold">
        UI SDK Combobox (10,000 options)
      </h2>
      <Combobox
        v-model="sdkValue"
        :items="sdkItems"
        @highlight="onHighlight"
      >
        <ComboboxInput
          placeholder="Search 10,000 items..."
          aria-label="UI SDK"
          class="h-9 w-full rounded border border-ca px-2 outline-none focus:border-primary"
          data-test="sdk-input"
        />
        <ComboboxContent
          :side-offset="4"
          class="w-$anchor-width rounded border border-ca bg-white shadow-lg dark:bg-darker"
        >
          <ComboboxEmpty class="p-2 text-sm text-ca">
            No items found.
          </ComboboxEmpty>
          <div
            ref="scrollerEl"
            class="max-h-72 overflow-auto"
          >
            <ComboboxList v-slot="{ state }">
              <div
                relative
                :style="{ height: `${state.items.length * ROW}px` }"
              >
                <ComboboxItem
                  v-for="{ item, index } in visible(state.items as typeof sdkItems)"
                  :key="item.value"
                  :value="item.value"
                  :label="item.label"
                  :index="index"
                  class="absolute inset-x-0 flex cursor-pointer items-center px-2 data-[highlighted]:bg-primary/10 data-[selected]:font-semibold"
                  :style="{ top: `${index * ROW}px`, height: `${ROW}px` }"
                >
                  {{ item.label }}
                </ComboboxItem>
              </div>
            </ComboboxList>
          </div>
        </ComboboxContent>
      </Combobox>
      <span text="sm" data-test="sdk-value">Value: {{ sdkValue ?? '-' }}</span>
    </section>

    <section flex="~ col gap-2">
      <h2 font="semibold">
        UI SDK Menu
      </h2>
      <Menu @action="(value: string) => lastAction = value">
        <MenuTrigger
          class="self-start rounded bg-primary px-3 py-1.5 text-white"
          data-test="sdk-menu-trigger"
        >
          Actions
        </MenuTrigger>
        <MenuContent
          :side-offset="4"
          class="min-w-40 rounded border border-ca bg-white p-1 shadow-lg dark:bg-darker"
        >
          <MenuItem
            v-for="action in ['Edit', 'Duplicate', 'Archive']"
            :key="action"
            :value="action"
            class="cursor-pointer rounded px-2 py-1 outline-none data-[highlighted]:bg-primary/10"
          >
            {{ action }}
          </MenuItem>
          <MenuSeparator class="my-1 h-px bg-ca" />
          <MenuItem
            value="Delete"
            class="cursor-pointer rounded px-2 py-1 text-negative outline-none data-[highlighted]:bg-negative/10"
          >
            Delete
          </MenuItem>
        </MenuContent>
      </Menu>
      <span text="sm" data-test="sdk-action">Last action: {{ lastAction || '-' }}</span>
    </section>
  </div>
</template>
