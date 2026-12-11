// Nitro inlines `raw:` imports as strings (shared: the app sees server
// routes through the typed `$fetch` / `useFetch` responses)
declare module 'raw:*' {
  const content: string
  export default content
}
