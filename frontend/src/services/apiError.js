/**
 * The one error shape the UI handles. It deliberately does not carry the Axios
 * error, whose config contains the Authorization header and request body.
 */
export class ApiError extends Error {
  constructor(message, { status = null, code = null, fieldErrors = {} } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

/** Backend error body: { success, message, code?, errors?: [{ field, message }] } */
export function toApiError(error) {
  const { response } = error

  if (!response) {
    return new ApiError(
      'Could not reach the ExamGuard server. Check your connection and try again.',
      { code: 'NETWORK_ERROR' },
    )
  }

  const { status, data } = response
  const code = data?.code ?? null

  if (status >= 500) {
    return new ApiError('The server could not complete the request. Try again shortly.', {
      status,
      code,
    })
  }

  const errors = Array.isArray(data?.errors) ? data.errors : []
  return new ApiError(data?.message ?? 'The request could not be completed.', {
    status,
    code,
    fieldErrors: Object.fromEntries(errors.map(({ field, message }) => [field, message])),
  })
}
