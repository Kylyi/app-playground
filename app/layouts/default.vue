<script setup lang="ts">
const { toggleDark } = useTheme()
const localePath = useLocalePath()
const route = useRoute()
const navigationOpen = ref(false)

type Example = {
  label: string
  path: string
  virtual?: boolean
  mode?: 'parent' | 'plain' | 'filtered' | 'basic' | 'tw' | 'inline' | 'slow'
    | 'label-inside' | 'inside' | 'autofit' | 'provided' | 'direct'
    | 'cell' | 'exact' | 'row-save' | 'restricted' | 'vdom'
    | 'resize-handler' | 'hover-scroll'
    | 'known-leaves'
    | 'sorted' | 'custom' | 'async' | 'failed' | 'empty' | 'zero' | 'individual' | 'opt-out' | 'keyboard' | 'automatic' | 'sticky' | 'vertical' | 'card' | 'registered' | 'resolver'
  warning?: boolean
  loading?: boolean
  small?: boolean
  short?: boolean
  fullscreen?: boolean
  slow?: boolean
  autogrow?: boolean
  multi?: boolean
  controls?: boolean
  ids?: 'numeric'
  empty?: boolean
  feature?: 'filterChips'
  grouped?: boolean
  header?: 'mouse' | 'pointer'
  updates?: boolean
  utc?: boolean
  autoClose?: boolean
  variant?: 'segmented'
  breakpoint?: boolean
  external?: boolean
  estimate?: 'auto'
  cells?: boolean
  slot?: 'empty'
  /** Exact query of a release example; the link uses it in this order and the active check compares it exactly. */
  query?: Record<string, string>
}

function release(label: string, path: string, query: Record<string, string> = {}): Example {
  return { label, path, query }
}

