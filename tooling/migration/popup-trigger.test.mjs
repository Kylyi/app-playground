import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compileTemplate, parse } from '@vue/compiler-sfc'
import { rewriteSfc } from '../../packages/UI/scripts/codemods/popup-trigger.lib.ts'

function migrate(body) {
  const source = `<template>${body}</template>`
  const result = rewriteSfc(source)
  const again = rewriteSfc(result.code)
  assert.equal(again.code, result.code)
  assert.deepEqual(again.moved, [])

  return result
}

test('removes static Dialog manual only on controlled instances', () => {
  const rest = '<Menu manual :target="el" /><MenuProxy manual :target="el" /><Other manual /><dialog manual />'
  const { code, unsafe } = migrate(`<Dialog manual v-model="open" /><Dialog :model-value="visible" :manual="true" />${rest}`)
  assert.equal(code, `<template><Dialog v-model="open" /><Dialog :model-value="visible" />${rest}</template>`)
  assert.deepEqual(unsafe, [])
})

test('moves a simple button and preserves named content and the original scope', () => {
  const { code, unsafe } = migrate('<Btn :label="props.name"><Dialog title="Edit"><template #title>Edit</template>Form</Dialog></Btn>')
  assert.deepEqual(unsafe, [])
  assert.match(code, /#trigger="\{ props: props2 \}"/)
  assert.match(code, /<Btn :label="props.name" v-bind="props2" \/>/)
  assert.match(code, /<template #title>Edit<\/template>Form/)
  const source = parse(code).descriptor.template.content
  assert.deepEqual(compileTemplate({ source, filename: 'Example.vue', id: 'test' }).errors, [])
})

test('leaves explicit targets, triggers and plain controlled dialogs alone', () => {
  const body = '<Dialog :target="button" /><Dialog v-model="open" /><Dialog><template #trigger="{ props }"><Btn v-bind="props" /></template></Dialog>'
  const { moved, unsafe } = migrate(body)
  assert.deepEqual({ moved, unsafe }, { moved: [], unsafe: [] })
})

test('reports ambiguous cases without rewriting them', () => {
  for (const body of [
    '<div><Dialog /></div>',
    '<Btn @click="select"><Dialog /></Btn>',
    '<Btn><Dialog v-if="ready" /></Btn>',
    '<Dialog v-model="open" :manual="flag" />',
    '<Dialog v-model="open" manual :target="el" />',
    '<Dialog manual />',
    '<Dialog v-bind="options" />',
    '<Dialog v-model="open" :[key]="flag" />',
    '<Btn><Dialog><template #[name]>Content</template></Dialog></Btn>',
    '<Btn to="/next"><Dialog /></Btn>',
    '<Btn><Dialog ref="instance" /></Btn>',
    '<Btn><Dialog v-model="open" /></Btn>',
  ]) {
    const { code, unsafe } = migrate(body)
    assert.equal(code, `<template>${body}</template>`)
    assert.equal(unsafe.length, 1, body)
  }
})
