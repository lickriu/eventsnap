export async function request(path: string, options?: RequestInit) {
  const response = await fetch('/api/' + path, options)
  if (!response.ok) {
    const info = await response.json().catch(() => ({}))
    throw new Error(typeof info.detail === 'string' ? info.detail : 'Check your details and try again.')
  }
  if (response.status !== 204) return response.json()
}