const groups: { label: string, examples: Example[] }[] = [
  {
    label: 'Základní ukázky',
    examples: [
      { label: 'Hřiště komponent', path: '/' },
      { label: 'Vapor smoke test', path: '/vapor' },
      { label: 'Nativní UI odkazy', path: '/vapor-native-links' },
      { label: 'Nativní odkazy · kartová tabulka', path: '/vapor-native-links', mode: 'card' },
      { label: 'Nativní runtime ikony', path: '/vapor-runtime-icons' },
      { label: 'Pivot · worker a remount', path: '/vapor-pivot-worker' },
      { label: 'Runtime ikony · pomalá odpověď', path: '/vapor-runtime-icons', mode: 'slow' },
      { label: 'VDOM → Vapor · aktualizace props', path: '/vdom-prop-sync' },
      { label: 'ui-sdk Vue · Listbox a Select ve Vapor', path: '/ui-sdk-vue' },
      { label: 'Prezentační prvky · Vapor', path: '/vapor-presentation-primitives' },
      { label: 'Collapse · výška a cleanup', path: '/vapor-collapse-contracts' },
      { label: 'Collapse · odložené otevření', path: '/vapor-collapse-contracts', mode: 'slow' },
      { label: 'Leaf prvky · Vapor', path: '/vapor-leaf-primitives' },
      { label: 'ButtonGroup · segmenty', path: '/vapor-leaf-primitives', variant: 'segmented' },
      { label: 'Stavové prvky · Vapor', path: '/vapor-status-primitives' },
      { label: 'Akční prvky · Vapor', path: '/vapor-action-primitives' },
      { label: 'Ovládací prvky · Vapor', path: '/vapor-control-primitives' },
      { label: 'MiniCard a InputBlock · hodnoty', path: '/vapor-value-contracts' },
      { label: 'Selector', path: '/selector-vapor' },
      { label: 'Tabulka · issue #28', path: '/issue-28' },
    ],
  },
  {
    label: 'Formuláře a stav',
    examples: [
      { label: 'Form · ArkType', path: '/vapor-form' },
      { label: 'Form · ArkType · měnitelné schéma', path: '/vapor-form', query: { schema: 'dynamic' } },
      { label: 'Form · Zod', path: '/vapor-form-zod' },
      { label: 'DynamicInput · sloty a typy', path: '/vapor-dynamic-input' },
      { label: 'Konzumenti · veřejné kontrakty', path: '/vapor-consumer-contracts' },
      { label: 'Konzumenti · lazy registrace', path: '/vapor-consumer-contracts', mode: 'registered' },
      { label: 'Konzumenti · resolver komponenty', path: '/vapor-consumer-contracts', mode: 'resolver' },
      { label: 'Konzumenti · async hledání a cleanup', path: '/vapor-consumer-contracts', mode: 'async' },
      { label: 'Konzumenti · legacy API', path: '/vdom-consumer-contracts' },
      { label: 'DurationInput · jednotky a sloty', path: '/vapor-duration-input' },
      { label: 'InputWrapper · layouty a label', path: '/vapor-input-layouts' },
      { label: 'InputWrapper · inline', path: '/vapor-input-layouts', mode: 'inline' },
      { label: 'InputWrapper · label uvnitř', path: '/vapor-input-layouts', mode: 'label-inside' },
      { label: 'Datum a čas · masky a pickery', path: '/vapor-date-time-inputs' },
      { label: 'DateTimeFullInput · datum a čas', path: '/vapor-datetime-full' },
      { label: 'DateTimeFullInput · UTC', path: '/vapor-datetime-full', utc: true },
      { label: 'DateTimeFullInput · automatické zavření', path: '/vapor-datetime-full', autoClose: true, utc: true },
      { label: 'DatePicker · události z VDOM rodiče', path: '/vdom-date-picker-events' },
      { label: 'Input · potvrzení, hint a chyby', path: '/vapor-input-feedback' },
      { label: 'CurrencyInput · měna a maska', path: '/vapor-currency-input' },
      { label: 'ColorInput · picker a RGBA', path: '/vapor-color-inputs' },
      { label: 'ColorInput · Tailwind barvy', path: '/vapor-color-inputs', mode: 'tw' },
      { label: 'TextArea · autogrow a sloty', path: '/vapor-text-area' },
      { label: 'TextArea · pevné řádky', path: '/vapor-text-area', autogrow: false },
      { label: 'TextArea · maska a počet změn', path: '/vapor-text-area', query: { mask: 'true' } },
      { label: 'TextInput · sloty, heslo a focus', path: '/vapor-text-input' },
      { label: 'NumberInput · maska a krokování', path: '/vapor-number-input' },
      { label: 'NumberInput · buňka XS', path: '/vapor-number-input', mode: 'cell' },
      { label: 'NumberInput · přesná čísla', path: '/vapor-number-input', mode: 'exact' },
      { label: 'NumberInput · bez v-model (lokální)', path: '/vapor-number-input', query: { mode: 'local' } },
      { label: 'NumberInput · rodič odmítá změnu', path: '/vapor-number-input', query: { mode: 'rejecting' } },
      { label: 'SearchInput · model a sloty', path: '/vapor-search-input' },
      { label: 'IconPicker · hledání a sloty', path: '/vapor-icon-picker' },
      { label: 'IconInput · picker a focus', path: '/vapor-icon-input' },
      { label: 'FileInput · sloty a soubory', path: '/vapor-file-input' },
      { label: 'FileInputInner · přidání souboru', path: '/vapor-file-input-inner' },
      { label: 'FileInputSimple · focus a scroller', path: '/vapor-file-input-simple' },
      { label: 'FileChip · stažení a události', path: '/vapor-file-chip' },
      { label: 'FilePreview · upload a životnost URL', path: '/vapor-upload-preview' },
      { label: 'FileStringPreview · potvrzení odebrání', path: '/vapor-file-string-preview' },
      { label: 'FileInput · více souborů', path: '/vapor-file-input', multi: true },
      { label: 'Input · DOM a focus', path: '/vapor-input-dom' },
      { label: 'Input · maska a lifecycle', path: '/vapor-input-mask' },
      { label: 'Input · kotvy menu', path: '/vapor-input-anchors' },
      { label: 'FilePreview · obrázek a dialog', path: '/vapor-file-preview' },
      { label: 'Události a submit', path: '/vapor-events' },
      { label: 'Btn · chování a DOM', path: '/vapor-button' },
      { label: 'Btn · loading', path: '/vapor-button', loading: true },
      { label: 'Btn · šířka kontejneru', path: '/vapor-button', breakpoint: true },
      { label: 'Ripple a Chip · Vapor', path: '/vapor-ripple' },
      { label: 'YearSelector · rok a lifecycle', path: '/vapor-year-selector' },
      { label: 'Stepper · kroky a ikony', path: '/vapor-stepper' },
      { label: 'Tabs · vnořené Tab', path: '/vapor-tabs', mode: 'basic' },
      { label: 'Tabs · cache panelů', path: '/vapor-tabs' },
      { label: 'Tabs · bez cache', path: '/vapor-tabs', mode: 'plain' },
      { label: 'Tabs · filtry cache', path: '/vapor-tabs', mode: 'filtered' },
      { label: 'Tabs · cache jednotlivého panelu', path: '/vapor-tabs', mode: 'individual' },
      { label: 'Tabs · vypnutí cache panelu', path: '/vapor-tabs', mode: 'opt-out' },
      { label: 'Tabs · klávesnice a přístupnost', path: '/vapor-tabs', mode: 'keyboard' },
      { label: 'Tabs · automatická aktivace', path: '/vapor-tabs', mode: 'automatic' },
      { label: 'Scopes a lifecycle', path: '/vapor-scopes' },
      { label: 'Sloty · lifecycle fallbacku', path: '/vapor-slot-lifecycle' },
      { label: 'Sloty · předaný obsah', path: '/vapor-slot-lifecycle', mode: 'provided' },
      { label: 'Lifecycle · VDOM uvnitř Vapor wrapperu', path: '/vapor-interop-lifecycle' },
      { label: 'Lifecycle · přímé odebrání VDOM', path: '/vapor-interop-lifecycle', mode: 'direct' },
      { label: 'Viewport · SSR a hydratace', path: '/vapor-viewport' },
      { label: 'Dialog · programatické API', path: '/vapor-programmatic-dialog' },
      { label: 'Stav tabulky', path: '/vapor-table-state' },
      { label: 'Table a Pivot · DOM', path: '/vapor-table-pivot-dom' },
      { label: 'Table a Pivot · změny konfigurace', path: '/vapor-table-pivot-dom', controls: true, updates: true },
      { label: 'Table · migrované ovládání', path: '/vapor-table-pivot-dom', controls: true, feature: 'filterChips' },
      { label: 'Table · prázdný stav', path: '/vapor-table-pivot-dom', controls: true, feature: 'filterChips', empty: true },
      { label: 'Table · fetchMore', path: '/vapor-table-fetch-more' },
      { label: 'Table · Markdown v buňce', path: '/vapor-table-markdown' },
      { label: 'Table a Pivot · focus editorů', path: '/vapor-table-focus' },
      { label: 'Table · měření buněk', path: '/vapor-table-measurement' },
      { label: 'Table · prázdný vlastní slot', path: '/vapor-table-measurement', slot: 'empty' },
      { label: 'Table · autofit při načtení', path: '/vapor-table-measurement', mode: 'autofit' },
      { label: 'Table · vertikální scroller a autofit', path: '/vapor-table-measurement', mode: 'vertical' },
      { label: 'Table · editace buněk', path: '/vapor-table-edit' },
      { label: 'Table · asynchronní uložení řádku', path: '/vapor-table-edit', mode: 'row-save' },
      { label: 'Table · editace 1 000 řádků', path: '/vapor-table-edit', virtual: true },
      { label: 'Table · responzivní grid', path: '/vapor-table-grid' },
      { label: 'Table · grid v úzkém panelu', path: '/vapor-table-grid', small: true },
      { label: 'Table · doplnění viewportu', path: '/vapor-table-fetch-more', short: true },
      { label: 'Table · celá obrazovka, 20 / 1 000', path: '/vapor-table-fetch-more', fullscreen: true },
      { label: 'Pivot · inicializační loading', path: '/vapor-table-pivot-dom', loading: true },
      { label: 'Pivot · živé filtrování', path: '/vapor-pivot-filters' },
      { label: 'Pivot · předané možnosti filtru', path: '/vapor-pivot-filters', query: { bridge: 'true' } },
      { label: 'Pivot · potvrzení velkého výpočtu', path: '/vapor-table-pivot-dom', warning: true },
      { label: 'Pivot · připnuté skupiny řádků', path: '/vapor-table-pivot-dom', grouped: true },
      { label: 'Pivot · formátování a kontrakty buněk', path: '/vapor-table-pivot-dom', cells: true },
      { label: 'QueryBuilder · hierarchie 24 podmínek', path: '/vapor-query-builder-dom' },
      { label: 'QueryBuilder · 3 podmínky', path: '/vapor-query-builder-dom', small: true },
    ],
  },
  {
    label: 'Overlaye',
    examples: [
      { label: 'Sdílený Tooltip', path: '/shared-tooltip' },
      { label: 'Dialog · anchor', path: '/vapor-dialog-anchor' },
      { label: 'Menu a Tooltip · anchors', path: '/vapor-overlay-anchors' },
      { label: 'MenuProxy · sloty a fallback', path: '/vapor-menu-proxy' },
      { label: 'Menu · slot trigger', path: '/vapor-menu-trigger' },
      { label: 'MenuConfirmation · focus', path: '/vapor-menu-confirmation' },
      { label: 'Reference target', path: '/vapor-floating-target' },
      { label: 'Zavírání overlayů', path: '/vapor-hide' },
      { label: 'Zavírání overlayů · VDOM vlastník', path: '/vapor-hide', query: { owner: 'vdom' } },
    ],
  },
  {
    label: 'Seznamy a scrollování',
    examples: [
      { label: 'Přesun a resize · Vapor', path: '/vapor-element-movement' },
      { label: 'Menu · vlastní drag header', path: '/vapor-element-movement', header: 'mouse' },
      { label: 'Menu · pointer header', path: '/vapor-element-movement', header: 'pointer' },
      { label: 'CornerResize · hodnoty hran', path: '/vapor-corner-resize' },
      { label: 'ScrollArea', path: '/vapor-scroll-area' },
      { label: 'Scrollery · osy a lifecycle', path: '/vapor-scrollers' },
      { label: 'Scrollery · fade a vnitřní šipky', path: '/vapor-scrollers', mode: 'inside' },
      { label: 'VirtualScroller · měření řádků', path: '/vapor-virtual-scroller' },
      { label: 'VirtualScroller · odhad SSR a viewport', path: '/vapor-virtual-scroller', estimate: 'auto' },
      { label: 'VirtualScroller · smíšený vlastník', path: '/vapor-virtual-scroller', mode: 'vdom' },
      { label: 'VirtualScroller · 1 000 × 80', path: '/vapor-virtual-grid' },
      { label: 'VirtualScroller · async Markdown', path: '/vapor-virtual-markdown' },
      { label: 'VirtualScroller · pomalý Markdown', path: '/vapor-virtual-markdown', slow: true },
      { label: 'VirtualScroller · bez virtualizace', path: '/vapor-virtual-scroller', small: true },
      { label: 'Scrollery a Tree · veřejné API', path: '/vapor-scroller-contracts' },
      { label: 'Scrollery · připnuté řádky a API', path: '/vapor-scroller-contracts', mode: 'sticky' },
      { label: 'Overflow', path: '/vapor-overflow' },
      { label: 'Overflow · změna rozměru v callbacku', path: '/vapor-overflow', mode: 'resize-handler' },
      { label: 'Hover text · omezení animací', path: '/vapor-overflow', mode: 'hover-scroll' },
      { label: 'List · DOM a klávesnice', path: '/vapor-list-dom' },
      { label: 'List · drag & drop', path: '/vapor-list-drag' },
      { label: 'List · 1 000 položek', path: '/vapor-list-drag', virtual: true },
      { label: 'TreeDms · externí soubory', path: '/vapor-tree-dms-drop' },
      { label: 'Tree · řazení', path: '/vapor-tree-drag' },
      { label: 'Tree · známé listy a změna potomků', path: '/vapor-tree-initialization', mode: 'known-leaves' },
      { label: 'Tree · omezení drag a drop', path: '/vapor-tree-drag', mode: 'restricted' },
      { label: 'Tree · přetažení mimo strom', path: '/vapor-tree-drag', external: true },
      { label: 'Tree · počáteční řazení', path: '/vapor-tree-initialization', mode: 'sorted' },
      { label: 'Tree · počáteční hledání', path: '/vapor-tree-initialization', mode: 'filtered' },
      { label: 'Tree · vlastní synchronní hledání', path: '/vapor-tree-initialization', mode: 'custom' },
      { label: 'Tree · vlastní asynchronní hledání', path: '/vapor-tree-initialization', mode: 'async' },
      { label: 'Tree · zotavení z chyby hledání', path: '/vapor-tree-initialization', mode: 'failed' },
      { label: 'Tree · prázdná inicializace', path: '/vapor-tree-initialization', mode: 'empty' },
      { label: 'Tree · číselné ID nula', path: '/vapor-tree-initialization', mode: 'zero' },
      { label: 'Tree · přesun pod rodiče', path: '/vapor-tree-drag', mode: 'parent' },
      { label: 'Tree · rodič s číselným ID nula', path: '/vapor-tree-drag', mode: 'parent', ids: 'numeric' },
      { label: 'Tree · hledání, akce a výběr', path: '/vapor-tree-drag', controls: true },
      { label: 'Tree · hydratace prázdného slotu', path: '/vapor-tree-hydration-probe' },
      { label: 'Tree · hydratace předaného obsahu', path: '/vapor-tree-hydration-probe', mode: 'provided' },
    ],
  },
  {
    label: 'Release · tabulky, Pivot a QueryBuilder',
    examples: [
      release('Table · jádro, stránkování', '/release-table-core'),
      release('Table · první načtení se skeletonem', '/release-table-core', { holdInitial: 'true' }),
      release('Table · první načtení bez hlavičky', '/release-table-core', { holdInitial: 'true', noHeader: 'true' }),
      release('Table · statické řádky (SSR)', '/release-table-core', { static: 'true' }),
      release('Table · prázdný výsledek loadData', '/release-table-core', { empty: 'true' }),
      release('Table · synchronizace URL', '/release-table-core', { url: 'true' }),
      release('Table · velikost stránky a stránka z URL', '/release-table-core', { url: 'true', take: '25', skip: '50' }),
      release('Table · applyQueryParams', '/release-table-core', { url: 'true', applyQuery: 'true' }),
      release('Table · vlastní čtení URL', '/release-table-core', { url: 'true', customExtract: 'true', page: '3' }),
      release('Table · URL v nekonečném režimu', '/release-table-core', { url: 'true', infinite: 'true' }),
      release('Table · pouze export', '/release-table-core', { exportOnly: 'true' }),
      release('Table · počáteční hledání z v-model', '/release-table-core', { initialSearch: 'Item 4' }),
      release('Table · statické řádky v jiném časovém pásmu', '/release-table-core', { static: 'true', zone: 'true' }),
      release('Table · uložený stav při hydrataci', '/release-table-core', { saved: 'true' }),
      release('Table · filtry a QueryBuilder z URL', '/release-table-core-filters'),
      release('Table · filtr „in“ podle celé hodnoty', '/release-table-core-filters', { filters: '[status].[in].[(Active)]' }),
      release('Table · negovaná skupina z URL', '/release-table-core-filters', { qb: 'not_and([name].[not.eq].[Alpha],[status].[not.eq].[x])' }),
      release('Table · řazení a filtry sloupců', '/release-table-header-interactions'),
      release('Table · výběr více řádků', '/release-table-header-interactions', { selection: 'multi' }),
      release('Table · výběr jednoho řádku', '/release-table-header-interactions', { selection: 'single' }),
      release('Table · výběr podle klíče', '/release-table-header-interactions', { selection: 'multi', emitKey: 'true' }),
      release('Table · stav v URL a uložení', '/release-table-header-interactions', { url: 'true' }),
      release('Table · vyhledávání, čipy a prázdný slot', '/release-table-header-interactions', { controls: 'true' }),
      release('Table · výchozí karty', '/release-table-header-interactions', { cards: 'default' }),
      release('Table · ukotvení sloupců', '/release-table-header-interactions', { freeze: 'true' }),
      release('Table · boolean hodnoty 0/1 a text', '/release-table-header-booleans'),
      release('Table · boolean v editoru řádku', '/release-table-header-booleans', { mode: 'row' }),
      release('Pivot · konfigurace a interakce', '/release-pivot-interactions'),
      release('Pivot · sbalování skupin', '/release-pivot-interactions', { grouped: 'true' }),
      release('Pivot · úzký panel řádků', '/release-pivot-interactions', { narrow: 'true' }),
      release('Pivot · potvrzení z konfigurace', '/release-pivot-interactions', { warning: 'true' }),
      release('Pivot · datumy v časové zóně serveru', '/release-pivot-interactions', { dates: 'true' }),
      release('Pivot · worker s datem a filtrem', '/release-pivot-worker'),
      release('QueryBuilder · odebrání ve vnořené skupině', '/release-querybuilder'),
      release('QueryBuilder · editace a v-model', '/release-querybuilder-editing'),
      release('QueryBuilder · jen pro čtení', '/release-querybuilder-editing', { readonly: 'true' }),
      release('QueryBuilder · maxLevel 1', '/release-querybuilder-editing', { maxLevel: '1' }),
      release('Table · inline QueryBuilder a filtry sloupců', '/release-querybuilder-table', { feature: 'queryBuilder' }),
      release('Table · QueryBuilder v dialogu', '/release-querybuilder-table', { feature: 'queryBuilderDialog' }),
    ],
  },
  {
    label: 'Release · vstupy a formuláře',
    examples: [
      release('Text-like · mazání s potvrzením a jednotky trvání', '/release-text-like'),
      release('Text-like · oddělovače čísel podle jazyka', '/release-text-like-separators'),
      release('NumberInput a CurrencyInput · meze kroku, mazání a SSR', '/release-text-like-number'),
      release('TextInput a TextArea · kurzor, stavy, autogrow a nápověda', '/release-text-like-fields'),
      release('Tlačítko vymazání · vlastní aria-label', '/release-text-like-fields', { clear: 'aria' }),
      release('DateInput · vlastní formát', '/release-date-time'),
      release('DateInput · runtime UTC', '/release-date-time', { utc: 'true' }),
      release('DatePicker · události a dny jako instanty', '/release-date-time', { instants: 'true' }),
      release('Datum a čas · editace a mazání', '/release-date-time-editing'),
      release('Datum a čas · commit při blur', '/release-date-time-commit'),
      release('Datum a čas · commit v buňce', '/release-date-time-commit', { mode: 'cell' }),
      release('DatePicker · roky a měsíce', '/release-date-time-picker'),
      release('ColorPicker · kompaktní RGBA', '/release-date-time-color'),
      release('YearSelector a MonthSelector · klávesnice a měsíc', '/release-datepicker-and-period'),
      release('MonthSelectorGrid · UTC, dnešní měsíc', '/release-datepicker-and-period', { utc: 'true' }),
      release('FilePreview2 · odkaz ke stažení', '/release-file-inputs'),
      release('FilePreview2 · bez tlačítka stažení', '/release-file-inputs', { mode: 'opt-out' }),
      release('FileInput · výchozí UI a stavy', '/release-file-inputs-field'),
      release('FileInput · výchozí UI, více souborů', '/release-file-inputs-field', { multi: 'true' }),
      release('FileInput · existující přílohy (SSR)', '/release-file-inputs-field', { mode: 'provided', multi: 'true' }),
      release('Section a InputBlock · povinná pole', '/release-field-shell'),
      release('Section · načítání', '/release-field-shell', { loading: '1' }),
      release('InputBlock · editace', '/release-field-shell', { editable: '1' }),
      release('Field · ovládací prvek a aria', '/release-field-shell-field'),
      release('Field · chyby', '/release-field-shell-field', { errors: '1' }),
      release('InputWrapper · shell, label a aria', '/release-field-shell-wrapper'),
      release('InputWrapper · chyby rodiče', '/release-field-shell-wrapper', { errors: '1' }),
      release('InputWrapper · vlastní hint', '/release-field-shell-wrapper', { hintSlot: '1' }),
      release('InputWrapper · shell inline', '/release-field-shell-wrapper', { mode: 'inline' }),
      release('InputWrapper · shell label uvnitř', '/release-field-shell-wrapper', { mode: 'label-inside' }),
      release('ValueFormatter · typy a jazyk', '/release-field-shell-formatter'),
      release('Form, Crud a MainBar · release', '/release-crud-form'),
      release('Form · disabled a loading', '/release-crud-form-controls'),
      release('Form · disabled', '/release-crud-form-controls', { mode: 'states', disabled: 'true' }),
      release('Form · loading při načtení', '/release-crud-form-controls', { loading: 'true' }),
      release('Form · Enter a Ctrl+Enter', '/release-crud-form-controls', { mode: 'enter' }),
      release('Form · editace a zrušení', '/release-crud-form-controls', { mode: 'edit' }),
      release('Form · potvrzení odeslání', '/release-crud-form-controls', { mode: 'confirm' }),
      release('Form · List a Selector', '/release-crud-form-controls', { mode: 'list' }),
      release('CrudBtns · přidání a Confirmation', '/release-crud-form-controls', { mode: 'crud' }),
      release('Volby · Toggle, Checkbox, Radio', '/release-choice-controls'),
      release('Collapse · výška a klávesnice', '/release-choice-collapse'),
    ],
  },
  {
    label: 'Release · seznamy, strom a pohyb',
    examples: [
      release('List a Selector · zakázané řádky a props', '/release-list-and-selector'),
      release('List · výběr, klávesnice, skupiny, stránkování', '/release-list-and-selector-list'),
      release('List · změna itemKey a itemLabel', '/release-list-and-selector-list', { keys: 'swap' }),
      release('Selector · mazání, multi, hledání, klávesnice, stavy, async', '/release-list-and-selector-selector'),
      release('List a Selector · výběr sloupců tabulky', '/release-list-and-selector-table'),
      release('Tree · klávesnice, Tab a hledání', '/release-tree-and-treedms'),
      release('Tree · vlastní slot načítání', '/release-tree-and-treedms', { mode: 'loading' }),
      release('Tree · vlastní slot během načítání', '/release-tree-and-treedms', { mode: 'loading', loading: 'true' }),
      release('Tree · výběr jednoho uzlu', '/release-tree-and-treedms-selection'),
      release('Tree · vlastní popisek tlačítka sbalení', '/vapor-tree-drag', { controls: 'true', collapse: 'label' }),
      release('Tree · tooltip tlačítka sbalení', '/vapor-tree-drag', { controls: 'true', collapse: 'tooltip' }),
      release('Tree · vlastní aria-label tlačítka sbalení', '/vapor-tree-drag', { controls: 'true', collapse: 'aria' }),
      release('Tree · vícenásobný výběr s vlastním idKey', '/release-tree-and-treedms-selection', { select: 'multi', emitKey: 'false', idKey: 'key' }),
      release('TreeDms · soubory, složky a ikony', '/release-tree-and-treedms-dms'),
      release('TreeDms · hlavička a vytváření', '/release-tree-and-treedms-dms', { mode: 'header' }),
      release('TreeDms · kontextové menu', '/release-tree-and-treedms-dms', { mode: 'menu' }),
      release('TreeDms · modifikátory a přesun', '/release-tree-and-treedms-dms', { mode: 'menu', modifiers: 'true' }),
      release('Scrollery · šipky bez prokliku a tab stopů', '/release-scrolling'),
      release('DragAndDrop · vložení a odebrání', '/release-movement-dnd'),
      release('ElementMove a ElementResize · úchyty', '/release-movement-handles'),
      release('MovementElement a RadioButton', '/release-movement-leaf'),
      release('ElementResize · omezení na okno', '/release-movement-resize'),
      release('CornerResize · změna voleb za běhu', '/release-movement-corners'),
      release('CornerResize · samotné pravé úchyty', '/release-movement-corners', { variant: 'lone-right' }),
    ],
  },
  {
    label: 'Release · overlaye, navigace a zobrazení',
    examples: [
      release('Overlaye · strážci a přeposílané props', '/release-overlays'),
      release('Overlaye · vrstvy, backdrop a zámek scrollu', '/release-overlays-layers'),
      release('Dialog · otevřený při prvním renderu', '/release-overlays-layers', { open: 'true' }),
      release('Notifikace · text, slučování a šířka', '/release-overlays-notifications'),
      release('Notifikace · pravý dolní roh', '/release-overlays-notifications', { variant: 'corner' }),
      release('Tooltip · hover, click a klávesnice', '/release-overlays-tooltips'),
      release('Akční prvky · release', '/release-actions'),
      release('Akční prvky · loading', '/release-actions', { loading: 'true' }),
      release('Akční prvky · Burger otevřený', '/release-actions', { burger: 'true' }),
      release('Zobrazovací prvky · Banner, Loader, Separator', '/release-display-primitives'),
      release('CircleProgress · výchozí velikost', '/release-display'),
      release('Navigační shell · hlavička a postranní panely', '/release-navigation-shell-app'),
      release('Navigační shell · hlavička bez skrývání', '/release-navigation-shell-app', { mode: 'opt-out' }),
      release('Stepper · nelineární kroky', '/release-navigation-shell-stepper'),
      release('Stepper · vertikální', '/release-navigation-shell-stepper', { mode: 'vertical' }),
      release('Navigační shell · drobečky a titulek', '/release-navigation-shell-breadcrumbs'),
      release('Drobečky · explicitní titulek', '/release-navigation-shell-breadcrumbs', { mode: 'custom' }),
      release('Drobečky · explicitní titulek z VDOM', '/release-navigation-shell-breadcrumbs', { mode: 'vdom' }),
      release('Drobečky · bez titulku z drobečku', '/release-navigation-shell-breadcrumbs', { mode: 'empty' }),
      release('Drobečky · sdílené rodičem', '/release-navigation-shell-breadcrumbs', { mode: 'parent' }),
      release('Navigační shell · PageDrawer a moveContent', '/release-navigation-shell-page'),
      release('PageDrawer · okraje bez moveContent', '/release-navigation-shell-page', { mode: 'plain' }),
      release('Navigační shell · Drawer', '/release-navigation-shell-drawer'),
    ],
  },
  {
    label: 'Release · průřezové kontroly',
    examples: [
      release('Motiv · tmavý režim a theme scope', '/release-cross-cutting-theme'),
      release('Jazyk · přepnutí za běhu', '/release-cross-cutting-locale'),
      release('Escape · notifikace, menu a koncepty', '/release-cross-cutting-escape'),
      release('Mobil · iOS focus a zámek scrollu', '/release-cross-cutting-mobile'),
      release('App shell · UI hosty', '/release-cross-cutting-shell'),
      release('RangeInput, DynamicInput a MiniCard · text', '/release-cross-cutting-components'),
      release('RangeInput, DynamicInput a MiniCard · číslo', '/release-cross-cutting-components', { type: 'number' }),
      release('RangeInput, DynamicInput a MiniCard · boolean', '/release-cross-cutting-components', { type: 'boolean' }),
      release('QueryBuilder · editory času a boolean', '/release-cross-cutting-query-builder'),
      release('Table · layouty, toolbar a součty', '/release-cross-cutting-table'),
    ],
  },
]

