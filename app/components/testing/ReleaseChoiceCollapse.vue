<script setup lang="ts" vapor>
const ready = ref(false)
const defaultOpen = ref(false)
const instantOpen = ref(false)
const instantHeight = ref(60)
const slottedOpen = ref(false)
const headerActions = ref(0)
const fixedOpen = ref(false)
const overflowOpen = ref(false)
const overflowAutoOpen = ref(false)
const startOpen = ref(true)
const guardedOpen = ref(false)
const guardedChanges = ref(0)
const guardedPending = ref(false)
let settleGuard: ((value: void | false) => void) | undefined

function guardOpening() {
  guardedPending.value = true

  return new Promise<void | false>(resolve => settleGuard = resolve)
}

function settleGuardedOpening(value: void | false) {
  settleGuard?.(value)
  settleGuard = undefined
  guardedPending.value = false
}

const flushInner = { contentInner: 'p-0' }

onMounted(() => ready.value = true)
</script>

<template>
  <section
    class="flex flex-col gap-3"
    data-testid="choice-collapse"
    :data-ready="ready"
  >
    <div class="flex flex-wrap gap-2">
      <button
        data-example-control
        @click="instantHeight = 150"
      >
        Grow instant collapse content
      </button>
    </div>

    <Collapse
      v-model="defaultOpen"
      title="Animated collapse"
      :ui="flushInner"
      data-testid="choice-collapse-default"
    >
      <div
        style="height: 80px"
        data-testid="choice-collapse-default-content"
      >
        Animated collapse content
      </div>
    </Collapse>
    <output
      data-example-output
      data-testid="choice-collapse-default-open"
    >{{ String(defaultOpen) }}</output>

    <Collapse
      v-model="instantOpen"
      title="Instant collapse"
      no-transition
      :ui="flushInner"
      data-testid="choice-collapse-instant"
    >
      <div
        :style="{ height: `${instantHeight}px` }"
        data-testid="choice-collapse-instant-content"
      >
        Instant collapse content
      </div>
    </Collapse>

    <Collapse
      v-model="slottedOpen"
      :ui="flushInner"
      data-testid="choice-collapse-slotted"
    >
      <template #header="{ isOpen, onClick, ui }">
        <CollapseHeader
          :is-open
          :ui
          title="Slotted header collapse"
          @click="onClick"
        >
          <template #append>
            <button
              data-example-control
              @click.stop="headerActions++"
            >
              Header action
            </button>
          </template>
        </CollapseHeader>
      </template>
      <div style="height: 40px">
        Slotted header content
      </div>
    </Collapse>
    <output
      data-example-output
      data-testid="choice-collapse-slotted-state"
    >{{ `${slottedOpen}:${headerActions}` }}</output>

    <Collapse
      v-model="fixedOpen"
      title="Fixed height collapse"
      :content-height="120"
      :ui="flushInner"
      data-testid="choice-collapse-fixed"
    >
      <div style="height: 40px">
        Fixed height collapse content
      </div>
    </Collapse>

    <Collapse
      v-model="overflowOpen"
      title="Overflowing fixed height collapse"
      :content-height="40"
      :ui="flushInner"
      data-testid="choice-collapse-overflow"
    >
      <div style="height: 100px; flex-shrink: 0">
        Content taller than the fixed height
      </div>
    </Collapse>

    <Collapse
      v-model="overflowAutoOpen"
      title="Overflowing auto-adjusted collapse"
      :content-height="40"
      auto-adjust-height
      :ui="flushInner"
      data-testid="choice-collapse-overflow-auto"
    >
      <div style="height: 100px; flex-shrink: 0">
        Auto-adjusted content taller than the fixed height
      </div>
    </Collapse>

    <Collapse
      v-model="startOpen"
      title="Initially open fixed height collapse"
      :content-height="120"
      :ui="flushInner"
      data-testid="choice-collapse-fixed-open"
    >
      <div style="height: 40px">
        Initially open fixed height content
      </div>
    </Collapse>

    <div class="flex flex-wrap gap-2">
      <button
        data-example-control
        @click="settleGuardedOpening(undefined)"
      >
        Allow guarded opening
      </button>
      <button
        data-example-control
        @click="settleGuardedOpening(false)"
      >
        Refuse guarded opening
      </button>
    </div>
    <Collapse
      v-model="guardedOpen"
      title="Guarded collapse"
      :before-show-fnc="guardOpening"
      :ui="flushInner"
      data-testid="choice-collapse-guarded"
      @update:model-value="guardedChanges++"
    >
      <div
        style="height: 40px"
        data-testid="choice-collapse-guarded-content"
      >
        Guarded collapse content
      </div>
    </Collapse>
    <output
      data-example-output
      data-testid="choice-collapse-guarded-state"
    >{{ `${guardedOpen}:${guardedChanges}:${guardedPending}` }}</output>
  </section>
</template>
