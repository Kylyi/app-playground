// The Wysiwyg playground's sample content: every node and mark the editor has, so nothing needs adding by hand.
// The image and the file are served by `server/api/files` from `server/assets/playground-files/samples`

const SAMPLE_FILE_PATH = 'samples/release-checklist.pdf'
const SAMPLE_IMAGE_SRC = '/api/files/samples/release-dashboard.png'

/** The sample file as the files model holds it, so its chip shows a size */
export const WYSIWYG_SAMPLE_FILE: IFile = {
  id: 'sample-checklist',
  name: 'release-checklist.pdf',
  path: SAMPLE_FILE_PATH,
  size: 39270,
  type: 'application/pdf',
}

export const WYSIWYG_SAMPLE_MARKDOWN = [
  '## Release notes',
  '',
  'The **Extended UI** layer runs on *UI 3.0* now. Thanks to <span data-type="mention" data-id="grace" data-label="Grace Hopper" data-mention-type="person">Grace Hopper</span> and <span data-type="mention" data-id="ada" data-label="Ada Lovelace" data-mention-type="person">Ada Lovelace</span> for the review of <span data-type="mention" data-id="gen-14" data-label="Kanban drag and drop" data-mention-type="task">Kanban drag and drop</span>.',
  '',
  'Drag the image or the file through the text to move them. <img src="/api/files/samples/release-dashboard.png" alt="Release dashboard" width="320" height="180" style="border-radius:4px;" float="right">Text can be {color:#db2777}coloured{/color}, {fs:18px}larger{/fs}, ++underlined++, ~~struck~~ or `inline code`. The checklist is attached: <span data-type="wysiwyg-file" uuid="sample-checklist" filepath="samples/release-checklist.pdf"></span> and the [breaking-changes guide](https://example.com/breaking-changes) is linked.',
  '',
  '- [x] Wysiwyg, MonacoEditor, Kanban',
  '- [x] Server render of the editor content',
  '- [ ] ImageZoomPreview drawing tools',
  '',
  '### What changed',
  '',
  '1. Tailwind 4 instead of UnoCSS',
  '2. Vue Vapor components',
  '   - Wysiwyg toolbar with shortcuts',
  '   - Mentions grouped by section, type `#`',
  '',
  ':::details',
  '',
  ':::detailsSummary',
  '',
  'Migration notes',
  '',
  ':::',
  '',
  ':::detailsContent',
  '',
  'Native Temporal dates replace the date library; run the codemod first.',
  '',
  ':::',
  '',
  ':::',
  '',
  '```ts',
  'import { Wysiwyg } from \'#layers/extended-ui\'',
  '',
  'const model = ref(\'## Hello\')',
  '```',
  '',
  '> Keep the model in markdown, HTML, JSON or text: the editor reads and writes all four.',
  '',
  '---',
  '',
  '{align:center}*Shipped with care, December 2026*',
].join('\n')

export const WYSIWYG_SAMPLE_HTML = '<h2>Release notes</h2><p>The <strong>Extended UI</strong> layer runs on <em>UI 3.0</em> now. Thanks to <span data-id="grace" data-label="Grace Hopper" data-mention-type="person" data-type="mention">Grace Hopper</span> and <span data-id="ada" data-label="Ada Lovelace" data-mention-type="person" data-type="mention">Ada Lovelace</span> for the review of <span data-id="gen-14" data-label="Kanban drag and drop" data-mention-type="task" data-type="mention">Kanban drag and drop</span>.</p><p>Drag the image or the file through the text to move them. <img width="320" height="180" alt="Release dashboard" src="/api/files/samples/release-dashboard.png" float="right" style="border-radius: 4px;">Text can be <span style="color: rgb(219, 39, 119);">coloured</span>, <span style="font-size: 18px;">larger</span>, <u>underlined</u>, <s>struck</s> or <code>inline code</code>. The checklist is attached: <span uuid="sample-checklist" filepath="samples/release-checklist.pdf" data-type="wysiwyg-file"></span> and the <a target="_blank" rel="noopener noreferrer nofollow" class="link wysiwyg-link" data-id="5cd5623d-f683-417c-9004-59a28497f233" href="https://example.com/breaking-changes">breaking-changes guide</a> is linked.</p><ul data-type="taskList"><li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Wysiwyg, MonacoEditor, Kanban</p></div></li><li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Server render of the editor content</p></div></li><li data-checked="false" data-type="taskItem"><label><input type="checkbox"><span></span></label><div><p>ImageZoomPreview drawing tools</p></div></li></ul><h3>What changed</h3><ol><li><p>Tailwind 4 instead of UnoCSS</p></li><li><p>Vue Vapor components</p><ul><li><p>Wysiwyg toolbar with shortcuts</p></li><li><p>Mentions grouped by section, type <code>#</code></p></li></ul></li></ol><details class="details"><summary class="details-summary">Migration notes</summary><div class="details-content" data-type="detailsContent"><p>Native Temporal dates replace the date library; run the codemod first.</p></div></details><pre><code class="language-ts">import { Wysiwyg } from \'#layers/extended-ui\'\n\nconst model = ref(\'## Hello\')</code></pre><blockquote><p>Keep the model in markdown, HTML, JSON or text: the editor reads and writes all four.</p></blockquote><div data-type="horizontalRule"><hr></div><p style="text-align: center;"><em>Shipped with care, December 2026</em></p>'