function matchesReleaseExample(example: Example) {
  return route.path.replace(/\/$/, '') === localePath({ path: example.path }).replace(/\/$/, '')
    && Object.entries(example.query ?? {}).every(([key, value]) => route.query[key] === value)
}

// Release pages may add their own state to the URL (Table URL sync adds select, take, skip),
// so the most specific release example whose whole query is in the route is the active one.
const activeReleaseExample = computed(() => groups
  .flatMap(group => group.examples)
  .filter(example => example.query && matchesReleaseExample(example))
  .sort((a, b) => Object.keys(b.query ?? {}).length - Object.keys(a.query ?? {}).length)[0])

function isActive(example: Example) {
  if (example.query) {
    return example === activeReleaseExample.value
  }

  return route.path.replace(/\/$/, '') === localePath({ path: example.path }).replace(/\/$/, '')
    && (route.query.virtual === 'true') === !!example.virtual
    && (route.query.small === 'true') === !!example.small
    && (route.query.short === 'true') === !!example.short
    && (route.query.fullscreen === 'true') === !!example.fullscreen
    && (route.query.slow === 'true') === !!example.slow
    && (route.query.multi === 'true') === !!example.multi
    && (route.query.controls === 'true') === !!example.controls
    && (route.query.empty === 'true') === !!example.empty
    && !!route.query.loading === !!example.loading
    && (route.query.warning === 'true') === !!example.warning
    && (route.query.autogrow !== 'false') === (example.autogrow !== false)
    && route.query.mode === example.mode
    && route.query.ids === example.ids
    && route.query.feature === example.feature
    && (route.query.grouped === 'true') === !!example.grouped
    && route.query.header === example.header
    && (route.query.updates === 'true') === !!example.updates
    && route.query.variant === example.variant
    && (route.query.breakpoint === 'true') === !!example.breakpoint
    && (route.query.external === 'true') === !!example.external
    && route.query.estimate === example.estimate
    && (route.query.cells === 'true') === !!example.cells
    && route.query.slot === example.slot
}

