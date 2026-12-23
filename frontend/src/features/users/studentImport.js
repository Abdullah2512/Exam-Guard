import { parseCsv } from '../../lib/csv.js'
import { createRecord, fetchRecords } from '../academic/academicService.js'
import { ROLES } from '../auth/roles.js'
import { validateEmail } from './userFields.js'
import { createUser } from './userService.js'

export const MAX_STUDENTS = 500

export const COLUMNS = ['First name', 'Last name', 'Email', 'Student number']

const headers = {
  givenName: ['firstname', 'givenname'],
  familyName: ['lastname', 'familyname', 'surname'],
  email: ['email', 'emailaddress'],
  studentNumber: ['studentnumber', 'studentid', 'rollnumber', 'rollno', 'registrationnumber'],
}

const normalize = (header) => header.toLowerCase().replace(/[^a-z]/g, '')

function getRowError({ givenName, familyName, email, studentNumber }, seen) {
  if (!givenName || !familyName) return 'The first or last name is missing.'
  if (givenName.length > 100 || familyName.length > 100) return 'A name is too long.'
  if (!studentNumber) return 'The student number is missing.'
  if (studentNumber.length > 64) return 'The student number is too long.'
  if (validateEmail(email)) return 'The email address is not valid.'
  if (seen.has(email.toLowerCase())) return 'This email address is in the file twice.'
  if (seen.has(studentNumber)) return 'This student number is in the file twice.'
  return undefined
}

/** Reads the file's text into students, each with a `line` and perhaps an `error`. */
export function readStudents(text) {
  const [headerRow = [], ...rows] = parseCsv(text)
  const found = headerRow.map(normalize)
  const positions = Object.entries(headers).map(([name, accepted]) => [
    name,
    found.findIndex((header) => accepted.includes(header)),
  ])
  const missing = positions.flatMap(([, position], index) => (position < 0 ? [COLUMNS[index]] : []))
  if (missing.length > 0) throw new Error(`The first row has no column named ${missing.join(', ')}.`)
  if (rows.length === 0) throw new Error('The file has no students below its first row.')
  if (rows.length > MAX_STUDENTS) {
    throw new Error(`The file has ${rows.length} students. Split it into files of ${MAX_STUDENTS} or fewer.`)
  }

  const seen = new Set()
  return rows.map((row, index) => {
    const student = Object.fromEntries(
      positions.map(([name, position]) => [name, row[position] ?? '']),
    )
    const error = getRowError(student, seen)
    seen.add(student.email.toLowerCase()).add(student.studentNumber)
    return { ...student, id: index, line: index + 2, error }
  })
}

const CHARACTERS = ['abcdefghijkmnpqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '#%*?!']

function pick(characters) {
  const [number] = crypto.getRandomValues(new Uint32Array(1))
  return characters[number % characters.length]
}

/** A random password that meets the API's rules and starts with a letter. */
function createPassword() {
  const letters = CHARACTERS[0] + CHARACTERS[1]
  return Array.from({ length: 3 }, () => pick(letters) + CHARACTERS.map(pick).join('')).join('')
}

async function findStudent({ studentNumber }) {
  const { items } = await fetchRecords('student-profiles', { search: studentNumber, limit: 100 })
  return items.find((profile) => profile.studentNumber === studentNumber)
}

/**
 * Creates one student's account, unless their number has one, and enrolls them
 * if an offering is given. Resolves to { outcome, password? } or { error, password? }.
 */
export async function importStudent(student, { programId, courseOfferingId }) {
  let password
  let outcome = 'Account created'
  try {
    const existing = await findStudent(student)
    if (existing && existing.email.toLowerCase() !== student.email.toLowerCase()) {
      return { error: 'This student number belongs to an account with another email address.' }
    }
    let userId = existing?.userId
    if (existing) {
      outcome = 'Already had an account'
    } else {
      const { givenName, familyName, email, studentNumber } = student
      const newPassword = createPassword()
      const user = await createUser({
        givenName,
        familyName,
        email,
        password: newPassword,
        roles: [ROLES.STUDENT],
        accountStatus: 'active',
        studentProfile: { studentNumber, programId },
      })
      password = newPassword
      userId = user.id
    }
    if (courseOfferingId) {
      const { meta } = await fetchRecords('enrollments', {
        courseOfferingId,
        studentUserId: userId,
        limit: 1,
      })
      if (meta.total > 0) return { outcome: `${outcome}, already enrolled`, password }
      await createRecord('enrollments', { courseOfferingId, studentUserId: userId })
      outcome += ', enrolled'
    }
    return { outcome, password }
  } catch (error) {
    if (password) return { error: `Account created, but not enrolled. ${error.message}`, password }
    return {
      error: error.code === 'CONFLICT' ? 'Another account uses this email address.' : error.message,
    }
  }
}
