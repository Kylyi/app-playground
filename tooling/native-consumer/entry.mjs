import { createVaporApp, unref, vaporInteropPlugin } from 'vue'
import { createPinia, disposePinia } from 'pinia'
import { applyPlugin, createNuxtApp } from '#app/nuxt'
import routerPlugin from '#native-router'
import i18nPlugin from '#native-i18n'
import devicePlugin from '#native-device'
import ripplePlugin from '../../packages/UI/app/plugins/ripple.client'
import tooltipPlugin from '../../packages/UI/app/plugins/tooltip-host'
import floatingPlugin from '../../packages/UI/app/plugins/floating-ui-esc.client'
import pageSizePlugin from '../../packages/UI/app/plugins/page-size.client'
import { useUIStore } from '#imports'
import '#build/fetch'
import '#build/css'
// The UI layer's icon and Tailwind stylesheets, which Nuxt normally imports through the generated plugin entry
// (the `tailwind` module's `gentl-ui-styles` plugin)
import 'virtual:gentl-ui-icons.css'
import '#build/gentl-ui/tailwind.css'
import NativeApp from './NativeApp.vue'

// Use the real framework services required by the Nuxt layers. The root is a
// Vapor app; vaporInteropPlugin renders the @ui-sdk/vue (VDOM) parts some UI
// components are built on, until ui-sdk supports Vapor.
async function bootstrap() {
  const app = createVaporApp(NativeApp)
  app.use(vaporInteropPlugin)
  const nuxtApp = createNuxtApp({ vueApp: app })
  const pinia = createPinia()
  app.use(pinia)
  nuxtApp.provide('pinia', pinia)
  await applyPlugin(nuxtApp, routerPlugin)
  await applyPlugin(nuxtApp, i18nPlugin)
  // This entry owns startup instead of Nuxt's generated locale/preload plugins.
  await nuxtApp.$i18n.loadLocaleMessages(unref(nuxtApp.$i18n.locale))
  await applyPlugin(nuxtApp, devicePlugin)
  await applyPlugin(nuxtApp, tooltipPlugin)
  await applyPlugin(nuxtApp, ripplePlugin)
  await applyPlugin(nuxtApp, floatingPlugin)
  await applyPlugin(nuxtApp, pageSizePlugin)
  await nuxtApp.callHook('app:created', app)
  nuxtApp.isHydrating = false
  await nuxtApp.callHook('app:beforeMount', app)
  // Mount directly so component injection resolves through its local owner.
  // An enclosing runWithContext would prefer global app providers instead.
  app.mount('#__nuxt')
  await nuxtApp.callHook('app:mounted', app)

  document.documentElement.dataset.nativeApp = 'true'
  document.documentElement.dataset.interop = String(Boolean(app._context.vapor))
  const uiStore = nuxtApp.runWithContext(() => useUIStore())
  document.querySelector('[data-testid="unmount-native-app"]').addEventListener('click', () => {
    app.unmount()
    disposePinia(pinia)
    nuxtApp._scope.stop()
    const previous = uiStore.lastPointerDownEvent
    document.documentElement.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    document.documentElement.dataset.listenersDisposed = String(uiStore.lastPointerDownEvent === previous)
    document.documentElement.dataset.nativeApp = 'false'
  })
}

void bootstrap().catch(error => {
  console.error(error)
  document.documentElement.dataset.nativeApp = 'failed'
})