const activeExample = computed(() => {
  return groups.flatMap(group => group.examples).find(isActive)
})

watch(() => route.fullPath, () => navigationOpen.value = false)
</script>

<template>
  <div class="playground-layout">
    <header class="playground-header">
      <NuxtLink
        :to="localePath({ path: '/' })"
        class="playground-brand"
      >
        Gentl UI <span>Playground</span>
      </NuxtLink>
      <div class="playground-actions">
        <div class="playground-menu-button">
          <Btn
            label="Ukázky"
            outlined
            size="sm"
            aria-controls="example-navigation"
            :aria-expanded="navigationOpen"
            @click="navigationOpen = !navigationOpen"
          />
        </div>
        <Btn
          label="Přepnout motiv"
          outlined
          size="sm"
          @click="toggleDark()"
        />
        <LocaleSwitch />
      </div>
    </header>

    <div class="playground-body">
      <aside
        class="playground-sidebar"
        :class="{ 'is-open': navigationOpen }"
      >
        <nav
          id="example-navigation"
          aria-label="Ukázky komponent"
        >
          <section
            v-for="group in groups"
            :key="group.label"
            class="playground-group"
          >
            <h2>{{ group.label }}</h2>
            <Btn
              v-for="example in group.examples"
              :key="example.label"
              :label="example.label"
              align="left"
              no-uppercase
              :aria-current="isActive(example) ? 'page' : undefined"
              :ui="{
                containerClass: ({ defaults }) => [defaults.all, 'playground-link', { 'is-current': isActive(example) }],
              }"
              :to="localePath({
                path: example.path,
                query: {
                  autogrow: example.autogrow === false ? 'false' : undefined,
                  utc: example.utc ? 'true' : undefined,
                  autoClose: example.autoClose ? 'true' : undefined,
                  virtual: example.virtual ? 'true' : undefined,
                  mode: example.mode,
                  variant: example.variant,
                  breakpoint: example.breakpoint ? 'true' : undefined,
                  external: example.external ? 'true' : undefined,
                  estimate: example.estimate,
                  cells: example.cells ? 'true' : undefined,
                  slot: example.slot,
                  ids: example.ids,
                  small: example.small ? 'true' : undefined,
                  short: example.short ? 'true' : undefined,
                  fullscreen: example.fullscreen ? 'true' : undefined,
                  slow: example.slow ? 'true' : undefined,
                  multi: example.multi ? 'true' : undefined,
                  controls: example.controls ? 'true' : undefined,
                  empty: example.empty ? 'true' : undefined,
                  feature: example.feature,
                  loading: example.loading ? 'true' : undefined,
                  warning: example.warning ? 'true' : undefined,
                  grouped: example.grouped ? 'true' : undefined,
                  header: example.header,
                  updates: example.updates ? 'true' : undefined,
                  ...example.query,
                },
              })"
              size="sm"
              no-hover-effect
            />
          </section>
        </nav>
      </aside>

      <div class="playground-content">
        <h1 class="playground-page-title">
          {{ activeExample?.label ?? 'Ukázka' }}
        </h1>
        <slot />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.playground-layout {
  min-height: 100vh;
  background-color: #fff;
  color: oklch(20.8% 0.042 265.755);
  .dark & {
    background-color: #0f0f0f;
    color: oklch(96.8% 0.007 247.896);
  }
}

