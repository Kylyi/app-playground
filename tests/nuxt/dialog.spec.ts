import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it } from 'vitest'
import Dialog from '../../packages/UI/app/components/Dialog/Dialog.vue'

it('retargets explicit listeners and keeps the exposed controls independent', async ({ onTestFinished }) => {
  const first = document.createElement('button')
  const second = document.createElement('button')
  const wrapper = await mountSuspended(Dialog, {
    props: { title: 'Actions', target: first, noTransition: true },
  })
  onTestFinished(() => wrapper.unmount())
  first.click()
  await nextTick()
  expect(wrapper.vm.isOpen).toBe(true)
  expect(wrapper.vm.getFloatingEl()).toBeInstanceOf(HTMLElement)
  wrapper.vm.hide(true)
  await nextTick()
  await wrapper.setProps({ target: second, trigger: 'contextmenu' })
  first.click()
  second.click()
  await nextTick()
  expect(wrapper.vm.isOpen).toBe(false)
  const event = new MouseEvent('contextmenu', { cancelable: true })
  second.dispatchEvent(event)
  await nextTick()
  expect(event.defaultPrevented).toBe(true)
  expect(wrapper.vm.isOpen).toBe(true)
  wrapper.vm.toggle()
  await nextTick()
  await nextTick()
  expect(wrapper.vm.isOpen).toBe(false)
  wrapper.vm.show()
  await nextTick()
  expect(wrapper.vm.isOpen).toBe(true)
})
