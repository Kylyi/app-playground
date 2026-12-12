# Frontend conventions

## UI library (`packages/UI`, `@gentl/ui`)

- **Strongly prefer components from the UI library** over raw HTML elements when there is a matching primitive (buttons, inputs, dialogs, lists, chips, form fields, layout helpers, etc.). Components live under [`packages/UI/app/components`](../../../packages/UI/app/components); they are registered for Nuxt apps that use the UI layer—use the same names you see in neighboring features (often `Btn`, `Field`, `Dialog`, and similar).
- **Reach for UI first**, then fall back to native markup only when no suitable component exists or the UI team’s component would fight the requirement (rare). This keeps accessibility, theming, and behavior consistent across the product.

### Styling UI components: the `ui` prop

Check the component’s props type before choosing a customization API. The migration is incremental.

- New components use Tailwind 4 theme slots. For example, `<Checkbox :ui="{ box: 'rounded-full' }" />` replaces the default radius. Use `ui.base` for the root when supported.
- Prefer `Btn` slot strings such as `ui.base` and `ui.label`. Existing typed callbacks such as `labelClass` still work. Preserve their supplied defaults when extending them. See [examples](reference.md#component-customization).
- Use wrappers for external layout. For new UI work follow the [UI component pattern](../../../packages/UI/AGENTS.md). Keep compatibility when editing a component with an existing callback API.

## Vue SFCs

- Block order: **`<script>` → `<template>` → `<style>`** (commonly `script setup lang="ts"`, then template, then `style` often `lang="scss"` + `scoped`).
- Prefer **CSS (and `@apply`) over JS** for styling when practical. For **`packages/UI` components**, prefer the **`ui` prop** for component-owned surfaces (see [Styling UI components](#styling-ui-components-the-ui-prop)); use Tailwind classes or scoped CSS on wrappers.
- **SSR**: Nuxt SSR is the default; support it or guard browser-only APIs so SSR does not throw.
- **Icons** use complete Lucide classes like `i-lucide:folder-open` by default. Use Material Symbols for specialized or filled glyphs, VSCode Icons for file formats and Emojione for flags. Pass dynamic names to `IconRenderer` or a component's `icon` prop.
- Prefer **`defineModel`** for two-way bindings (see [reference.md](reference.md) for pattern).
- Prefer **shorthand props** when the variable name matches the prop: `:user` instead of `:user="user"` (see [reference.md](reference.md)).


## Internationalization (i18n)

- Prefer **literal keys** in **`$t('…')`** so static analysis can track **used/unused** keys. Avoid assigning the key to a variable only to pass it into `$t`, except when the key is **genuinely dynamic** (see [reference.md](reference.md)).


## Nuxt autoimports

- Nuxt **auto-imports** composables, many Vue APIs, and other registered symbols. When writing or generating code, **check whether a symbol is already auto-imported** (e.g. generated typings under `.nuxt`, layer `imports` config, or the same symbol used without a local import in nearby files).
- If a symbol is available via autoimports, **use it without a redundant explicit import**. Prefer matching how the **same layer or directory** already resolves the symbol.
- **Nuxt layers** can **extend or change** what is auto-imported; do not assume only the root app’s defaults. When in doubt, follow **neighboring code** in that layer/component.
- **Types** may still need explicit **`import type`** where ESLint expects it (see the TypeScript rules in [SKILL.md](SKILL.md)); prefer dropping redundant **value** imports when Nuxt already provides the symbol.


## Tailwind 4

Use complete, static utility names in `class` and semantic role tokens such as `text-ink`, `bg-surface` and `border-line`. Avoid attributify syntax and dynamically assembled tokens. For state-dependent styles, select complete strings or use theme variants. Component state is exposed through `data-slot`, `data-state` and accessibility attributes.
