const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { ROLES } = require('../config/constants');
const academicModel = require('../models/academicModel');
const userModel = require('../models/userModel');
const auditLogModel = require('../models/auditLogModel');

const hasAnyRole = (user, roles) =>
  Boolean(user && Array.isArray(user.roles) && user.roles.some((r) => roles.includes(r)));

const withTransaction = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const handleRestrictDeleteError = (err, message) => {
  // PostgreSQL raises 23001 for ON DELETE RESTRICT and 23503 for NO ACTION FK violations.
  if (err && (err.code === '23503' || err.code === '23001')) {
    throw new AppError(409, message, { code: 'RESOURCE_IN_USE' });
  }
  throw err;
};

// ===========================================================================
// Departments
// ===========================================================================
const listDepartments = (query) => academicModel.listDepartments(query);

const getDepartmentById = async (id) => {
  const dept = await academicModel.findDepartmentById(id);
  if (!dept) {
    throw new AppError(404, 'Department not found', { code: 'DEPARTMENT_NOT_FOUND' });
  }
  return dept;
};

const createDepartment = async (actorUserId, payload, context = {}) =>
  withTransaction(async (client) => {
    const dept = await academicModel.createDepartment(payload, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.department_created',
        entityType: 'department',
        entityId: dept.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { departmentCode: dept.departmentCode, status: dept.status },
      },
      client
    );
    return dept;
  });

const updateDepartment = async (actorUserId, id, updates, context = {}) =>
  withTransaction(async (client) => {
    const existing = await academicModel.findDepartmentById(id, client);
    if (!existing) {
      throw new AppError(404, 'Department not found', { code: 'DEPARTMENT_NOT_FOUND' });
    }
    const dept = await academicModel.updateDepartment(id, updates, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.department_updated',
        entityType: 'department',
        entityId: dept.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { updatedFields: Object.keys(updates) },
      },
      client
    );
    return dept;
  });

const deactivateDepartment = (actorUserId, id, context = {}) =>
  updateDepartment(actorUserId, id, { status: 'inactive' }, context);

// ===========================================================================
// Programs
// ===========================================================================
const listPrograms = (query) => academicModel.listPrograms(query);

const getProgramById = async (id) => {
  const program = await academicModel.findProgramById(id);
  if (!program) {
    throw new AppError(404, 'Program not found', { code: 'PROGRAM_NOT_FOUND' });
  }
  return program;
};

const createProgram = async (actorUserId, payload, context = {}) =>
  withTransaction(async (client) => {
    const dept = await academicModel.findDepartmentById(payload.departmentId, client);
    if (!dept) {
      throw new AppError(404, 'Referenced department not found', { code: 'DEPARTMENT_NOT_FOUND' });
    }
    const program = await academicModel.createProgram(payload, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.program_created',
        entityType: 'program',
        entityId: program.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { programCode: program.programCode, departmentId: program.departmentId },
      },
      client
    );
    return program;
  });

const updateProgram = async (actorUserId, id, updates, context = {}) =>
  withTransaction(async (client) => {
    const existing = await academicModel.findProgramById(id, client);
    if (!existing) {
      throw new AppError(404, 'Program not found', { code: 'PROGRAM_NOT_FOUND' });
    }
    if (updates.departmentId) {
      const dept = await academicModel.findDepartmentById(updates.departmentId, client);
      if (!dept) {
        throw new AppError(404, 'Referenced department not found', { code: 'DEPARTMENT_NOT_FOUND' });
      }
    }
    const program = await academicModel.updateProgram(id, updates, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.program_updated',
        entityType: 'program',
        entityId: program.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { updatedFields: Object.keys(updates) },
      },
      client
    );
    return program;
  });

const deactivateProgram = (actorUserId, id, context = {}) =>
  updateProgram(actorUserId, id, { status: 'inactive' }, context);

// ===========================================================================
// Academic Terms
// ===========================================================================
const listTerms = (query) => academicModel.listTerms(query);

const getTermById = async (id) => {
  const term = await academicModel.findTermById(id);
  if (!term) {
    throw new AppError(404, 'Academic term not found', { code: 'TERM_NOT_FOUND' });
  }
  return term;
};

