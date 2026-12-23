const MAX_LIMIT = 100 // The API's largest page.

/** Every item of a paginated list, for the few places that need all of them. */
export async function fetchAllPages(fetchPage, params) {
  const first = await fetchPage({ ...params, page: 1, limit: MAX_LIMIT })
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.meta.totalPages - 1) }, (_, index) =>
      fetchPage({ ...params, page: index + 2, limit: MAX_LIMIT }),
    ),
  )
  return [first, ...rest].flatMap(({ items }) => items)
}
