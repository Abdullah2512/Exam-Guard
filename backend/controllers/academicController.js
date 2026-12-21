const academicService = require('../services/academicService');
const { sendSuccess } = require('../utils/response');

const getRequestContext = (req) => ({
  ipAddress: req.ip || null,
  userAgent: req.get('user-agent') || null,
});

// Departments
const listDepartments = async (req, res, next) => {
  try {
    const { items, meta } = await academicService.listDepartments(req.validated.query);
    return sendSuccess(res, 200, 'Departments retrieved successfully', items, meta);
  } catch (error) {
    return next(error);
  }
};

const getDepartmentById = async (req, res, next) => {
  try {
    const dept = await academicService.getDepartmentById(req.validated.params.id);
    return sendSuccess(res, 200, 'Department retrieved successfully', dept);
  } catch (error) {
    return next(error);
  }
};

const createDepartment = async (req, res, next) => {
  try {
    const dept = await academicService.createDepartment(
      req.user.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 201, 'Department created successfully', dept);
  } catch (error) {
    return next(error);
  }
};

const updateDepartment = async (req, res, next) => {
  try {
    const dept = await academicService.updateDepartment(
      req.user.id,
      req.validated.params.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Department updated successfully', dept);
  } catch (error) {
    return next(error);
  }
};

const deactivateDepartment = async (req, res, next) => {
  try {
    const dept = await academicService.deactivateDepartment(
      req.user.id,
      req.validated.params.id,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Department deactivated successfully', dept);
  } catch (error) {
    return next(error);
  }
};

// Programs
const listPrograms = async (req, res, next) => {
  try {
    const { items, meta } = await academicService.listPrograms(req.validated.query);
    return sendSuccess(res, 200, 'Programs retrieved successfully', items, meta);
  } catch (error) {
    return next(error);
  }
};

const getProgramById = async (req, res, next) => {
  try {
    const program = await academicService.getProgramById(req.validated.params.id);
    return sendSuccess(res, 200, 'Program retrieved successfully', program);
  } catch (error) {
    return next(error);
  }
};

const createProgram = async (req, res, next) => {
  try {
    const program = await academicService.createProgram(
      req.user.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 201, 'Program created successfully', program);
  } catch (error) {
    return next(error);
  }
};

const updateProgram = async (req, res, next) => {
  try {
    const program = await academicService.updateProgram(
      req.user.id,
      req.validated.params.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Program updated successfully', program);
  } catch (error) {
    return next(error);
  }
};

const deactivateProgram = async (req, res, next) => {
  try {
    const program = await academicService.deactivateProgram(
      req.user.id,
      req.validated.params.id,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Program deactivated successfully', program);
  } catch (error) {
    return next(error);
  }
};

// Academic Terms
const listTerms = async (req, res, next) => {
  try {
    const { items, meta } = await academicService.listTerms(req.validated.query);
    return sendSuccess(res, 200, 'Academic terms retrieved successfully', items, meta);
  } catch (error) {
    return next(error);
  }
};

const getTermById = async (req, res, next) => {
  try {
    const term = await academicService.getTermById(req.validated.params.id);
    return sendSuccess(res, 200, 'Academic term retrieved successfully', term);
  } catch (error) {
    return next(error);
  }
};

const createTerm = async (req, res, next) => {
  try {
    const term = await academicService.createTerm(
      req.user.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 201, 'Academic term created successfully', term);
  } catch (error) {
    return next(error);
  }
};

const updateTerm = async (req, res, next) => {
  try {
    const term = await academicService.updateTerm(
      req.user.id,
      req.validated.params.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Academic term updated successfully', term);
  } catch (error) {
    return next(error);
  }
};

const cancelTerm = async (req, res, next) => {
  try {
    const term = await academicService.cancelTerm(
      req.user.id,
      req.validated.params.id,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Academic term cancelled successfully', term);
  } catch (error) {
    return next(error);
  }
};

// Courses & Program-Courses
const listCourses = async (req, res, next) => {
  try {
    const { items, meta } = await academicService.listCourses(req.validated.query);
    return sendSuccess(res, 200, 'Courses retrieved successfully', items, meta);
  } catch (error) {
    return next(error);
  }
};

const getCourseById = async (req, res, next) => {
  try {
    const course = await academicService.getCourseById(req.validated.params.id);
    return sendSuccess(res, 200, 'Course retrieved successfully', course);
  } catch (error) {
    return next(error);
  }
};

const createCourse = async (req, res, next) => {
  try {
    const course = await academicService.createCourse(
      req.user.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 201, 'Course created successfully', course);
  } catch (error) {
    return next(error);
  }
};

const updateCourse = async (req, res, next) => {
  try {
    const course = await academicService.updateCourse(
      req.user.id,
      req.validated.params.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Course updated successfully', course);
  } catch (error) {
    return next(error);
  }
};

const deactivateCourse = async (req, res, next) => {
  try {
    const course = await academicService.deactivateCourse(
      req.user.id,
      req.validated.params.id,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Course deactivated successfully', course);
  } catch (error) {
    return next(error);
  }
};

const listProgramCourses = async (req, res, next) => {
  try {
    const courses = await academicService.listProgramCourses(req.validated.params.programId);
    return sendSuccess(res, 200, 'Program courses retrieved successfully', courses);
  } catch (error) {
    return next(error);
  }
};

const listCoursePrograms = async (req, res, next) => {
  try {
    const programs = await academicService.listCoursePrograms(req.validated.params.courseId);
    return sendSuccess(res, 200, 'Course programs retrieved successfully', programs);
  } catch (error) {
    return next(error);
  }
};

const linkProgramCourse = async (req, res, next) => {
  try {
    const link = await academicService.linkProgramCourse(
      req.user.id,
      req.validated.params.programId,
      req.validated.body.courseId,
      getRequestContext(req)
    );
    return sendSuccess(res, 201, 'Course linked to program successfully', link);
  } catch (error) {
    return next(error);
  }
};

const unlinkProgramCourse = async (req, res, next) => {
  try {
    const result = await academicService.unlinkProgramCourse(
      req.user.id,
      req.validated.params.programId,
      req.validated.params.courseId,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Course unlinked from program successfully', result);
  } catch (error) {
    return next(error);
  }
};

// Sections
const listSections = async (req, res, next) => {
  try {
    const { items, meta } = await academicService.listSections(req.validated.query);
    return sendSuccess(res, 200, 'Sections retrieved successfully', items, meta);
  } catch (error) {
    return next(error);
  }
};

const getSectionById = async (req, res, next) => {
  try {
    const section = await academicService.getSectionById(req.validated.params.id);
    return sendSuccess(res, 200, 'Section retrieved successfully', section);
  } catch (error) {
    return next(error);
  }
};

const createSection = async (req, res, next) => {
  try {
    const section = await academicService.createSection(
      req.user.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 201, 'Section created successfully', section);
  } catch (error) {
    return next(error);
  }
};

const updateSection = async (req, res, next) => {
  try {
    const section = await academicService.updateSection(
      req.user.id,
      req.validated.params.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Section updated successfully', section);
  } catch (error) {
    return next(error);
  }
};

const deleteSection = async (req, res, next) => {
  try {
    const result = await academicService.deleteSection(
      req.user.id,
      req.validated.params.id,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Section deleted successfully', result);
  } catch (error) {
    return next(error);
  }
};

// Student Profiles
const getMyStudentProfile = async (req, res, next) => {
  try {
    const profile = await academicService.getStudentProfile(req.user.id);
    return sendSuccess(res, 200, 'Student profile retrieved successfully', profile);
  } catch (error) {
    return next(error);
  }
};

const listStudentProfiles = async (req, res, next) => {
  try {
    const { items, meta } = await academicService.listStudentProfiles(req.validated.query);
    return sendSuccess(res, 200, 'Student profiles retrieved successfully', items, meta);
  } catch (error) {
    return next(error);
  }
};

const getStudentProfile = async (req, res, next) => {
  try {
    const profile = await academicService.getStudentProfile(req.validated.params.userId);
    return sendSuccess(res, 200, 'Student profile retrieved successfully', profile);
  } catch (error) {
    return next(error);
  }
};

const createStudentProfile = async (req, res, next) => {
  try {
    const profile = await academicService.createStudentProfile(
      req.user.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 201, 'Student profile created successfully', profile);
  } catch (error) {
    return next(error);
  }
};

const updateStudentProfile = async (req, res, next) => {
  try {
    const profile = await academicService.updateStudentProfile(
      req.user.id,
      req.validated.params.userId,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Student profile updated successfully', profile);
  } catch (error) {
    return next(error);
  }
};

const deleteStudentProfile = async (req, res, next) => {
  try {
    const result = await academicService.deleteStudentProfile(
      req.user.id,
      req.validated.params.userId,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Student profile deleted successfully', result);
  } catch (error) {
    return next(error);
  }
};

// Instructor Profiles
const getMyInstructorProfile = async (req, res, next) => {
  try {
    const profile = await academicService.getInstructorProfile(req.user.id);
    return sendSuccess(res, 200, 'Instructor profile retrieved successfully', profile);
  } catch (error) {
    return next(error);
  }
};

const listInstructorProfiles = async (req, res, next) => {
  try {
    const { items, meta } = await academicService.listInstructorProfiles(req.validated.query);
    return sendSuccess(res, 200, 'Instructor profiles retrieved successfully', items, meta);
  } catch (error) {
    return next(error);
  }
};

const getInstructorProfile = async (req, res, next) => {
  try {
    const profile = await academicService.getInstructorProfile(req.validated.params.userId);
    return sendSuccess(res, 200, 'Instructor profile retrieved successfully', profile);
  } catch (error) {
    return next(error);
  }
};

const createInstructorProfile = async (req, res, next) => {
  try {
    const profile = await academicService.createInstructorProfile(
      req.user.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 201, 'Instructor profile created successfully', profile);
  } catch (error) {
    return next(error);
  }
};

const updateInstructorProfile = async (req, res, next) => {
  try {
    const profile = await academicService.updateInstructorProfile(
      req.user.id,
      req.validated.params.userId,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Instructor profile updated successfully', profile);
  } catch (error) {
    return next(error);
  }
};

const deleteInstructorProfile = async (req, res, next) => {
  try {
    const result = await academicService.deleteInstructorProfile(
      req.user.id,
      req.validated.params.userId,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Instructor profile deleted successfully', result);
  } catch (error) {
    return next(error);
  }
};

// Course Offerings & Instructors
const listCourseOfferings = async (req, res, next) => {
  try {
    const { items, meta } = await academicService.listCourseOfferings(req.user, req.validated.query);
    return sendSuccess(res, 200, 'Course offerings retrieved successfully', items, meta);
  } catch (error) {
    return next(error);
  }
};

const getCourseOfferingById = async (req, res, next) => {
  try {
    const offering = await academicService.getCourseOfferingById(req.user, req.validated.params.id);
    return sendSuccess(res, 200, 'Course offering retrieved successfully', offering);
  } catch (error) {
    return next(error);
  }
};

const createCourseOffering = async (req, res, next) => {
  try {
    const offering = await academicService.createCourseOffering(
      req.user.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 201, 'Course offering created successfully', offering);
  } catch (error) {
    return next(error);
  }
};

const updateCourseOffering = async (req, res, next) => {
  try {
    const offering = await academicService.updateCourseOffering(
      req.user.id,
      req.validated.params.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Course offering updated successfully', offering);
  } catch (error) {
    return next(error);
  }
};

const cancelCourseOffering = async (req, res, next) => {
  try {
    const offering = await academicService.cancelCourseOffering(
      req.user.id,
      req.validated.params.id,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Course offering cancelled successfully', offering);
  } catch (error) {
    return next(error);
  }
};

const listOfferingInstructors = async (req, res, next) => {
  try {
    const instructors = await academicService.listOfferingInstructors(
      req.user,
      req.validated.params.id
    );
    return sendSuccess(res, 200, 'Course offering instructors retrieved successfully', instructors);
  } catch (error) {
    return next(error);
  }
};

const assignOfferingInstructor = async (req, res, next) => {
  try {
    const assignment = await academicService.assignOfferingInstructor(
      req.user.id,
      req.validated.params.id,
      req.validated.body.instructorUserId,
      getRequestContext(req)
    );
    return sendSuccess(res, 201, 'Instructor assigned to course offering successfully', assignment);
  } catch (error) {
    return next(error);
  }
};

const removeOfferingInstructor = async (req, res, next) => {
  try {
    const result = await academicService.removeOfferingInstructor(
      req.user.id,
      req.validated.params.id,
      req.validated.params.instructorUserId,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Instructor removed from course offering successfully', result);
  } catch (error) {
    return next(error);
  }
};

// Enrollments
const listMyEnrollments = async (req, res, next) => {
  try {
    const { items, meta } = await academicService.listMyEnrollments(req.user.id, req.validated.query);
    return sendSuccess(res, 200, 'Enrollments retrieved successfully', items, meta);
  } catch (error) {
    return next(error);
  }
};

const listEnrollments = async (req, res, next) => {
  try {
    const { items, meta } = await academicService.listEnrollments(req.user, req.validated.query);
    return sendSuccess(res, 200, 'Enrollments retrieved successfully', items, meta);
  } catch (error) {
    return next(error);
  }
};

const getEnrollmentById = async (req, res, next) => {
  try {
    const enrollment = await academicService.getEnrollmentById(req.user, req.validated.params.id);
    return sendSuccess(res, 200, 'Enrollment retrieved successfully', enrollment);
  } catch (error) {
    return next(error);
  }
};

const createEnrollment = async (req, res, next) => {
  try {
    const enrollment = await academicService.createEnrollment(
      req.user.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 201, 'Enrollment created successfully', enrollment);
  } catch (error) {
    return next(error);
  }
};

const updateEnrollment = async (req, res, next) => {
  try {
    const enrollment = await academicService.updateEnrollment(
      req.user.id,
      req.validated.params.id,
      req.validated.body,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Enrollment updated successfully', enrollment);
  } catch (error) {
    return next(error);
  }
};

const withdrawEnrollment = async (req, res, next) => {
  try {
    const enrollment = await academicService.withdrawEnrollment(
      req.user.id,
      req.validated.params.id,
      getRequestContext(req)
    );
    return sendSuccess(res, 200, 'Enrollment withdrawn successfully', enrollment);
  } catch (error) {
    return next(error);
  }
};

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
  getMyStudentProfile,
  listStudentProfiles,
  getStudentProfile,
  createStudentProfile,
  updateStudentProfile,
  deleteStudentProfile,
  // Instructor Profiles
  getMyInstructorProfile,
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
  listMyEnrollments,
  listEnrollments,
  getEnrollmentById,
  createEnrollment,
  updateEnrollment,
  withdrawEnrollment,
};