const createTerm = async (actorUserId, payload, context = {}) =>
  withTransaction(async (client) => {
    const term = await academicModel.createTerm(payload, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.term_created',
        entityType: 'academic_term',
        entityId: term.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { termCode: term.termCode, status: term.status },
      },
      client
    );
    return term;
  });

const updateTerm = async (actorUserId, id, updates, context = {}) =>
  withTransaction(async (client) => {
    const existing = await academicModel.findTermById(id, client);
    if (!existing) {
      throw new AppError(404, 'Academic term not found', { code: 'TERM_NOT_FOUND' });
    }

    const effectiveStart =
      updates.startsOn ||
      (existing.startsOn instanceof Date
        ? existing.startsOn.toISOString().slice(0, 10)
        : String(existing.startsOn).slice(0, 10));
    const effectiveEnd =
      updates.endsOn ||
      (existing.endsOn instanceof Date
        ? existing.endsOn.toISOString().slice(0, 10)
        : String(existing.endsOn).slice(0, 10));

    if (effectiveEnd < effectiveStart) {
      throw new AppError(400, 'endsOn must be on or after startsOn', {
        code: 'INVALID_DATE_RANGE',
      });
    }

    const term = await academicModel.updateTerm(id, updates, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.term_updated',
        entityType: 'academic_term',
        entityId: term.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { updatedFields: Object.keys(updates) },
      },
      client
    );
    return term;
  });

const cancelTerm = (actorUserId, id, context = {}) =>
  updateTerm(actorUserId, id, { status: 'cancelled' }, context);

// ===========================================================================
// Courses & Program-Courses
// ===========================================================================
const listCourses = (query) => academicModel.listCourses(query);

const getCourseById = async (id) => {
  const course = await academicModel.findCourseById(id);
  if (!course) {
    throw new AppError(404, 'Course not found', { code: 'COURSE_NOT_FOUND' });
  }
  return course;
};

const createCourse = async (actorUserId, payload, context = {}) =>
  withTransaction(async (client) => {
    const dept = await academicModel.findDepartmentById(payload.departmentId, client);
    if (!dept) {
      throw new AppError(404, 'Referenced department not found', { code: 'DEPARTMENT_NOT_FOUND' });
    }
    const course = await academicModel.createCourse(payload, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.course_created',
        entityType: 'course',
        entityId: course.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { courseCode: course.courseCode, departmentId: course.departmentId },
      },
      client
    );
    return course;
  });

const updateCourse = async (actorUserId, id, updates, context = {}) =>
  withTransaction(async (client) => {
    const existing = await academicModel.findCourseById(id, client);
    if (!existing) {
      throw new AppError(404, 'Course not found', { code: 'COURSE_NOT_FOUND' });
    }
    if (updates.departmentId) {
      const dept = await academicModel.findDepartmentById(updates.departmentId, client);
      if (!dept) {
        throw new AppError(404, 'Referenced department not found', { code: 'DEPARTMENT_NOT_FOUND' });
      }
    }
    const course = await academicModel.updateCourse(id, updates, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.course_updated',
        entityType: 'course',
        entityId: course.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { updatedFields: Object.keys(updates) },
      },
      client
    );
    return course;
  });

const deactivateCourse = (actorUserId, id, context = {}) =>
  updateCourse(actorUserId, id, { status: 'inactive' }, context);

const listProgramCourses = async (programId) => {
  await getProgramById(programId);
  return academicModel.listProgramCourses(programId);
};

const listCoursePrograms = async (courseId) => {
  await getCourseById(courseId);
  return academicModel.listCoursePrograms(courseId);
};

const linkProgramCourse = async (actorUserId, programId, courseId, context = {}) =>
  withTransaction(async (client) => {
    const program = await academicModel.findProgramById(programId, client);
    if (!program) {
      throw new AppError(404, 'Program not found', { code: 'PROGRAM_NOT_FOUND' });
    }
    const course = await academicModel.findCourseById(courseId, client);
    if (!course) {
      throw new AppError(404, 'Course not found', { code: 'COURSE_NOT_FOUND' });
    }
    const existing = await academicModel.findProgramCourseLink(programId, courseId, client);
    if (existing) {
      throw new AppError(409, 'Course is already linked to this program', {
        code: 'PROGRAM_COURSE_EXISTS',
      });
    }
    const link = await academicModel.linkProgramCourse(programId, courseId, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.program_course_linked',
        entityType: 'program_course',
        entityId: programId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { programId, courseId },
      },
      client
    );
    return link;
  });

