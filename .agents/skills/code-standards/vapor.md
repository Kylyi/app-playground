# Vapor migration

**The packages compile as VDOM for now, and their code must stay usable by Vapor.**
UI, Utilities and ExtendedUI components have no `vapor` marker and the playground
does not set `vue.vapor`, so nothing compiles as Vapor today. Write every package
component, composable and helper as if it did: the rules below apply to all of
them, and the lint rule checks every file in `packages/UI`, `packages/Utilities`
and `packages/ExtendedUI`. Use Vapor-only APIs (`VaporDirective`,
`defineVaporAsyncComponent`) only behind a renderer-independent contract; prefer
template refs and plain attribute bindings over custom directives. A file that
must stay renderer-specific (ui-sdk parts bound through vnode hooks, tiptap node
views, deprecated VDOM helpers) says why in a `@vapor-exempt <reason>` comment.
Turning Vapor back on means adding the markers again and installing the interop
(`vue: { vapor: true }`); keep that a one-step change.

Use explicit model refs, emit callbacks and DOM element refs in shared helpers.
Expose focus/root/scroll APIs deliberately. Render slots declaratively instead
of inspecting VNodes. Keep SSR output deterministic; browser diagnostics should
start with the same server/client value and update after mount.

The local ESLint rule checks every package file (`everyFile`), and elsewhere SFCs
marked `vapor` and helpers containing a `@vapor-ready` comment. Passing this rule
is not proof of runtime compatibility. Review indirect dependency behavior,
especially component refs passed to `unrefElement` and VueUse functions needing
an implicit instance. Use a narrowly explained rule suppression for intentional
diagnostic probes and fallbacks kept for legacy VDOM callers, not new code.

Tests should exercise DOM behavior across VDOM/Vapor boundaries, including
server HTML without JavaScript and subsequent hydration. Use Playwright for
focus, layout, overlays, keyboard and drag interactions. Use Vitest for logic
and fast-check when generated values/sequences can expose a real state defect.
Keep Playwright and Node tooling tests out of Vitest's Nuxt environment.

Native controls and literal diagnostic text are intentional in renderer test
fixtures: using a UI control everywhere would hide which renderer implements
the behavior under test. Product screens continue following the UI/i18n rules.
Node scripts and browser test modules use explicit imports; Nuxt autoimports
apply only in code transformed by Nuxt.

On Nuxt 4.6 / Vue 3.6 RC.11, import helpers used only in Vapor templates
explicitly. The compiler treats unknown template names as props, while Nuxt's
template autoimport addon recognizes VDOM `_ctx` lookups. Script autoimports
still work; retain them for symbols referenced in script setup.

Axe checks complement explicit keyboard/focus tests; they do not certify full
accessibility. Compare visual baselines only in a pinned browser/OS/font
environment. Do not automatically accept changed snapshots as a fix.
