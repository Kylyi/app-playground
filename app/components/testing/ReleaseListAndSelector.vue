<script setup lang="ts" vapor>
import type { IListItem } from '#layers/ui/app/components/List/types/list-item.type'
import type { IListItemToAdd } from '#layers/ui/app/components/List/types/list-item-to-add.type'
import type { IListProps } from '#layers/ui/app/components/List/types/list-props.type'

const ready = ref(false)

// Locked rows: the first and the third, so prefocus and arrow moves both meet one
const rows = [
  { id: 'a', label: 'Alpha', locked: true },
  { id: 'b', label: 'Bravo' },
  { id: 'c', label: 'Charlie', locked: true },
  { id: 'd', label: 'Delta' },
  { id: 'e', label: 'Echo' },
]
const lockedRows = rows.map(row => ({ ...row, locked: true }))
const searchConfig: IListProps['searchConfig'] = { inputProps: { autofocus: false } }
const sortingConfig: IListProps['sortingConfig'] = { enabled: false }
const singleSelection: IListProps['selectionConfig'] = { enabled: true, emitKey: true }
const multiSelection: IListProps['selectionConfig'] = { enabled: true, emitKey: true, multi: true, useCheckbox: true }

function isLocked(item: IListItem) {
  return !!item.ref.locked
}

const singleValue = ref<string>()
const multiValue = ref<string[]>(['a'])
const allLockedValue = ref<string>()

// Collapsed groups: the List renders only its group headers
const teamRows = [
  { id: 't1', label: 'Anna', team: 'Team A' },
  { id: 't2', label: 'Bara', team: 'Team B' },
]
const collapsedGroupBy: IListProps['groupBy'] = [{ field: 'team', name: 'team', initialCollapsed: true }]
const allGroupsValue = ref<string>()

// A transform that uses its documented second argument to relabel the added row
const addedPayload = ref('')
const addConfig: IListProps['addConfig'] = {
  enabled: true,
  transformAddedItem: (item, transformFnc) => {
    transformFnc(({ item: listItem }) => {
      listItem.label = `${listItem.label} (custom)`

      return listItem
    })

    return { id: `new-${item.label}`, label: item.label }
  },
}

function handleAdd(item: IListItemToAdd) {
  addedPayload.value = JSON.stringify({ id: item.id, label: item.label })
}

// Selector
const options = [
  { id: 1, label: 'Alpha', locked: true },
  { id: 2, label: 'Bravo' },
  { id: 3, label: 'Charlie', locked: true },
  { id: 4, label: 'Delta' },
]
const selectorListProps = { disabledFnc: isLocked, dense: true, sortingConfig }
const selectorValue = ref<number>()
const chipsValue = ref<number[]>([2, 4])
const longValue = ref(1)
const longOptions = [{ id: 1, label: 'A very long selected option label that does not fit into the narrow field' }]

onMounted(() => ready.value = true)
</script>

<template>
  <section
    data-testid="release-list-and-selector"
    :data-ready="ready"
    flex="~ col gap-6"
    p="4"
  >
    <h1>List and Selector: disabled rows, added rows and Selector props</h1>

    <div
      data-testid="list-disabled"
      w="280px"
    >
      <p>Single List. Alpha and Charlie are disabled: keyboard and hover must pass over them.</p>
      <List
        v-model:selection="singleValue"
        :items="rows"
        :disabled-fnc="isLocked"
        :search-config
        :sorting-config
        :selection-config="singleSelection"
        :ui="{ containerStyle: () => ({ height: '240px' }) }"
      />
      <output data-testid="list-disabled-value">{{ singleValue ?? 'none' }}</output>
    </div>

    <div
      data-testid="list-disabled-multi"
      w="280px"
    >
      <p>Multi List with the disabled Alpha preselected (and so prefocused on mount).</p>
      <List
        v-model:selection="multiValue"
        :items="rows"
        :disabled-fnc="isLocked"
        :search-config
        :sorting-config
        :selection-config="multiSelection"
        :ui="{ containerStyle: () => ({ height: '240px' }) }"
      />
      <output data-testid="list-disabled-multi-value">{{ JSON.stringify(multiValue) }}</output>
    </div>

    <div
      data-testid="list-all-disabled"
      w="280px"
    >
      <p>Every row is disabled: moving must end without focusing a row.</p>
      <List
        v-model:selection="allLockedValue"
        :items="lockedRows"
        :disabled-fnc="isLocked"
        :search-config
        :sorting-config
        :selection-config="singleSelection"
        :ui="{ containerStyle: () => ({ height: '240px' }) }"
      />
      <output data-testid="list-all-disabled-value">{{ allLockedValue ?? 'none' }}</output>
    </div>

    <div
      data-testid="list-all-groups"
      w="280px"
    >
      <p>Every group is collapsed, so only group headers are left: moving must end without focusing a row.</p>
      <List
        v-model:selection="allGroupsValue"
        :items="teamRows"
        :group-by="collapsedGroupBy"
        :search-config
        :sorting-config
        :selection-config="singleSelection"
        :ui="{ containerStyle: () => ({ height: '120px' }) }"
      />
      <output data-testid="list-all-groups-value">{{ allGroupsValue ?? 'none' }}</output>
    </div>

    <div
      data-testid="list-transform"
      w="280px"
    >
      <p>Type a new value and pick the new row: transformAddedItem relabels it through its callback.</p>
      <List
        :items="rows"
        :search-config
        :sorting-config
        :selection-config="singleSelection"
        :add-config
        :ui="{ containerStyle: () => ({ height: '240px' }) }"
        @add:item="handleAdd"
      />
      <output data-testid="list-transform-added">{{ addedPayload || 'none' }}</output>
    </div>

    <div
      data-testid="selector-disabled"
      w="280px"
    >
      <p>Selector with listProps.disabledFnc (Alpha, Charlie) and listProps.dense.</p>
      <Selector
        v-model="selectorValue"
        :options
        :list-props="selectorListProps"
        emit-key
        label="Disabled options"
      />
      <output data-testid="selector-disabled-value">{{ selectorValue ?? 'none' }}</output>
    </div>

    <div
      data-testid="selector-no-remove"
      w="280px"
    >
      <p>Multi Selector with no-items-remove: chips have no remove button.</p>
      <Selector
        v-model="chipsValue"
        :options
        multi
        emit-key
        no-items-remove
        label="Chips without remove"
      />
    </div>

    <div
      data-testid="selector-removable"
      w="280px"
    >
      <p>The same multi Selector without no-items-remove.</p>
      <Selector
        v-model="chipsValue"
        :options
        multi
        emit-key
        label="Removable chips"
      />
    </div>

    <div
      data-testid="selector-truncated"
      w="220px"
    >
      <Selector
        v-model="longValue"
        :options="longOptions"
        emit-key
        label="Truncated"
      >
        <template #append>
          <span data-testid="append-shown">Append</span>
        </template>
      </Selector>
    </div>

    <div
      data-testid="selector-no-truncate"
      w="220px"
    >
      <p>no-truncate and no-append: the value wraps and the append slot is not rendered.</p>
      <Selector
        v-model="longValue"
        :options="longOptions"
        emit-key
        no-truncate
        no-append
        label="Not truncated"
      >
        <template #append>
          <span data-testid="append-hidden">Append</span>
        </template>
      </Selector>
    </div>
  </section>
</template>
