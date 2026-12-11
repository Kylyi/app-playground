const SAMPLE_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
}

// Serves what `index.post.ts` stored, and the playground's sample files (`server/assets/playground-files`)
export default defineEventHandler(async event => {
  const path = getRouterParam(event, 'path') ?? ''
  const storage = useStorage('playground-files')
  const uploaded = await storage.getItemRaw<Uint8Array>(path)
  const data = uploaded ?? await useStorage('assets:server').getItemRaw<Uint8Array>(`playground-files/${path}`)

  if (!data) {
    throw createError({ statusCode: 404, statusMessage: 'File not found' })
  }

  const meta = uploaded ? await storage.getItem<{ type: string }>(`${path}.meta`) : undefined
  const type = meta?.type ?? SAMPLE_TYPES[path.split('.').at(-1) ?? ''] ?? 'application/octet-stream'

  setHeader(event, 'Content-Type', type)
  setHeader(event, 'Cache-Control', 'private, max-age=3600')

  return data
})
