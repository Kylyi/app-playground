<script setup lang="ts" vapor>
type ICard = { id: string, label: string }

const ready = ref(false)
const todo = ref<ICard[]>([
  { id: 'a', label: 'Alpha' },
  { id: 'b', label: 'Bravo' },
  { id: 'c', label: 'Charlie' },
  { id: 'd', label: 'Delta' },
])
const done = ref<ICard[]>([
  { id: 'e', label: 'Echo' },
  { id: 'f', label: 'Foxtrot' },
])
const row = ref<ICard[]>([
  { id: 'g', label: 'Golf' },
  { id: 'h', label: 'Hotel' },
])
const emptyRow = ref<ICard[]>([])
const events = ref<string[]>([])
const soloTag = ref('button')
const soloItem = { id: 'solo', label: 'Solo item' }
let appended = 0

function append(name: 'todo' | 'done') {
  appended++
  const list = name === 'todo' ? todo : done
  list.value = [...list.value, { id: `n${appended}`, label: `New ${appended}` }]
}

// Each entry names the emitted item, so a wrong payload cannot pass
function logInsert(name: string, payload: { item: ICard, idx: number }) {
  events.value = [...events.value, `insert:${name}:${payload.item.id}@${payload.idx}`]
}

function logRemove(name: string, item: ICard) {
  events.value = [...events.value, `remove:${name}:${item.id}`]
}

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-movement-dnd"
    :data-ready="ready"
  >
    <p>
      DraggableContainer: myší přesuň položku v seznamu nebo mezi seznamy; model a DOM musí souhlasit.
    </p>
    <div class="flex flex-wrap gap-2">
      <button
        data-example-control
        @click="append('todo')"
      >
        Append to todo
      </button>
      <button
        data-example-control
        @click="append('done')"
      >
        Append to done
      </button>
      <button
        data-example-control
        @click="soloTag = soloTag === 'button' ? 'div' : 'button'"
      >
        Toggle item tag
      </button>
    </div>

    <div class="release-dnd-lists">
      <DraggableContainer
        v-model:items="todo"
        :parent="{ id: 'todo' }"
        data-testid="release-dnd-todo"
        class="release-dnd-list"
        @insert:item="logInsert('todo', $event)"
        @remove:item="logRemove('todo', $event)"
      >
        <template #default="{ item }">
          <span
            class="release-dnd-card"
            :data-card-id="item.id"
          >{{ item.label }}</span>
        </template>
      </DraggableContainer>

      <DraggableContainer
        v-model:items="done"
        :parent="{ id: 'done' }"
        data-testid="release-dnd-done"
        class="release-dnd-list"
        @insert:item="logInsert('done', $event)"
        @remove:item="logRemove('done', $event)"
      >
        <template #default="{ item }">
          <span
            class="release-dnd-card"
            :data-card-id="item.id"
          >{{ item.label }}</span>
        </template>
      </DraggableContainer>
    </div>

    <div class="release-dnd-rows">
      <DraggableContainer
        v-model:items="row"
        direction="horizontal"
        data-testid="release-dnd-row"
        class="release-dnd-row"
        @insert:item="logInsert('row', $event)"
        @remove:item="logRemove('row', $event)"
      >
        <template #default="{ item }">
          <span
            class="release-dnd-chip"
            :data-card-id="item.id"
          >{{ item.label }}</span>
        </template>
      </DraggableContainer>

      <DraggableContainer
        v-model:items="emptyRow"
        direction="horizontal"
        data-testid="release-dnd-empty-row"
        class="release-dnd-row"
        @insert:item="logInsert('empty-row', $event)"
        @remove:item="logRemove('empty-row', $event)"
      >
        <template #default="{ item }">
          <span
            class="release-dnd-chip"
            :data-card-id="item.id"
          >{{ item.label }}</span>
        </template>
      </DraggableContainer>
    </div>

    <DraggableItem
      :item="soloItem"
      :tag="soloTag"
      type="button"
      data-testid="release-dnd-solo"
    >
      {{ soloItem.label }}
    </DraggableItem>

    <output
      data-example-output
      aria-label="Todo model"
      data-testid="release-dnd-todo-model"
    >{{ JSON.stringify(todo.map(item => item.id)) }}</output>
    <output
      data-example-output
      aria-label="Done model"
      data-testid="release-dnd-done-model"
    >{{ JSON.stringify(done.map(item => item.id)) }}</output>
    <output
      data-example-output
      aria-label="Row models"
      data-testid="release-dnd-row-model"
    >{{ JSON.stringify([row.map(item => item.id), emptyRow.map(item => item.id)]) }}</output>
    <output
      data-example-output
      aria-label="Container events"
      data-testid="release-dnd-events"
    >{{ events.join(',') }}</output>
  </section>
</template>

<style scoped>
/* No height cap: a container that cannot scroll keeps item rects stable while
   the drag's auto-scroll runs near its edges. */
.release-dnd-lists {
  margin-block: 1rem;
  display: flex;
  align-items: flex-start;
  gap: 2rem;
}

.release-dnd-list {
  min-height: 2.5rem;
  width: 14rem;
  outline-style: solid;
  outline-width: 1px;
  outline-color: oklch(62.3% 0.214 259.815);
}

.release-dnd-rows {
  margin-block: 1rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.release-dnd-row {
  min-height: 2.5rem;
  width: 30rem;
  outline-style: solid;
  outline-width: 1px;
  outline-color: oklch(62.3% 0.214 259.815);
}

.release-dnd-card {
  display: block;
  height: 2.5rem;
  background-color: oklch(93.2% 0.032 255.585);
  padding-inline: 0.75rem;
  line-height: 2.5rem;
}

.release-dnd-chip {
  display: block;
  height: 2.5rem;
  width: 7rem;
  background-color: oklch(93.2% 0.032 255.585);
  padding-inline: 0.75rem;
  line-height: 2.5rem;
}
</style>