.playground-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border-bottom-style: solid;
  border-bottom-width: 1px;
  border-color: oklch(92.9% 0.013 255.508);
  padding-inline: 1rem;
  padding-block: 0.5rem;
  .dark & {
    border-color: oklch(37.2% 0.044 257.287);
  }
}

.playground-brand {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  font-weight: 700;
  text-decoration-line: none;

  span {
    font-size: 0.875rem;
    line-height: 1.25rem;
    font-weight: 400;
    color: oklch(55.4% 0.046 257.417);
    .dark & {
      color: oklch(70.4% 0.04 256.788);
    }
  }
}

.playground-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.playground-menu-button {
  display: none;
}

.playground-body {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
}

.playground-sidebar {
  position: sticky;
  top: 0px;
  align-self: flex-start;
  overflow-y: auto;
  border-right-style: solid;
  border-right-width: 1px;
  border-color: oklch(92.9% 0.013 255.508);
  padding: 0.75rem;
  .dark & {
    border-color: oklch(37.2% 0.044 257.287);
  }
  max-height: 100dvh;
}

.playground-group {
  margin-bottom: 1rem;

  h2 {
    margin-bottom: 0.5rem;
    padding-inline: 0.5rem;
    font-size: 0.75rem;
    line-height: 1rem;
    font-weight: 600;
    letter-spacing: 0.025em;
    color: oklch(55.4% 0.046 257.417);
    text-transform: uppercase;
    .dark & {
      color: oklch(70.4% 0.04 256.788);
    }
  }
}

