
const BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  'http://127.0.0.1:8001/api'
).replace(/\/+$/, '')

export function getCandidateSession() {
  try {
    const storage = sessionStorage.getItem('hireai_current_user')
      ? sessionStorage
      : localStorage

    const user = JSON.parse(
      storage.getItem('hireai_current_user') || 'null'
    )

    const token =
      user?.access_token ||
      user?.accessToken ||
      user?.token ||
      storage.getItem('hireai_access_token')

    const role = user?.role || user?.accountType

    if (!user || !token || role !== 'candidate') {
      return { user: null, token: null }
    }

    return { user, token }

  } catch {
    return { user: null, token: null }
  }
}

export async function candidateApi(
  path,
  { method = 'GET', body, signal } = {}
) {
  const { token } = getCandidateSession()

  if (!token) {
    throw new Error('Please log in again.')
  }

  const endpoint = path
    .replace(/^\/api(?=\/|$)/, '')
    .replace(/^\/+/, '')

  const headers = {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
  }

  const isFormData = body instanceof FormData

  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json'
  }

  let response

  try {
    response = await fetch(`${BASE_URL}/${endpoint}`, {
      method,
      headers,
      signal,
      body:
        body === undefined
          ? undefined
          : isFormData
            ? body
            : JSON.stringify(body),
    })

  } catch (error) {
    if (error.name === 'AbortError') {
      throw error
    }

    throw new Error(
      'Unable to connect to the backend server.'
    )
  }

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(
        'Session expired. Please log out and log in again.'
      )
    }

    const message = Array.isArray(data?.detail)
      ? data.detail.map(item => item.msg).join(', ')
      : typeof data?.detail === 'string'
        ? data.detail
        : null

    const error = new Error(
      message || `Request failed (${response.status})`
    )

    error.status = response.status

    throw error
  }

  return data
}

export function formatStatus(status) {
  return String(status || 'unknown')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, char => char.toUpperCase())
}

export function formatDate(value) {
  if (!value) return 'Not available'

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? 'Not available'
    : date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Dhaka',
      })
}