const unlinkProgramCourse = async (actorUserId, programId, courseId, context = {}) =>
  withTransaction(async (client) => {
    try {
      const removed = await academicModel.unlinkProgramCourse(programId, courseId, client);
      if (!removed) {
        throw new AppError(404, 'Program-course relationship not found', {
          code: 'PROGRAM_COURSE_NOT_FOUND',
        });
      }
      await auditLogModel.createAuditLog(
        {
          actorUserId,
          action: 'academic.program_course_unlinked',
          entityType: 'program_course',
          entityId: programId,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: { programId, courseId },
        },
        client
      );
      return { unlinked: true, programId, courseId };
    } catch (err) {
      handleRestrictDeleteError(
        err,
        'Cannot unlink course from program while course offerings reference it'
      );
    }
  });

// ===========================================================================
// Sections
// ===========================================================================
const listSections = (query) => academicModel.listSections(query);

const getSectionById = async (id) => {
  const section = await academicModel.findSectionById(id);
  if (!section) {
    throw new AppError(404, 'Section not found', { code: 'SECTION_NOT_FOUND' });
  }
  return section;
};

const createSection = async (actorUserId, payload, context = {}) =>
  withTransaction(async (client) => {
    const program = await academicModel.findProgramById(payload.programId, client);
    if (!program) {
      throw new AppError(404, 'Referenced program not found', { code: 'PROGRAM_NOT_FOUND' });
    }
    const term = await academicModel.findTermById(payload.academicTermId, client);
    if (!term) {
      throw new AppError(404, 'Referenced academic term not found', { code: 'TERM_NOT_FOUND' });
    }
    const section = await academicModel.createSection(payload, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.section_created',
        entityType: 'section',
        entityId: section.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          sectionCode: section.sectionCode,
          programId: section.programId,
          academicTermId: section.academicTermId,
        },
      },
      client
    );
    return section;
  });

const updateSection = async (actorUserId, id, updates, context = {}) =>
  withTransaction(async (client) => {
    const existing = await academicModel.findSectionById(id, client);
    if (!existing) {
      throw new AppError(404, 'Section not found', { code: 'SECTION_NOT_FOUND' });
    }
    if (updates.programId) {
      const program = await academicModel.findProgramById(updates.programId, client);
      if (!program) {
        throw new AppError(404, 'Referenced program not found', { code: 'PROGRAM_NOT_FOUND' });
      }
    }
    if (updates.academicTermId) {
      const term = await academicModel.findTermById(updates.academicTermId, client);
      if (!term) {
        throw new AppError(404, 'Referenced academic term not found', { code: 'TERM_NOT_FOUND' });
      }
    }
    try {
      const section = await academicModel.updateSection(id, updates, client);
      await auditLogModel.createAuditLog(
        {
          actorUserId,
          action: 'academic.section_updated',
          entityType: 'section',
          entityId: section.id,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: { updatedFields: Object.keys(updates) },
        },
        client
      );
      return section;
    } catch (err) {
      handleRestrictDeleteError(
        err,
        'Cannot change section program or term while course offerings reference it'
      );
    }
  });

const deleteSection = async (actorUserId, id, context = {}) =>
  withTransaction(async (client) => {
    try {
      const deleted = await academicModel.deleteSection(id, client);
      if (!deleted) {
        throw new AppError(404, 'Section not found', { code: 'SECTION_NOT_FOUND' });
      }
      await auditLogModel.createAuditLog(
        {
          actorUserId,
          action: 'academic.section_deleted',
          entityType: 'section',
          entityId: id,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: {},
        },
        client
      );
      return { deleted: true, id };
    } catch (err) {
      handleRestrictDeleteError(err, 'Cannot delete section while course offerings reference it');
    }
  });

