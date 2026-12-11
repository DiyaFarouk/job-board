const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers)
  const token = localStorage.getItem('token')

  if (token) headers.set('Authorization', `Bearer ${token}`)

  let body = options.body
  if (body && typeof body !== 'string' && !(body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(body)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    body,
    credentials: 'include',
  })

  const contentType = response.headers.get('content-type') || ''
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text()

  if (!response.ok) {
    const message = typeof data === 'object' && data !== null
      ? data.message || 'The request could not be completed.'
      : data || 'The request could not be completed.'
    const error = new Error(message)
    error.status = response.status
    throw error
  }

  return data
}
