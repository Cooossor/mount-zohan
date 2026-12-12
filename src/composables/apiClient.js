export class ApiRequestError extends Error {
  constructor(message, status = 0, payload = {}) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.payload = payload
  }
}

export async function apiRequest(path, { method = 'GET', body, token, headers = {} } = {}) {
  const requestHeaders = { ...headers }
  if (body !== undefined) requestHeaders['content-type'] = 'application/json'
  if (token) requestHeaders.authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(path, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    })
  } catch {
    throw new ApiRequestError('Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.')
  }

  const contentType = response.headers.get('content-type') || ''
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => ({}))
    : {}
  if (!response.ok) {
    const fallback = response.status === 404
      ? `Серверный маршрут ${method} ${path} не найден.`
      : `Ошибка сервера (${response.status}).`
    throw new ApiRequestError(payload.error || fallback, response.status, payload)
  }
  return payload
}
