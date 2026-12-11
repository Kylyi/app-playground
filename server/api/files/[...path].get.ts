// Serves what `index.post.ts` stored
export default defineEventHandler(async event => {
  const path = getRouterParam(event, 'path') ?? ''
  const storage = useStorage('playground-files')
  const data = await storage.getItemRaw<Uint8Array>(path)

  if (!data) {
    throw createError({ statusCode: 404, statusMessage: 'File not found' })
  }

  const meta = await storage.getItem<{ type: string }>(`${path}.meta`)
  setHeader(event, 'Content-Type', meta?.type ?? 'application/octet-stream')
  setHeader(event, 'Cache-Control', 'private, max-age=3600')

  return data
})