:deep(.playground-link) {
  display: flex;
  width: 100%;
  justify-content: flex-start;
  border-radius: 0.375rem;
  padding-inline: 0.5rem;
  padding-block: 0.375rem;
  text-align: left;
  font-size: 0.875rem;
  line-height: 1.25rem;
  white-space: normal;
  text-transform: none;
  text-decoration-line: none;

  &:hover {
    background-color: var(--example-hover);
  }

  &.is-current {
    font-weight: 600;
    background-color: var(--example-active-background);
    color: var(--example-accent);
  }

  &:focus-visible {
    outline-style: solid;
    outline-width: 2px;
    outline-offset: 2px;
    outline-color: var(--color-primary);
  }
}

.playground-content {
  min-width: 0px;
  background-color: oklch(98.4% 0.003 247.858);
  padding: 1.5rem;
  .dark & {
    background-color: #080808;
  }
}

.playground-content > :deep(main),
.playground-content > :deep(section) {
  border-radius: 0.75rem;
  border-style: solid;
  border-width: 1px;
  border-color: oklch(92.9% 0.013 255.508);
  background-color: #fff;
  padding: 1.25rem;
  .dark & {
    border-color: oklch(37.2% 0.044 257.287);
    background-color: #0f0f0f;
  }
}

.playground-page-title {
  margin-bottom: 1.25rem;
  font-size: 1.25rem;
  line-height: 1.75rem;
  font-weight: 600;
}

@media (max-width: 767px) {
  .playground-header {
    flex-wrap: wrap;
  }

  .playground-brand {
    white-space: nowrap;
  }

  .playground-actions {
    margin-left: auto;
  }

  .playground-content {
    padding: 16px;
  }

  .playground-menu-button {
    display: block;
  }

  .playground-body {
    grid-template-columns: minmax(0, 1fr);
  }

  .playground-sidebar {
    display: none;
    border-right: 0;
    border-bottom: 1px solid;
    max-height: 60vh;
    overflow-y: auto;

    &.is-open {
      display: block;
    }
  }
}
</style>