// JSON, built from small helpers so it stays readable
const text = (value: string, marks?: Array<{ type: string, attrs?: Record<string, unknown> }>) => ({ type: 'text', text: value, ...(marks ? { marks } : {}) })
const paragraph = (content: unknown[], attrs?: Record<string, unknown>) => ({ type: 'paragraph', ...(attrs ? { attrs } : {}), content })
const mention = (id: string, label: string, mentionType: string) => ({ type: 'mention', attrs: { id, label, mentionType } })
function item(type: 'listItem' | 'taskItem', value: string, extra: unknown[] = [], checked?: boolean) {
  return {
    type,
    ...(type === 'taskItem' ? { attrs: { checked } } : {}),
    content: [paragraph([text(value)]), ...extra],
  }
}

export const WYSIWYG_SAMPLE_JSON = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [text('Release notes')] },
    paragraph([
      text('The '),
      text('Extended UI', [{ type: 'bold' }]),
      text(' layer runs on '),
      text('UI 3.0', [{ type: 'italic' }]),
      text(' now. Thanks to '),
      mention('grace', 'Grace Hopper', 'person'),
      text(' and '),
      mention('ada', 'Ada Lovelace', 'person'),
      text(' for the review of '),
      mention('gen-14', 'Kanban drag and drop', 'task'),
      text('.'),
    ]),
    // The image sits in the text, after the first sentence; the text after it wraps on its left
    paragraph([
      text('Drag the image or the file through the text to move them. '),
      {
        type: 'wysiwygImage',
        attrs: { src: SAMPLE_IMAGE_SRC, alt: 'Release dashboard', width: 320, height: 180, style: 'border-radius:4px;', float: 'right' },
      },
      text('Text can be '),
      text('coloured', [{ type: 'textStyle', attrs: { color: '#db2777' } }]),
      text(', '),
      text('larger', [{ type: 'textStyle', attrs: { fontSize: '18px' } }]),
      text(', '),
      text('underlined', [{ type: 'underline' }]),
      text(', '),
      text('struck', [{ type: 'strike' }]),
      text(' or '),
      text('inline code', [{ type: 'code' }]),
      text('. The checklist is attached: '),
      { type: 'wysiwygFile', attrs: { uuid: 'sample-checklist', filepath: SAMPLE_FILE_PATH } },
      text(' and the '),
      text('breaking-changes guide', [{ type: 'link', attrs: { href: 'https://example.com/breaking-changes' } }]),
      text(' is linked.'),
    ]),
    {
      type: 'taskList',
      content: [
        item('taskItem', 'Wysiwyg, MonacoEditor, Kanban', [], true),
        item('taskItem', 'Server render of the editor content', [], true),
        item('taskItem', 'ImageZoomPreview drawing tools', [], false),
      ],
    },
    { type: 'heading', attrs: { level: 3 }, content: [text('What changed')] },
    {
      type: 'orderedList',
      content: [
        item('listItem', 'Tailwind 4 instead of UnoCSS'),
        item('listItem', 'Vue Vapor components', [{
          type: 'bulletList',
          content: [
            item('listItem', 'Wysiwyg toolbar with shortcuts'),
            { type: 'listItem', content: [paragraph([text('Mentions grouped by section, type '), text('#', [{ type: 'code' }])])] },
          ],
        }]),
      ],
    },
    {
      type: 'details',
      content: [
        { type: 'detailsSummary', content: [text('Migration notes')] },
        { type: 'detailsContent', content: [paragraph([text('Native Temporal dates replace the date library; run the codemod first.')])] },
      ],
    },
    {
      type: 'codeBlock',
      attrs: { language: 'ts' },
      content: [text('import { Wysiwyg } from \'#layers/extended-ui\'\n\nconst model = ref(\'## Hello\')')],
    },
    { type: 'blockquote', content: [paragraph([text('Keep the model in markdown, HTML, JSON or text: the editor reads and writes all four.')])] },
    { type: 'horizontalRule' },
    paragraph([text('Shipped with care, December 2026', [{ type: 'italic' }])], { textAlign: 'center' }),
  ],
}

