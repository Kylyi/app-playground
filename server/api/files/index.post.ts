// A stand-in for the files server the UI layers upload to (`runtimeConfig.public.filesHost`, `/api/files`).
// Files live in memory for as long as the dev server runs; the Wysiwyg playground uses it to show uploads end to end.
export default defineEventHandler(async event => {
  const parts = await readMultipartFormData(event)
  const files = (parts ?? []).filter(part => part.name === 'files' && part.filename)

  if (!files.length) {
    throw createError({ statusCode: 400, statusMessage: 'No files' })
  }

  // Slow enough to see a file's upload state in the editor
  await new Promise(resolve => setTimeout(resolve, 900))

  const storage = useStorage('playground-files')
  const uploadedFiles = await Promise.all(files.map(async part => {
    const path = `${crypto.randomUUID()}/${part.filename!.replace(/[^\w.-]+/g, '-')}`

    await storage.setItemRaw(path, part.data)
    await storage.setItem(`${path}.meta`, { type: part.type ?? 'application/octet-stream' })

    return {
      id: path,
      name: part.filename,
      path,
      size: part.data.length,
      type: part.type,
    }
  }))

  return { uploadedFiles }
})