// ===========================================================================
// Student Profiles
// ===========================================================================
const listStudentProfiles = (query) => academicModel.listStudentProfiles(query);

const getStudentProfile = async (userId) => {
  const profile = await academicModel.findStudentProfileByUserId(userId);
  if (!profile) {
    throw new AppError(404, 'Student profile not found', { code: 'STUDENT_PROFILE_NOT_FOUND' });
  }
  return profile;
};

const createStudentProfile = async (actorUserId, payload, context = {}) =>
  withTransaction(async (client) => {
    const user = await userModel.findUserAuthContextById(payload.userId, client);
    if (!user) {
      throw new AppError(404, 'Referenced user not found', { code: 'USER_NOT_FOUND' });
    }
    if (!user.roles.includes(ROLES.STUDENT)) {
      throw new AppError(400, 'User must hold the student role to have a student profile', {
        code: 'ROLE_REQUIRED',
      });
    }
    const program = await academicModel.findProgramById(payload.programId, client);
    if (!program) {
      throw new AppError(404, 'Referenced program not found', { code: 'PROGRAM_NOT_FOUND' });
    }
    const existing = await academicModel.findStudentProfileByUserId(payload.userId, client);
    if (existing) {
      throw new AppError(409, 'Student profile already exists for this user', {
        code: 'STUDENT_PROFILE_EXISTS',
      });
    }
    const profile = await academicModel.createStudentProfile(payload, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.student_profile_created',
        entityType: 'student_profile',
        entityId: profile.userId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { studentNumber: profile.studentNumber, programId: profile.programId },
      },
      client
    );
    return profile;
  });

const updateStudentProfile = async (actorUserId, userId, updates, context = {}) =>
  withTransaction(async (client) => {
    const existing = await academicModel.findStudentProfileByUserId(userId, client);
    if (!existing) {
      throw new AppError(404, 'Student profile not found', { code: 'STUDENT_PROFILE_NOT_FOUND' });
    }
    if (updates.programId) {
      const program = await academicModel.findProgramById(updates.programId, client);
      if (!program) {
        throw new AppError(404, 'Referenced program not found', { code: 'PROGRAM_NOT_FOUND' });
      }
    }
    const profile = await academicModel.updateStudentProfile(userId, updates, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.student_profile_updated',
        entityType: 'student_profile',
        entityId: profile.userId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { updatedFields: Object.keys(updates) },
      },
      client
    );
    return profile;
  });

const deleteStudentProfile = async (actorUserId, userId, context = {}) =>
  withTransaction(async (client) => {
    try {
      const deleted = await academicModel.deleteStudentProfile(userId, client);
      if (!deleted) {
        throw new AppError(404, 'Student profile not found', { code: 'STUDENT_PROFILE_NOT_FOUND' });
      }
      await auditLogModel.createAuditLog(
        {
          actorUserId,
          action: 'academic.student_profile_deleted',
          entityType: 'student_profile',
          entityId: userId,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: {},
        },
        client
      );
      return { deleted: true, userId };
    } catch (err) {
      handleRestrictDeleteError(
        err,
        'Cannot delete student profile while enrollments reference it'
      );
    }
  });

// ===========================================================================
// Instructor Profiles
// ===========================================================================
const listInstructorProfiles = (query) => academicModel.listInstructorProfiles(query);

const getInstructorProfile = async (userId) => {
  const profile = await academicModel.findInstructorProfileByUserId(userId);
  if (!profile) {
    throw new AppError(404, 'Instructor profile not found', {
      code: 'INSTRUCTOR_PROFILE_NOT_FOUND',
    });
  }
  return profile;
};

