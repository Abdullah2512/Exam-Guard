const pool = require('../config/db');

const buildMeta = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

const buildUpdateSet = (fields, fieldMap) => {
  const setClauses = [];
  const params = [];
  let idx = 1;
  for (const [key, column] of Object.entries(fieldMap)) {
    if (fields[key] !== undefined) {
      setClauses.push(`${column} = $${idx++}`);
      params.push(fields[key]);
    }
  }
  return { setClauses, params, nextIdx: idx };
};

// ===========================================================================
// Mappers
// ===========================================================================
const mapDepartment = (r) => ({
  id: r.id,
  departmentCode: r.department_code,
  name: r.name,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapProgram = (r) => ({
  id: r.id,
  departmentId: r.department_id,
  departmentCode: r.department_code || null,
  departmentName: r.department_name || null,
  programCode: r.program_code,
  name: r.name,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapTerm = (r) => ({
  id: r.id,
  termCode: r.term_code,
  name: r.name,
  startsOn: r.starts_on,
  endsOn: r.ends_on,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapCourse = (r) => ({
  id: r.id,
  departmentId: r.department_id,
  departmentCode: r.department_code || null,
  departmentName: r.department_name || null,
  courseCode: r.course_code,
  title: r.title,
  credits: Number(r.credits),
  description: r.description,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapSection = (r) => ({
  id: r.id,
  programId: r.program_id,
  programCode: r.program_code || null,
  programName: r.program_name || null,
  academicTermId: r.academic_term_id,
  termCode: r.term_code || null,
  termName: r.term_name || null,
  sectionCode: r.section_code,
  name: r.name,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapStudentProfile = (r) => ({
  userId: r.user_id,
  email: r.email || null,
  givenName: r.given_name || null,
  familyName: r.family_name || null,
  accountStatus: r.account_status || null,
  studentNumber: r.student_number,
  programId: r.program_id,
  programCode: r.program_code || null,
  programName: r.program_name || null,
  departmentId: r.department_id || null,
  departmentCode: r.department_code || null,
  admittedOn: r.admitted_on,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapInstructorProfile = (r) => ({
  userId: r.user_id,
  email: r.email || null,
  givenName: r.given_name || null,
  familyName: r.family_name || null,
  accountStatus: r.account_status || null,
  employeeNumber: r.employee_number,
  departmentId: r.department_id,
  departmentCode: r.department_code || null,
  departmentName: r.department_name || null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapCourseOffering = (r) => ({
  id: r.id,
  courseId: r.course_id,
  courseCode: r.course_code || null,
  courseTitle: r.course_title || null,
  credits: r.credits !== undefined ? Number(r.credits) : null,
  programId: r.program_id,
  programCode: r.program_code || null,
  programName: r.program_name || null,
  academicTermId: r.academic_term_id,
  termCode: r.term_code || null,
  termName: r.term_name || null,
  sectionId: r.section_id,
  sectionCode: r.section_code || null,
  sectionName: r.section_name || null,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapOfferingInstructor = (r) => ({
  courseOfferingId: r.course_offering_id,
  instructorUserId: r.instructor_user_id,
  employeeNumber: r.employee_number || null,
  email: r.email || null,
  givenName: r.given_name || null,
  familyName: r.family_name || null,
  departmentId: r.department_id || null,
  departmentCode: r.department_code || null,
  assignedBy: r.assigned_by,
  assignedAt: r.assigned_at,
});

const mapEnrollment = (r) => ({
  id: r.id,
  courseOfferingId: r.course_offering_id,
  studentUserId: r.student_user_id,
  studentNumber: r.student_number || null,
  email: r.email || null,
  givenName: r.given_name || null,
  familyName: r.family_name || null,
  courseId: r.course_id || null,
  courseCode: r.course_code || null,
  courseTitle: r.course_title || null,
  programId: r.program_id || null,
  programCode: r.program_code || null,
  academicTermId: r.academic_term_id || null,
  termCode: r.term_code || null,
  termName: r.term_name || null,
  sectionId: r.section_id || null,
  sectionCode: r.section_code || null,
  status: r.status,
  enrolledAt: r.enrolled_at,
  updatedAt: r.updated_at,
});

// ===========================================================================
// Departments
// ===========================================================================
const listDepartments = async ({ page, limit, search, status, sortOrder = 'asc' }, client = pool) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (search) {
    params.push(`%${search}%`);
    where.push(`(department_code ILIKE $${idx} OR name ILIKE $${idx})`);
    idx += 1;
  }
  if (status) {
    params.push(status);
    where.push(`status = $${idx}`);
    idx += 1;
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const dir = sortOrder === 'desc' ? 'DESC' : 'ASC';

  const count = await client.query(`SELECT COUNT(*)::int AS total FROM departments ${whereSql}`, params);
  const rows = await client.query(
    `SELECT * FROM departments ${whereSql} ORDER BY name ${dir}, id ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapDepartment), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findDepartmentById = async (id, client = pool) => {
  const res = await client.query(`SELECT * FROM departments WHERE id = $1`, [id]);
  return res.rows[0] ? mapDepartment(res.rows[0]) : null;
};

const createDepartment = async ({ departmentCode, name, status = 'active' }, client = pool) => {
  const res = await client.query(
    `INSERT INTO departments (department_code, name, status) VALUES ($1, $2, $3) RETURNING *`,
    [departmentCode, name, status]
  );
  return mapDepartment(res.rows[0]);
};

const updateDepartment = async (id, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, {
    departmentCode: 'department_code',
    name: 'name',
    status: 'status',
  });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE departments SET ${setClauses.join(', ')} WHERE id = $${nextIdx} RETURNING *`,
    [...params, id]
  );
  return res.rows[0] ? mapDepartment(res.rows[0]) : null;
};

// ===========================================================================
// Programs
// ===========================================================================
const PROGRAM_SELECT = `
  SELECT p.*, d.department_code, d.name AS department_name
    FROM programs p
    JOIN departments d ON d.id = p.department_id
`;

const listPrograms = async ({ page, limit, search, status, departmentId, sortOrder = 'asc' }, client = pool) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (search) {
    params.push(`%${search}%`);
    where.push(`(p.program_code ILIKE $${idx} OR p.name ILIKE $${idx})`);
    idx += 1;
  }
  if (status) {
    params.push(status);
    where.push(`p.status = $${idx}`);
    idx += 1;
  }
  if (departmentId) {
    params.push(departmentId);
    where.push(`p.department_id = $${idx}`);
    idx += 1;
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const dir = sortOrder === 'desc' ? 'DESC' : 'ASC';

  const count = await client.query(`SELECT COUNT(*)::int AS total FROM programs p ${whereSql}`, params);
  const rows = await client.query(
    `${PROGRAM_SELECT} ${whereSql} ORDER BY p.name ${dir}, p.id ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapProgram), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findProgramById = async (id, client = pool) => {
  const res = await client.query(`${PROGRAM_SELECT} WHERE p.id = $1`, [id]);
  return res.rows[0] ? mapProgram(res.rows[0]) : null;
};

const createProgram = async ({ departmentId, programCode, name, status = 'active' }, client = pool) => {
  const res = await client.query(
    `INSERT INTO programs (department_id, program_code, name, status) VALUES ($1, $2, $3, $4) RETURNING id`,
    [departmentId, programCode, name, status]
  );
  return findProgramById(res.rows[0].id, client);
};

const updateProgram = async (id, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, {
    departmentId: 'department_id',
    programCode: 'program_code',
    name: 'name',
    status: 'status',
  });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE programs SET ${setClauses.join(', ')} WHERE id = $${nextIdx} RETURNING id`,
    [...params, id]
  );
  return res.rows[0] ? findProgramById(res.rows[0].id, client) : null;
};

// ===========================================================================
// Academic Terms
// ===========================================================================
const listTerms = async ({ page, limit, search, status, sortOrder = 'desc' }, client = pool) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (search) {
    params.push(`%${search}%`);
    where.push(`(term_code ILIKE $${idx} OR name ILIKE $${idx})`);
    idx += 1;
  }
  if (status) {
    params.push(status);
    where.push(`status = $${idx}`);
    idx += 1;
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const dir = sortOrder === 'asc' ? 'ASC' : 'DESC';

  const count = await client.query(`SELECT COUNT(*)::int AS total FROM academic_terms ${whereSql}`, params);
  const rows = await client.query(
    `SELECT * FROM academic_terms ${whereSql} ORDER BY starts_on ${dir}, id ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapTerm), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findTermById = async (id, client = pool) => {
  const res = await client.query(`SELECT * FROM academic_terms WHERE id = $1`, [id]);
  return res.rows[0] ? mapTerm(res.rows[0]) : null;
};

const createTerm = async ({ termCode, name, startsOn, endsOn, status = 'planned' }, client = pool) => {
  const res = await client.query(
    `INSERT INTO academic_terms (term_code, name, starts_on, ends_on, status)
     VALUES ($1, $2, $3::date, $4::date, $5)
     RETURNING *`,
    [termCode, name, startsOn, endsOn, status]
  );
  return mapTerm(res.rows[0]);
};

const updateTerm = async (id, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, {
    termCode: 'term_code',
    name: 'name',
    startsOn: 'starts_on',
    endsOn: 'ends_on',
    status: 'status',
  });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE academic_terms SET ${setClauses.join(', ')} WHERE id = $${nextIdx} RETURNING *`,
    [...params, id]
  );
  return res.rows[0] ? mapTerm(res.rows[0]) : null;
};

// ===========================================================================
// Courses & Program-Courses
// ===========================================================================
const COURSE_SELECT = `
  SELECT c.*, d.department_code, d.name AS department_name
    FROM courses c
    JOIN departments d ON d.id = c.department_id
`;

const listCourses = async (
  { page, limit, search, status, departmentId, programId, sortOrder = 'asc' },
  client = pool
) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (search) {
    params.push(`%${search}%`);
    where.push(`(c.course_code ILIKE $${idx} OR c.title ILIKE $${idx})`);
    idx += 1;
  }
  if (status) {
    params.push(status);
    where.push(`c.status = $${idx}`);
    idx += 1;
  }
  if (departmentId) {
    params.push(departmentId);
    where.push(`c.department_id = $${idx}`);
    idx += 1;
  }
  if (programId) {
    params.push(programId);
    where.push(
      `EXISTS (SELECT 1 FROM program_courses pc WHERE pc.program_id = $${idx} AND pc.course_id = c.id)`
    );
    idx += 1;
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const dir = sortOrder === 'desc' ? 'DESC' : 'ASC';

  const count = await client.query(`SELECT COUNT(*)::int AS total FROM courses c ${whereSql}`, params);
  const rows = await client.query(
    `${COURSE_SELECT} ${whereSql} ORDER BY c.course_code ${dir}, c.id ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapCourse), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findCourseById = async (id, client = pool) => {
  const res = await client.query(`${COURSE_SELECT} WHERE c.id = $1`, [id]);
  return res.rows[0] ? mapCourse(res.rows[0]) : null;
};

const createCourse = async (
  { departmentId, courseCode, title, credits, description = null, status = 'active' },
  client = pool
) => {
  const res = await client.query(
    `INSERT INTO courses (department_id, course_code, title, credits, description, status)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [departmentId, courseCode, title, credits, description, status]
  );
  return findCourseById(res.rows[0].id, client);
};

const updateCourse = async (id, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, {
    departmentId: 'department_id',
    courseCode: 'course_code',
    title: 'title',
    credits: 'credits',
    description: 'description',
    status: 'status',
  });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE courses SET ${setClauses.join(', ')} WHERE id = $${nextIdx} RETURNING id`,
    [...params, id]
  );
  return res.rows[0] ? findCourseById(res.rows[0].id, client) : null;
};

const listProgramCourses = async (programId, client = pool) => {
  const res = await client.query(
    `SELECT c.*, d.department_code, d.name AS department_name, pc.created_at AS linked_at
       FROM program_courses pc
       JOIN courses c ON c.id = pc.course_id
       JOIN departments d ON d.id = c.department_id
      WHERE pc.program_id = $1
      ORDER BY c.course_code ASC`,
    [programId]
  );
  return res.rows.map((r) => ({ ...mapCourse(r), linkedAt: r.linked_at }));
};

const listCoursePrograms = async (courseId, client = pool) => {
  const res = await client.query(
    `SELECT p.*, d.department_code, d.name AS department_name, pc.created_at AS linked_at
       FROM program_courses pc
       JOIN programs p ON p.id = pc.program_id
       JOIN departments d ON d.id = p.department_id
      WHERE pc.course_id = $1
      ORDER BY p.program_code ASC`,
    [courseId]
  );
  return res.rows.map((r) => ({ ...mapProgram(r), linkedAt: r.linked_at }));
};

const findProgramCourseLink = async (programId, courseId, client = pool) => {
  const res = await client.query(
    `SELECT program_id, course_id, created_at FROM program_courses WHERE program_id = $1 AND course_id = $2`,
    [programId, courseId]
  );
  return res.rows[0] || null;
};

const linkProgramCourse = async (programId, courseId, client = pool) => {
  const res = await client.query(
    `INSERT INTO program_courses (program_id, course_id)
     VALUES ($1, $2)
     RETURNING program_id, course_id, created_at`,
    [programId, courseId]
  );
  return {
    programId: res.rows[0].program_id,
    courseId: res.rows[0].course_id,
    createdAt: res.rows[0].created_at,
  };
};

const unlinkProgramCourse = async (programId, courseId, client = pool) => {
  const res = await client.query(
    `DELETE FROM program_courses WHERE program_id = $1 AND course_id = $2 RETURNING program_id`,
    [programId, courseId]
  );
  return res.rowCount > 0;
};

// ===========================================================================
// Sections
// ===========================================================================
const SECTION_SELECT = `
  SELECT s.*, p.program_code, p.name AS program_name, t.term_code, t.name AS term_name
    FROM sections s
    JOIN programs p ON p.id = s.program_id
    JOIN academic_terms t ON t.id = s.academic_term_id
`;

const listSections = async (
  { page, limit, search, programId, academicTermId, sortOrder = 'asc' },
  client = pool
) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (search) {
    params.push(`%${search}%`);
    where.push(`(s.section_code ILIKE $${idx} OR s.name ILIKE $${idx})`);
    idx += 1;
  }
  if (programId) {
    params.push(programId);
    where.push(`s.program_id = $${idx}`);
    idx += 1;
  }
  if (academicTermId) {
    params.push(academicTermId);
    where.push(`s.academic_term_id = $${idx}`);
    idx += 1;
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const dir = sortOrder === 'desc' ? 'DESC' : 'ASC';

  const count = await client.query(`SELECT COUNT(*)::int AS total FROM sections s ${whereSql}`, params);
  const rows = await client.query(
    `${SECTION_SELECT} ${whereSql} ORDER BY s.section_code ${dir}, s.id ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapSection), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findSectionById = async (id, client = pool) => {
  const res = await client.query(`${SECTION_SELECT} WHERE s.id = $1`, [id]);
  return res.rows[0] ? mapSection(res.rows[0]) : null;
};

const createSection = async ({ programId, academicTermId, sectionCode, name }, client = pool) => {
  const res = await client.query(
    `INSERT INTO sections (program_id, academic_term_id, section_code, name)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [programId, academicTermId, sectionCode, name]
  );
  return findSectionById(res.rows[0].id, client);
};

const updateSection = async (id, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, {
    programId: 'program_id',
    academicTermId: 'academic_term_id',
    sectionCode: 'section_code',
    name: 'name',
  });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE sections SET ${setClauses.join(', ')} WHERE id = $${nextIdx} RETURNING id`,
    [...params, id]
  );
  return res.rows[0] ? findSectionById(res.rows[0].id, client) : null;
};

const deleteSection = async (id, client = pool) => {
  const res = await client.query(`DELETE FROM sections WHERE id = $1 RETURNING id`, [id]);
  return res.rowCount > 0;
};

// ===========================================================================
// Student Profiles
// ===========================================================================
const STUDENT_PROFILE_SELECT = `
  SELECT sp.*, u.email, u.given_name, u.family_name, u.account_status,
         p.program_code, p.name AS program_name, p.department_id,
         d.department_code
    FROM student_profiles sp
    JOIN users u ON u.id = sp.user_id
    JOIN programs p ON p.id = sp.program_id
    JOIN departments d ON d.id = p.department_id
`;

const listStudentProfiles = async ({ page, limit, search, programId, sortOrder = 'asc' }, client = pool) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (search) {
    params.push(`%${search}%`);
    where.push(
      `(sp.student_number ILIKE $${idx} OR u.email ILIKE $${idx} OR u.given_name ILIKE $${idx} OR u.family_name ILIKE $${idx})`
    );
    idx += 1;
  }
  if (programId) {
    params.push(programId);
    where.push(`sp.program_id = $${idx}`);
    idx += 1;
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const dir = sortOrder === 'desc' ? 'DESC' : 'ASC';

  const count = await client.query(
    `SELECT COUNT(*)::int AS total FROM student_profiles sp JOIN users u ON u.id = sp.user_id ${whereSql}`,
    params
  );
  const rows = await client.query(
    `${STUDENT_PROFILE_SELECT} ${whereSql} ORDER BY sp.student_number ${dir}, sp.user_id ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapStudentProfile), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findStudentProfileByUserId = async (userId, client = pool) => {
  const res = await client.query(`${STUDENT_PROFILE_SELECT} WHERE sp.user_id = $1`, [userId]);
  return res.rows[0] ? mapStudentProfile(res.rows[0]) : null;
};

const createStudentProfile = async ({ userId, studentNumber, programId, admittedOn = null }, client = pool) => {
  await client.query(
    `INSERT INTO student_profiles (user_id, student_number, program_id, admitted_on)
     VALUES ($1, $2, $3, $4::date)`,
    [userId, studentNumber, programId, admittedOn]
  );
  return findStudentProfileByUserId(userId, client);
};

const updateStudentProfile = async (userId, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, {
    studentNumber: 'student_number',
    programId: 'program_id',
    admittedOn: 'admitted_on',
  });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE student_profiles SET ${setClauses.join(', ')} WHERE user_id = $${nextIdx} RETURNING user_id`,
    [...params, userId]
  );
  return res.rows[0] ? findStudentProfileByUserId(userId, client) : null;
};

const deleteStudentProfile = async (userId, client = pool) => {
  const res = await client.query(`DELETE FROM student_profiles WHERE user_id = $1 RETURNING user_id`, [userId]);
  return res.rowCount > 0;
};

// ===========================================================================
// Instructor Profiles
// ===========================================================================
const INSTRUCTOR_PROFILE_SELECT = `
  SELECT ip.*, u.email, u.given_name, u.family_name, u.account_status,
         d.department_code, d.name AS department_name
    FROM instructor_profiles ip
    JOIN users u ON u.id = ip.user_id
    JOIN departments d ON d.id = ip.department_id
`;

const listInstructorProfiles = async (
  { page, limit, search, departmentId, sortOrder = 'asc' },
  client = pool
) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (search) {
    params.push(`%${search}%`);
    where.push(
      `(ip.employee_number ILIKE $${idx} OR u.email ILIKE $${idx} OR u.given_name ILIKE $${idx} OR u.family_name ILIKE $${idx})`
    );
    idx += 1;
  }
  if (departmentId) {
    params.push(departmentId);
    where.push(`ip.department_id = $${idx}`);
    idx += 1;
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const dir = sortOrder === 'desc' ? 'DESC' : 'ASC';

  const count = await client.query(
    `SELECT COUNT(*)::int AS total FROM instructor_profiles ip JOIN users u ON u.id = ip.user_id ${whereSql}`,
    params
  );
  const rows = await client.query(
    `${INSTRUCTOR_PROFILE_SELECT} ${whereSql} ORDER BY ip.employee_number ${dir}, ip.user_id ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapInstructorProfile), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findInstructorProfileByUserId = async (userId, client = pool) => {
  const res = await client.query(`${INSTRUCTOR_PROFILE_SELECT} WHERE ip.user_id = $1`, [userId]);
  return res.rows[0] ? mapInstructorProfile(res.rows[0]) : null;
};

const createInstructorProfile = async ({ userId, employeeNumber, departmentId }, client = pool) => {
  await client.query(
    `INSERT INTO instructor_profiles (user_id, employee_number, department_id)
     VALUES ($1, $2, $3)`,
    [userId, employeeNumber, departmentId]
  );
  return findInstructorProfileByUserId(userId, client);
};

const updateInstructorProfile = async (userId, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, {
    employeeNumber: 'employee_number',
    departmentId: 'department_id',
  });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE instructor_profiles SET ${setClauses.join(', ')} WHERE user_id = $${nextIdx} RETURNING user_id`,
    [...params, userId]
  );
  return res.rows[0] ? findInstructorProfileByUserId(userId, client) : null;
};

const deleteInstructorProfile = async (userId, client = pool) => {
  const res = await client.query(
    `DELETE FROM instructor_profiles WHERE user_id = $1 RETURNING user_id`,
    [userId]
  );
  return res.rowCount > 0;
};

// ===========================================================================
// Course Offerings & Instructors
// ===========================================================================
const OFFERING_SELECT = `
  SELECT co.*,
         c.course_code, c.title AS course_title, c.credits,
         p.program_code, p.name AS program_name,
         t.term_code, t.name AS term_name,
         s.section_code, s.name AS section_name
    FROM course_offerings co
    JOIN courses c ON c.id = co.course_id
    JOIN programs p ON p.id = co.program_id
    JOIN academic_terms t ON t.id = co.academic_term_id
    JOIN sections s ON s.id = co.section_id
`;

const listCourseOfferings = async (
  { page, limit, search, courseId, programId, academicTermId, sectionId, status, sortOrder = 'desc' },
  instructorScopeUserId = null,
  client = pool
) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (search) {
    params.push(`%${search}%`);
    where.push(`(c.course_code ILIKE $${idx} OR c.title ILIKE $${idx} OR s.section_code ILIKE $${idx})`);
    idx += 1;
  }
  if (courseId) {
    params.push(courseId);
    where.push(`co.course_id = $${idx}`);
    idx += 1;
  }
  if (programId) {
    params.push(programId);
    where.push(`co.program_id = $${idx}`);
    idx += 1;
  }
  if (academicTermId) {
    params.push(academicTermId);
    where.push(`co.academic_term_id = $${idx}`);
    idx += 1;
  }
  if (sectionId) {
    params.push(sectionId);
    where.push(`co.section_id = $${idx}`);
    idx += 1;
  }
  if (status) {
    params.push(status);
    where.push(`co.status = $${idx}`);
    idx += 1;
  }
  if (instructorScopeUserId) {
    params.push(instructorScopeUserId);
    where.push(
      `EXISTS (
         SELECT 1 FROM course_offering_instructors coi
          WHERE coi.course_offering_id = co.id
            AND coi.instructor_user_id = $${idx}
       )`
    );
    idx += 1;
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const dir = sortOrder === 'asc' ? 'ASC' : 'DESC';

  const count = await client.query(
    `SELECT COUNT(*)::int AS total
       FROM course_offerings co
       JOIN courses c ON c.id = co.course_id
       JOIN sections s ON s.id = co.section_id
     ${whereSql}`,
    params
  );
  const rows = await client.query(
    `${OFFERING_SELECT} ${whereSql} ORDER BY co.created_at ${dir}, co.id ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapCourseOffering), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findCourseOfferingById = async (id, client = pool) => {
  const res = await client.query(`${OFFERING_SELECT} WHERE co.id = $1`, [id]);
  return res.rows[0] ? mapCourseOffering(res.rows[0]) : null;
};

const createCourseOffering = async (
  { courseId, programId, academicTermId, sectionId, status = 'planned' },
  client = pool
) => {
  const res = await client.query(
    `INSERT INTO course_offerings (course_id, program_id, academic_term_id, section_id, status)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [courseId, programId, academicTermId, sectionId, status]
  );
  return findCourseOfferingById(res.rows[0].id, client);
};

const updateCourseOffering = async (id, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, { status: 'status' });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE course_offerings SET ${setClauses.join(', ')} WHERE id = $${nextIdx} RETURNING id`,
    [...params, id]
  );
  return res.rows[0] ? findCourseOfferingById(res.rows[0].id, client) : null;
};

const isInstructorAssignedToOffering = async (courseOfferingId, instructorUserId, client = pool) => {
  const res = await client.query(
    `SELECT 1 FROM course_offering_instructors WHERE course_offering_id = $1 AND instructor_user_id = $2`,
    [courseOfferingId, instructorUserId]
  );
  return res.rowCount > 0;
};

const listOfferingInstructors = async (courseOfferingId, client = pool) => {
  const res = await client.query(
    `SELECT coi.*,
            ip.employee_number, ip.department_id,
            u.email, u.given_name, u.family_name,
            d.department_code
       FROM course_offering_instructors coi
       JOIN instructor_profiles ip ON ip.user_id = coi.instructor_user_id
       JOIN users u ON u.id = ip.user_id
       JOIN departments d ON d.id = ip.department_id
      WHERE coi.course_offering_id = $1
      ORDER BY u.family_name ASC, u.given_name ASC`,
    [courseOfferingId]
  );
  return res.rows.map(mapOfferingInstructor);
};

const assignOfferingInstructor = async (
  courseOfferingId,
  instructorUserId,
  assignedBy = null,
  client = pool
) => {
  const res = await client.query(
    `INSERT INTO course_offering_instructors (course_offering_id, instructor_user_id, assigned_by)
     VALUES ($1, $2, $3)
     RETURNING course_offering_id, instructor_user_id, assigned_by, assigned_at`,
    [courseOfferingId, instructorUserId, assignedBy]
  );
  return {
    courseOfferingId: res.rows[0].course_offering_id,
    instructorUserId: res.rows[0].instructor_user_id,
    assignedBy: res.rows[0].assigned_by,
    assignedAt: res.rows[0].assigned_at,
  };
};

const removeOfferingInstructor = async (courseOfferingId, instructorUserId, client = pool) => {
  const res = await client.query(
    `DELETE FROM course_offering_instructors
      WHERE course_offering_id = $1 AND instructor_user_id = $2
      RETURNING course_offering_id`,
    [courseOfferingId, instructorUserId]
  );
  return res.rowCount > 0;
};

// ===========================================================================
// Enrollments
// ===========================================================================
const ENROLLMENT_SELECT = `
  SELECT e.*,
         sp.student_number,
         u.email, u.given_name, u.family_name,
         co.course_id, co.program_id, co.academic_term_id, co.section_id,
         c.course_code, c.title AS course_title,
         p.program_code,
         t.term_code, t.name AS term_name,
         s.section_code
    FROM enrollments e
    JOIN student_profiles sp ON sp.user_id = e.student_user_id
    JOIN users u ON u.id = sp.user_id
    JOIN course_offerings co ON co.id = e.course_offering_id
    JOIN courses c ON c.id = co.course_id
    JOIN programs p ON p.id = co.program_id
    JOIN academic_terms t ON t.id = co.academic_term_id
    JOIN sections s ON s.id = co.section_id
`;

const listEnrollments = async (
  { page, limit, search, courseOfferingId, studentUserId, academicTermId, status, sortOrder = 'desc' },
  { scopeStudentUserId = null, scopeInstructorUserId = null } = {},
  client = pool
) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (search) {
    params.push(`%${search}%`);
    where.push(
      `(sp.student_number ILIKE $${idx} OR u.email ILIKE $${idx} OR c.course_code ILIKE $${idx} OR c.title ILIKE $${idx})`
    );
    idx += 1;
  }
  if (courseOfferingId) {
    params.push(courseOfferingId);
    where.push(`e.course_offering_id = $${idx}`);
    idx += 1;
  }
  if (studentUserId) {
    params.push(studentUserId);
    where.push(`e.student_user_id = $${idx}`);
    idx += 1;
  }
  if (academicTermId) {
    params.push(academicTermId);
    where.push(`co.academic_term_id = $${idx}`);
    idx += 1;
  }
  if (status) {
    params.push(status);
    where.push(`e.status = $${idx}`);
    idx += 1;
  }
  if (scopeStudentUserId) {
    params.push(scopeStudentUserId);
    where.push(`e.student_user_id = $${idx}`);
    idx += 1;
  }
  if (scopeInstructorUserId) {
    params.push(scopeInstructorUserId);
    where.push(
      `EXISTS (
         SELECT 1 FROM course_offering_instructors coi
          WHERE coi.course_offering_id = e.course_offering_id
            AND coi.instructor_user_id = $${idx}
       )`
    );
    idx += 1;
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const dir = sortOrder === 'asc' ? 'ASC' : 'DESC';

  const count = await client.query(
    `SELECT COUNT(*)::int AS total
       FROM enrollments e
       JOIN student_profiles sp ON sp.user_id = e.student_user_id
       JOIN users u ON u.id = sp.user_id
       JOIN course_offerings co ON co.id = e.course_offering_id
       JOIN courses c ON c.id = co.course_id
     ${whereSql}`,
    params
  );
  const rows = await client.query(
    `${ENROLLMENT_SELECT} ${whereSql} ORDER BY e.enrolled_at ${dir}, e.id ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapEnrollment), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findEnrollmentById = async (id, client = pool) => {
  const res = await client.query(`${ENROLLMENT_SELECT} WHERE e.id = $1`, [id]);
  return res.rows[0] ? mapEnrollment(res.rows[0]) : null;
};

const createEnrollment = async ({ courseOfferingId, studentUserId, status = 'enrolled' }, client = pool) => {
  const res = await client.query(
    `INSERT INTO enrollments (course_offering_id, student_user_id, status)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [courseOfferingId, studentUserId, status]
  );
  return findEnrollmentById(res.rows[0].id, client);
};

const updateEnrollment = async (id, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, { status: 'status' });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE enrollments SET ${setClauses.join(', ')} WHERE id = $${nextIdx} RETURNING id`,
    [...params, id]
  );
  return res.rows[0] ? findEnrollmentById(res.rows[0].id, client) : null;
};

module.exports = {
  // Departments
  listDepartments,
  findDepartmentById,
  createDepartment,
  updateDepartment,
  // Programs
  listPrograms,
  findProgramById,
  createProgram,
  updateProgram,
  // Academic Terms
  listTerms,
  findTermById,
  createTerm,
  updateTerm,
  // Courses & Program-Courses
  listCourses,
  findCourseById,
  createCourse,
  updateCourse,
  listProgramCourses,
  listCoursePrograms,
  findProgramCourseLink,
  linkProgramCourse,
  unlinkProgramCourse,
  // Sections
  listSections,
  findSectionById,
  createSection,
  updateSection,
  deleteSection,
  // Student Profiles
  listStudentProfiles,
  findStudentProfileByUserId,
  createStudentProfile,
  updateStudentProfile,
  deleteStudentProfile,
  // Instructor Profiles
  listInstructorProfiles,
  findInstructorProfileByUserId,
  createInstructorProfile,
  updateInstructorProfile,
  deleteInstructorProfile,
  // Course Offerings & Instructors
  listCourseOfferings,
  findCourseOfferingById,
  createCourseOffering,
  updateCourseOffering,
  isInstructorAssignedToOffering,
  listOfferingInstructors,
  assignOfferingInstructor,
  removeOfferingInstructor,
  // Enrollments
  listEnrollments,
  findEnrollmentById,
  createEnrollment,
  updateEnrollment,
};
