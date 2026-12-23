import { useRef, useState } from 'react'
import RecordPicker from '../../components/form/RecordPicker.jsx'
import DetailHeader from '../../components/records/DetailHeader.jsx'
import RecordName from '../../components/records/RecordName.jsx'
import Alert from '../../components/ui/Alert.jsx'
import Button from '../../components/ui/Button.jsx'
import DataTable from '../../components/ui/DataTable.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { offeringLookup, programLookup } from '../../features/academic/lookups.js'
import { COLUMNS, importStudent, readStudents } from '../../features/users/studentImport.js'
import { downloadCsv, toCsv } from '../../lib/csv.js'

const columns = [
  {
    key: 'student',
    header: 'Student',
    className: 'w-1/2',
    render: ({ givenName, familyName, studentNumber, email }) => (
      <RecordName detail={`${studentNumber}, ${email}`}>
        {givenName} {familyName}
      </RecordName>
    ),
  },
  {
    key: 'outcome',
    header: 'Outcome',
    render: ({ line, error, result }) => {
      const problem = error ?? result?.error
      if (problem) {
        return (
          <span className="wrap-anywhere text-danger">
            {error && `Row ${line}: `}
            {problem}
          </span>
        )
      }
      return result?.outcome ?? <span className="text-ink-muted">Ready</span>
    },
  },
]

export default function ImportStudentsPage() {
  const [programId, setProgramId] = useState('')
  const [courseOfferingId, setCourseOfferingId] = useState('')
  const [students, setStudents] = useState([]) // Each gets a `result` when imported.
  const [fileError, setFileError] = useState(null)
  const [progress, setProgress] = useState(null) // How many are done, while importing.
  const inFlight = useRef(false)

  const ready = students.filter(({ error, result }) => !error && (!result || result.error))
  const done = students.filter(({ result }) => result && !result.error)
  const withPassword = students.filter(({ password }) => password)
  const isImporting = progress !== null

  async function handleFile(event) {
    const [file] = event.target.files
    event.target.value = '' // Lets the same file be chosen again after a correction.
    if (!file) return
    setFileError(null)
    setStudents([])
    try {
      setStudents(readStudents(await file.text()))
    } catch (error) {
      setFileError(error.message)
    }
  }

  async function handleImport() {
    if (inFlight.current) return
    inFlight.current = true
    // One at a time, so that an interruption leaves a clear picture.
    for (const [index, student] of ready.entries()) {
      setProgress(index)
      const { password, ...result } = await importStudent(student, { programId, courseOfferingId })
      setStudents((current) =>
        current.map((item) =>
          item.id === student.id ? { ...item, result, password: password ?? item.password } : item,
        ),
      )
    }
    setProgress(null)
    inFlight.current = false
  }

  return (
    <div className="space-y-6">
      <DetailHeader
        backTo="/users"
        backLabel="Users"
        title="Import students"
        subtitle="Create student accounts from a CSV file, and enroll the students in a course."
      />

      <Panel title="File">
        <div className="space-y-5 p-5">
          <p className="leading-6 text-ink-muted">
            The first row needs these columns: {COLUMNS.join(', ')}. In Excel, save the sheet as CSV.
          </p>
          <div className="grid gap-5 md:grid-cols-2">
            <RecordPicker
              label="Program"
              lookup={programLookup}
              value={programId}
              disabled={isImporting}
              floating
              hint="All students in the file join this program."
              onChange={(id) => setProgramId(id)}
            />
            <RecordPicker
              label="Course offering (optional)"
              lookup={offeringLookup}
              value={courseOfferingId}
              disabled={isImporting}
              clearable
              floating
              hint="Enrolls everyone in the file in this course."
              onChange={(id) => setCourseOfferingId(id)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="w-full min-w-0 font-medium sm:w-auto">
              <span className="mb-1.5 block">CSV file</span>
              <input
                type="file"
                accept=".csv,text/csv"
                disabled={isImporting}
                onChange={handleFile}
                className="block w-full font-normal file:mr-3 file:h-11 file:border file:border-solid file:border-line file:bg-surface file:px-4 file:font-medium"
              />
            </label>
            <button
              type="button"
              onClick={() => downloadCsv(toCsv([COLUMNS]), 'students-template.csv')}
              className="self-end py-3 font-medium text-teal hover:underline"
            >
              Download empty template
            </button>
          </div>
          {fileError && <Alert>{fileError}</Alert>}
        </div>
      </Panel>

      {students.length > 0 && (
        <Panel
          title="Students"
          description={`${students.length} in the file, ${done.length} imported.`}
        >
          <div className="space-y-4 border-b p-5">
            {ready.length > 0 && (
              <div className="flex flex-wrap items-center gap-4">
                <Button loading={isImporting} disabled={!programId} onClick={handleImport}>
                  {isImporting
                    ? `Importing ${progress + 1}`
                    : `Import ${ready.length} ${ready.length === 1 ? 'student' : 'students'}`}
                </Button>
                {!programId && <p className="text-ink-muted">Choose the program first.</p>}
              </div>
            )}
            {withPassword.length > 0 && !isImporting && (
              <>
                <Alert tone="info">
                  Download the initial passwords now. They cannot be shown again after you leave this
                  page. Students can change theirs under My account.
                </Alert>
                <Button
                  variant="secondary"
                  onClick={() =>
                    downloadCsv(
                      toCsv([
                        [...COLUMNS, 'Initial password'],
                        ...withPassword.map((student) => [
                          student.givenName,
                          student.familyName,
                          student.email,
                          student.studentNumber,
                          student.password,
                        ]),
                      ]),
                      'student-passwords.csv',
                    )
                  }
                >
                  Download passwords
                </Button>
              </>
            )}
            {ready.length === 0 && withPassword.length === 0 && (
              <p className="text-ink-muted">
                {done.length > 0 ? 'All done.' : 'Correct the rows below in your file and choose it again.'}
              </p>
            )}
          </div>
          <DataTable caption="Students in the file" columns={columns} rows={students} />
        </Panel>
      )}
    </div>
  )
}