const createInstructorProfile = async (actorUserId, payload, context = {}) =>
  withTransaction(async (client) => {
    const user = await userModel.findUserAuthContextById(payload.userId, client);
    if (!user) {
      throw new AppError(404, 'Referenced user not found', { code: 'USER_NOT_FOUND' });
    }
    if (!user.roles.includes(ROLES.INSTRUCTOR)) {
      throw new AppError(400, 'User must hold the instructor role to have an instructor profile', {
        code: 'ROLE_REQUIRED',
      });
    }
    const dept = await academicModel.findDepartmentById(payload.departmentId, client);
    if (!dept) {
      throw new AppError(404, 'Referenced department not found', { code: 'DEPARTMENT_NOT_FOUND' });
    }
    const existing = await academicModel.findInstructorProfileByUserId(payload.userId, client);
    if (existing) {
      throw new AppError(409, 'Instructor profile already exists for this user', {
        code: 'INSTRUCTOR_PROFILE_EXISTS',
      });
    }
    const profile = await academicModel.createInstructorProfile(payload, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.instructor_profile_created',
        entityType: 'instructor_profile',
        entityId: profile.userId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { employeeNumber: profile.employeeNumber, departmentId: profile.departmentId },
      },
      client
    );
    return profile;
  });

const updateInstructorProfile = async (actorUserId, userId, updates, context = {}) =>
  withTransaction(async (client) => {
    const existing = await academicModel.findInstructorProfileByUserId(userId, client);
    if (!existing) {
      throw new AppError(404, 'Instructor profile not found', {
        code: 'INSTRUCTOR_PROFILE_NOT_FOUND',
      });
    }
    if (updates.departmentId) {
      const dept = await academicModel.findDepartmentById(updates.departmentId, client);
      if (!dept) {
        throw new AppError(404, 'Referenced department not found', { code: 'DEPARTMENT_NOT_FOUND' });
      }
    }
    const profile = await academicModel.updateInstructorProfile(userId, updates, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.instructor_profile_updated',
        entityType: 'instructor_profile',
        entityId: profile.userId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { updatedFields: Object.keys(updates) },
      },
      client
    );
    return profile;
  });

const deleteInstructorProfile = async (actorUserId, userId, context = {}) =>
  withTransaction(async (client) => {
    try {
      const deleted = await academicModel.deleteInstructorProfile(userId, client);
      if (!deleted) {
        throw new AppError(404, 'Instructor profile not found', {
          code: 'INSTRUCTOR_PROFILE_NOT_FOUND',
        });
      }
      await auditLogModel.createAuditLog(
        {
          actorUserId,
          action: 'academic.instructor_profile_deleted',
          entityType: 'instructor_profile',
          entityId: userId,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: {},
        },
        client
      );
      return { deleted: true, userId };
    } catch (err) {
      handleRestrictDeleteError(
        err,
        'Cannot delete instructor profile while course offering assignments reference it'
      );
    }
  });

// ===========================================================================
// Course Offerings & Instructors
// ===========================================================================
const isPrivilegedOfferingReader = (user) =>
  hasAnyRole(user, [ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR, ROLES.MODERATOR]);

const assertCanReadOffering = async (user, offeringId) => {
  if (isPrivilegedOfferingReader(user)) return;
  if (hasAnyRole(user, [ROLES.INSTRUCTOR])) {
    const assigned = await academicModel.isInstructorAssignedToOffering(offeringId, user.id);
    if (assigned) return;
  }
  throw new AppError(403, 'You do not have permission to access this course offering', {
    code: 'FORBIDDEN',
  });
};

const listCourseOfferings = async (user, query) => {
  const scopeInstructorId = isPrivilegedOfferingReader(user) ? null : user.id;
  return academicModel.listCourseOfferings(query, scopeInstructorId);
};

const getCourseOfferingById = async (user, id) => {
  const offering = await academicModel.findCourseOfferingById(id);
  if (!offering) {
    throw new AppError(404, 'Course offering not found', { code: 'COURSE_OFFERING_NOT_FOUND' });
  }
  await assertCanReadOffering(user, id);
  return offering;
};

