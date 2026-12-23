import { useCallback, useMemo, useState } from 'react'
import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import RecordPicker from '../../components/form/RecordPicker.jsx'
import Pagination from '../../components/records/Pagination.jsx'
import Alert from '../../components/ui/Alert.jsx'
import Button from '../../components/ui/Button.jsx'
import DataTable from '../../components/ui/DataTable.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import TextField from '../../components/ui/TextField.jsx'
import { termLookup } from '../../features/academic/lookups.js'
import { useAuth } from '../../features/auth/useAuth.js'
import ChartPanel from '../../features/reports/ChartPanel.jsx'
import { canSeeReport, reports, REPORTS_PATH } from '../../features/reports/reportKinds.jsx'
import { createExamLookup, downloadReport, fetchReport } from '../../features/reports/reportService.js'
import { useApiData } from '../../hooks/useApiData.js'
import { checkDayOrder } from '../../lib/dayRange.js'
import NotFoundPage from '../NotFoundPage.jsx'
import ReportsTabs from './ReportsTabs.jsx'

const PAGE_SIZE = 20

function ReportTable({ title, description, columns, rows, emptyText }) {
  const [page, setPage] = useState(1)

  return (
    <Panel title={title} description={description}>
      {rows.length > 0 ? (
        <>
          <DataTable
            caption={title}
            columns={columns}
            rows={rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)}
          />
          <Pagination
            meta={{
              page,
              limit: PAGE_SIZE,
              total: rows.length,
              totalPages: Math.ceil(rows.length / PAGE_SIZE),
            }}
            onPageChange={setPage}
          />
        </>
      ) : (
        <p className="p-5 text-ink-muted">{emptyText}</p>
      )}
    </Panel>
  )
}

function ReportResult({ report, filters }) {
  const fetchThis = useCallback(() => fetchReport(report, filters), [report, filters])
  const { data, error, isLoading, reload } = useApiData(fetchThis)
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState(null)

  async function handleDownload() {
    setIsDownloading(true)
    setDownloadError(null)
    try {
      await downloadReport(report, filters)
    } catch (failure) {
      setDownloadError(failure.message)
    } finally {
      setIsDownloading(false)
    }
  }

  if (isLoading || error) {
    return (
      <div className="border bg-surface">
        <LoadState label="Creating the report" error={error} onRetry={reload} />
      </div>
    )
  }

  const tables = report.getTables(data)
  const hasRows = tables.some(({ rows }) => rows.length > 0)
  const charts = hasRows ? report.getCharts(data) : []

  return (
    <>
      {hasRows && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="secondary" loading={isDownloading} onClick={handleDownload}>
            Download CSV
          </Button>
          <p className="text-ink-muted">Dates and times in the file are in UTC.</p>
        </div>
      )}
      {downloadError && <Alert>{downloadError}</Alert>}
      {charts.length > 0 && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          {charts.map((chart) => (
            <ChartPanel key={chart.title} {...chart} />
          ))}
        </div>
      )}
      {tables.map((table) => (
        <ReportTable key={table.title} {...table} />
      ))}
    </>
  )
}

function validate({ required = [] }, values) {
  const errors = {}
  if (required.includes('examSessionId') && !values.examSessionId) {
    errors.examSessionId = 'Choose an exam.'
  }
  const dayProblem = checkDayOrder(values.from, values.to)
  if (dayProblem) errors.to = dayProblem
  return errors
}

function Report({ report }) {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const { lookup: examLookup, listsEveryExam } = useMemo(() => createExamLookup(user), [user])

  // The URL holds the report on show, so Back and a refresh bring it back.
  const query = searchParams.toString()
  const shown = useMemo(() => {
    const params = new URLSearchParams(query)
    if (!params.has('show')) return null
    return Object.fromEntries(
      report.filters.filter((name) => params.get(name)).map((name) => [name, params.get(name)]),
    )
  }, [query, report])

  const [values, setValues] = useState(() =>
    Object.fromEntries(report.filters.map((name) => [name, searchParams.get(name) ?? ''])),
  )
  const [errors, setErrors] = useState({})
  const [run, setRun] = useState(0)

  const change = (changes) => {
    setValues((current) => ({ ...current, ...changes }))
    setErrors({})
  }

  function handleSubmit(event) {
    event.preventDefault()
    const problems = validate(report, values)
    setErrors(problems)
    if (Object.keys(problems).length > 0) return

    const next = new URLSearchParams(Object.entries(values).filter(([, value]) => value))
    next.set('show', '1')
    // The same filters again mean "show me the latest".
    if (next.toString() === query) setRun((count) => count + 1)
    else setSearchParams(next, { replace: true })
  }

  const has = (name) => report.filters.includes(name)
  const isExamRequired = report.required?.includes('examSessionId')
  const canShow = shown && Object.keys(validate(report, shown)).length === 0

  return (
    <div className="space-y-6">
      <ReportsTabs />
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{report.title}</h2>
        <p className="mt-1 leading-6 text-ink-muted">{report.intro}</p>
      </div>

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {has('academicTermId') && (
            <RecordPicker
              label="Term"
              lookup={termLookup}
              value={values.academicTermId}
              placeholder="All terms"
              clearable
              floating
              onChange={(academicTermId) => change({ academicTermId, examSessionId: '' })}
            />
          )}
          <RecordPicker
            label="Exam"
            lookup={examLookup}
            params={
              values.academicTermId ? { academicTermId: values.academicTermId } : undefined
            }
            value={values.examSessionId}
            placeholder={isExamRequired ? 'Search and select' : 'All exams'}
            clearable={!isExamRequired}
            floating
            hint={listsEveryExam ? undefined : 'Lists the exams that have calculated results.'}
            error={errors.examSessionId}
            onChange={(examSessionId) => change({ examSessionId })}
          />
          {has('from') && (
            <>
              <TextField
                type="date"
                label="First day"
                value={values.from}
                onChange={(event) => change({ from: event.target.value })}
              />
              <TextField
                type="date"
                label="Last day"
                value={values.to}
                error={errors.to}
                onChange={(event) => change({ to: event.target.value })}
              />
            </>
          )}
        </div>
        <Button type="submit">Show report</Button>
      </form>

      {canShow ? (
        <ReportResult key={run} report={report} filters={shown} />
      ) : (
        <p className="border bg-surface p-5 leading-6 text-ink-muted">
          Choose what to include, then show the report. The server records each report you show or
          download in the audit log.
        </p>
      )}
    </div>
  )
}

export default function ReportPage() {
  const { reportKey } = useParams()
  const { user } = useAuth()
  const report = reports.find(({ key }) => key === reportKey)

  if (!report) return <NotFoundPage />
  if (!canSeeReport(report, user)) return <Navigate to={REPORTS_PATH} replace />
  // The key gives each report its own filters.
  return <Report key={report.key} report={report} />
}
