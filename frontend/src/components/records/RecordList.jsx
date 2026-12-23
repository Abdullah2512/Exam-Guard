import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApiData } from '../../hooks/useApiData.js'
import RecordPicker from '../form/RecordPicker.jsx'
import SelectField from '../form/SelectField.jsx'
import TextField from '../ui/TextField.jsx'
import Button from '../ui/Button.jsx'
import DataTable from '../ui/DataTable.jsx'
import LoadState from '../ui/LoadState.jsx'
import Pagination from './Pagination.jsx'
import SearchField from './SearchField.jsx'

function Filter({ filter, value, params, onChange }) {
  const { label, lookup, options, emptyLabel, type } = filter

  if (type === 'date') {
    return (
      <TextField
        type="date"
        label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    )
  }

  return lookup ? (
    <RecordPicker
      label={label}
      lookup={lookup}
      params={params}
      value={value}
      placeholder={emptyLabel}
      clearable
      floating
      onChange={onChange}
    />
  ) : (
    <SelectField
      label={label}
      options={options}
      emptyLabel={emptyLabel}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

/**
 * Searchable, filterable, paginated table. Its state lives in the URL, so Back
 * and shared links restore it; `urlPrefix` separates two lists on one page.
 *
 * fetchPage(params) -> { items, meta } must be stable, as must `baseParams`.
 * Without a `searchLabel` there is no search box, for lists the API cannot search.
 * filters: { name, label, emptyLabel, options | lookup | type: 'date', toParams?(value),
 *   getLookupParams?(read) narrows a lookup by another filter's value,
 *   resets?: names of the filters cleared when this one changes }
 */
export default function RecordList({
  caption,
  fetchPage,
  baseParams,
  columns,
  filters = [],
  searchLabel,
  emptyText,
  urlPrefix = '',
}) {
  const [searchParams, setSearchParams] = useSearchParams()
  const read = (name) => searchParams.get(urlPrefix + name) ?? ''

  const search = searchLabel ? read('search') : ''
  const page = Math.max(1, Number.parseInt(read('page'), 10) || 1)
  const isFiltered = Boolean(search.trim()) || filters.some(({ name }) => read(name))

  const query = { page }
  if (search.trim()) query.search = search.trim()
  for (const { name, toParams } of filters) {
    const value = read(name)
    if (value) Object.assign(query, toParams ? toParams(value) : { [name]: value })
  }
  const queryKey = JSON.stringify(query)

  const fetchRows = useCallback(
    () => fetchPage({ ...baseParams, ...JSON.parse(queryKey) }),
    [fetchPage, baseParams, queryKey],
  )
  const { data, error, isLoading, reload } = useApiData(fetchRows)

  function update(changes) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [name, value] of Object.entries(changes)) {
          if (value) next.set(urlPrefix + name, value)
          else next.delete(urlPrefix + name)
        }
        return next
      },
      { replace: true },
    )
  }

  const clearLabel = searchLabel ? 'Clear search and filters' : 'Clear filters'
  const clearFilters = () =>
    update(Object.fromEntries(['search', 'page', ...filters.map(({ name }) => name)].map((name) => [name, ''])))

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {searchLabel && (
          <SearchField
            label={searchLabel}
            value={search}
            onChange={(value) => update({ search: value, page: '' })}
          />
        )}
        {filters.map((filter) => (
          <Filter
            key={filter.name}
            filter={filter}
            value={read(filter.name)}
            params={filter.getLookupParams?.(read)}
            onChange={(value) =>
              update({
                ...Object.fromEntries((filter.resets ?? []).map((name) => [name, ''])),
                [filter.name]: value,
                page: '',
              })
            }
          />
        ))}
      </div>

      <div className="@container border bg-surface" aria-busy={isLoading}>
        {!data || error ? (
          <LoadState label={`Loading ${caption.toLowerCase()}`} error={error} onRetry={reload} />
        ) : data.items.length > 0 ? (
          <div className={isLoading ? 'opacity-60' : ''}>
            <DataTable caption={caption} columns={columns} rows={data.items} />
            <Pagination meta={data.meta} onPageChange={(next) => update({ page: String(next) })} />
          </div>
        ) : (
          <div className="p-5">
            <p className="text-ink-muted">
              {data.meta.total > 0
                ? 'This page is past the end of the list.'
                : isFiltered
                  ? searchLabel
                    ? 'Nothing matches your search and filters.'
                    : 'Nothing matches your filters.'
                  : emptyText}
            </p>
            {data.meta.total > 0 ? (
              <Button variant="secondary" onClick={() => update({ page: '' })} className="mt-4">
                Go to the first page
              </Button>
            ) : (
              isFiltered && (
                <Button variant="secondary" onClick={clearFilters} className="mt-4">
                  {clearLabel}
                </Button>
              )
            )}
          </div>
        )}
        {error && isFiltered && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={clearFilters}>
              {clearLabel}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