const createCourseOffering = async (actorUserId, payload, context = {}) =>
  withTransaction(async (client) => {
    const link = await academicModel.findProgramCourseLink(
      payload.programId,
      payload.courseId,
      client
    );
    if (!link) {
      throw new AppError(
        400,
        'Course must be linked to the specified program in program_courses before creating an offering',
        { code: 'PROGRAM_COURSE_REQUIRED' }
      );
    }

    const section = await academicModel.findSectionById(payload.sectionId, client);
    if (!section) {
      throw new AppError(404, 'Referenced section not found', { code: 'SECTION_NOT_FOUND' });
    }
    if (
      section.programId !== payload.programId ||
      section.academicTermId !== payload.academicTermId
    ) {
      throw new AppError(
        400,
        'Section does not belong to the specified program and academic term',
        { code: 'SECTION_MISMATCH' }
      );
    }

    const offering = await academicModel.createCourseOffering(payload, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.course_offering_created',
        entityType: 'course_offering',
        entityId: offering.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          courseId: offering.courseId,
          programId: offering.programId,
          academicTermId: offering.academicTermId,
          sectionId: offering.sectionId,
          status: offering.status,
        },
      },
      client
    );
    return offering;
  });

const updateCourseOffering = async (actorUserId, id, updates, context = {}) =>
  withTransaction(async (client) => {
    const existing = await academicModel.findCourseOfferingById(id, client);
    if (!existing) {
      throw new AppError(404, 'Course offering not found', { code: 'COURSE_OFFERING_NOT_FOUND' });
    }
    const offering = await academicModel.updateCourseOffering(id, updates, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.course_offering_updated',
        entityType: 'course_offering',
        entityId: offering.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { previousStatus: existing.status, newStatus: offering.status },
      },
      client
    );
    return offering;
  });

const cancelCourseOffering = (actorUserId, id, context = {}) =>
  updateCourseOffering(actorUserId, id, { status: 'cancelled' }, context);

const listOfferingInstructors = async (user, offeringId) => {
  await getCourseOfferingById(user, offeringId);
  return academicModel.listOfferingInstructors(offeringId);
};

const assignOfferingInstructor = async (actorUserId, offeringId, instructorUserId, context = {}) =>
  withTransaction(async (client) => {
    const offering = await academicModel.findCourseOfferingById(offeringId, client);
    if (!offering) {
      throw new AppError(404, 'Course offering not found', { code: 'COURSE_OFFERING_NOT_FOUND' });
    }
    const instructor = await academicModel.findInstructorProfileByUserId(instructorUserId, client);
    if (!instructor) {
      throw new AppError(
        404,
        'Instructor profile not found. Create an instructor profile before assigning to a course offering',
        { code: 'INSTRUCTOR_PROFILE_NOT_FOUND' }
      );
    }
    const already = await academicModel.isInstructorAssignedToOffering(
      offeringId,
      instructorUserId,
      client
    );
    if (already) {
      throw new AppError(409, 'Instructor is already assigned to this course offering', {
        code: 'INSTRUCTOR_ALREADY_ASSIGNED',
      });
    }
    const assignment = await academicModel.assignOfferingInstructor(
      offeringId,
      instructorUserId,
      actorUserId,
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.offering_instructor_assigned',
        entityType: 'course_offering',
        entityId: offeringId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { instructorUserId },
      },
      client
    );
    return assignment;
  });

const removeOfferingInstructor = async (actorUserId, offeringId, instructorUserId, context = {}) =>
  withTransaction(async (client) => {
    const removed = await academicModel.removeOfferingInstructor(
      offeringId,
      instructorUserId,
      client
    );
    if (!removed) {
      throw new AppError(404, 'Instructor assignment not found for this course offering', {
        code: 'ASSIGNMENT_NOT_FOUND',
      });
    }
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.offering_instructor_removed',
        entityType: 'course_offering',
        entityId: offeringId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { instructorUserId },
      },
      client
    );
    return { removed: true, courseOfferingId: offeringId, instructorUserId };
  });

// ===========================================================================
// Enrollments
// ===========================================================================
const isPrivilegedEnrollmentReader = (user) =>
  hasAnyRole(user, [ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR]);

const listEnrollments = async (user, query) => {
  if (isPrivilegedEnrollmentReader(user)) {
    return academicModel.listEnrollments(query);
  }
  if (hasAnyRole(user, [ROLES.INSTRUCTOR])) {
    return academicModel.listEnrollments(query, { scopeInstructorUserId: user.id });
  }
  return academicModel.listEnrollments(query, { scopeStudentUserId: user.id });
};

const listMyEnrollments = (userId, query) =>
  academicModel.listEnrollments(query, { scopeStudentUserId: userId });