// Text on both sides of an image: an image set to "Anywhere in the text" (`float="free"`) sits over the text at
// `data-free-x` across it (0 left, 1 right), from the line it is on, and the text runs on both sides of it
const BOARD_IMAGE_SRC = '/api/files/samples/sprint-board.png'

function freeImage(options: { src: string, alt: string, width: number, height: number, freeX: number }) {
  const { src, alt, width, height, freeX } = options

  return `<img src="${src}" alt="${alt}" width="${width}" height="${height}" style="border-radius:4px;" `
    + `float="free" data-free-x="${freeX}">`
}

const ARTICLE_PARAGRAPHS = [
  'The release started as a small clean-up and grew into a new home for the editor. Every part of it was moved '
  + 'out of the old monorepo, and the parts that only worked there were rewritten so that any Nuxt app can use them.',
  'The biggest change is how images sit in the text. An image can still wrap on the left or on the right, as it '
  + 'always could, but it can now also go anywhere in the column, and the text runs on both of its sides, the way a '
  + 'magazine page does. Drag it across the text: an outline shows where it will land, '
  + 'and the text opens around it when you let go. The text is still ordinary text: the caret, the selection, formatting and mentions all work '
  + 'as they do anywhere else, because the editor only adds an invisible gap where a line meets the image.',
  'The board on the left is a second image, nearer the edge of the column. When one side of an image is too narrow '
  + 'for words, that side stays empty, as it does in a word processor, and the text only runs on the wider side. '
  + 'Make the editor narrower and the gaps are worked out again, line by line, from the top.',
  'Blocks that cannot wrap, such as a code block or the details box, start below an image instead of running '
  + 'under it. Everything else wraps: paragraphs, headings, lists and quotes.',
  'Saved content keeps the image\'s place in the text and its place across the column. Anything that reads the '
  + 'markdown or the HTML without the editor shows the image wrapped on the side it is closer to.',
]

/** An article with two images the text runs around on both sides */
export const WYSIWYG_ARTICLE_MARKDOWN = [
  '## Text around images',
  '',
  ARTICLE_PARAGRAPHS[0],
  '',
  `${freeImage({ src: SAMPLE_IMAGE_SRC, alt: 'Release dashboard', width: 256, height: 144, freeX: 0.5 })}${
    ARTICLE_PARAGRAPHS[1]}`,
  '',
  `${freeImage({ src: BOARD_IMAGE_SRC, alt: 'Sprint board', width: 150, height: 177, freeX: 0.12 })}${
    ARTICLE_PARAGRAPHS[2]}`,
  '',
  ARTICLE_PARAGRAPHS[3],
  '',
  '```ts',
  'const model = ref(\'## Hello\')',
  '```',
  '',
  ARTICLE_PARAGRAPHS[4],
].join('\n')

/**
 * A long document (3000 paragraphs) with free images at its start, middle and end: typing far from an image does no
 * layout, and typing next to one lays out only the lines beside it
 */
export function wysiwygBigDocumentMarkdown(paragraphs = 3000) {
  const images = new Map([
    [3, { src: SAMPLE_IMAGE_SRC, alt: 'Release dashboard', width: 256, height: 144, freeX: 0.5 }],
    [Math.floor(paragraphs / 2), { src: BOARD_IMAGE_SRC, alt: 'Sprint board', width: 150, height: 177, freeX: 0.85 }],
    [paragraphs - 4, { src: SAMPLE_IMAGE_SRC, alt: 'Release dashboard', width: 256, height: 144, freeX: 0.3 }],
  ])

  const lines = ['## A long document', '']

  for (let index = 0; index < paragraphs; index++) {
    const image = images.get(index)
    const text = `Paragraph ${index + 1}: ${ARTICLE_PARAGRAPHS[index % ARTICLE_PARAGRAPHS.length]}`

    lines.push(image ? freeImage(image) + text : text, '')
  }

  return lines.join('\n')
}