const getEnrollmentById = async (user, id) => {
  const enrollment = await academicModel.findEnrollmentById(id);
  if (!enrollment) {
    throw new AppError(404, 'Enrollment not found', { code: 'ENROLLMENT_NOT_FOUND' });
  }

  if (isPrivilegedEnrollmentReader(user)) return enrollment;
  if (enrollment.studentUserId === user.id) return enrollment;
  if (hasAnyRole(user, [ROLES.INSTRUCTOR])) {
    const assigned = await academicModel.isInstructorAssignedToOffering(
      enrollment.courseOfferingId,
      user.id
    );
    if (assigned) return enrollment;
  }

  throw new AppError(403, 'You do not have permission to access this enrollment', {
    code: 'FORBIDDEN',
  });
};

const createEnrollment = async (actorUserId, payload, context = {}) =>
  withTransaction(async (client) => {
    const offering = await academicModel.findCourseOfferingById(payload.courseOfferingId, client);
    if (!offering) {
      throw new AppError(404, 'Course offering not found', { code: 'COURSE_OFFERING_NOT_FOUND' });
    }
    if (offering.status === 'cancelled') {
      throw new AppError(409, 'Cannot enroll a student in a cancelled course offering', {
        code: 'OFFERING_CANCELLED',
      });
    }
    const student = await academicModel.findStudentProfileByUserId(payload.studentUserId, client);
    if (!student) {
      throw new AppError(
        404,
        'Student profile not found. Create a student profile before enrolling the student',
        { code: 'STUDENT_PROFILE_NOT_FOUND' }
      );
    }
    const enrollment = await academicModel.createEnrollment(payload, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'academic.enrollment_created',
        entityType: 'enrollment',
        entityId: enrollment.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          courseOfferingId: enrollment.courseOfferingId,
          studentUserId: enrollment.studentUserId,
          status: enrollment.status,
        },
      },
      client
    );
    return enrollment;
  });

const updateEnrollment = async (actorUserId, id, updates, context = {}) =>
  withTransaction(async (client) => {
    const existing = await academicModel.findEnrollmentById(id, client);
    if (!existing) {
      throw new AppError(404, 'Enrollment not found', { code: 'ENROLLMENT_NOT_FOUND' });
    }
    const enrollment = await academicModel.updateEnrollment(id, updates, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action:
          updates.status === 'withdrawn'
            ? 'academic.enrollment_withdrawn'
            : 'academic.enrollment_updated',
        entityType: 'enrollment',
        entityId: enrollment.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { previousStatus: existing.status, newStatus: enrollment.status },
      },
      client
    );
    return enrollment;
  });

const withdrawEnrollment = (actorUserId, id, context = {}) =>
  updateEnrollment(actorUserId, id, { status: 'withdrawn' }, context);

module.exports = {
  // Departments
  listDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  deactivateDepartment,
  // Programs
  listPrograms,
  getProgramById,
  createProgram,
  updateProgram,
  deactivateProgram,
  // Academic Terms
  listTerms,
  getTermById,
  createTerm,
  updateTerm,
  cancelTerm,
  // Courses & Program-Courses
  listCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deactivateCourse,
  listProgramCourses,
  listCoursePrograms,
  linkProgramCourse,
  unlinkProgramCourse,
  // Sections
  listSections,
  getSectionById,
  createSection,
  updateSection,
  deleteSection,
  // Student Profiles
  listStudentProfiles,
  getStudentProfile,
  createStudentProfile,
  updateStudentProfile,
  deleteStudentProfile,
  // Instructor Profiles
  listInstructorProfiles,
  getInstructorProfile,
  createInstructorProfile,
  updateInstructorProfile,
  deleteInstructorProfile,
  // Course Offerings & Instructors
  listCourseOfferings,
  getCourseOfferingById,
  createCourseOffering,
  updateCourseOffering,
  cancelCourseOffering,
  listOfferingInstructors,
  assignOfferingInstructor,
  removeOfferingInstructor,
  // Enrollments
  listEnrollments,
  listMyEnrollments,
  getEnrollmentById,
  createEnrollment,
  updateEnrollment,
  withdrawEnrollment,
};
