const express = require('express');
const academicController = require('../controllers/academicController');
const authenticate = require('../middleware/authenticate');
const { authorize, authorizeSelfOrRoles } = require('../middleware/authorize');
const { validateBody, validateParams, validateQuery } = require('../middleware/validate');
const { noStore } = require('../middleware/securityHeaders');
const { ROLES } = require('../config/constants');
const {
  validateUuidParam,
  validateCreateDepartmentBody,
  validateUpdateDepartmentBody,
  validateListDepartmentsQuery,
  validateCreateProgramBody,
  validateUpdateProgramBody,
  validateListProgramsQuery,
  validateCreateTermBody,
  validateUpdateTermBody,
  validateListTermsQuery,
  validateCreateCourseBody,
  validateUpdateCourseBody,
  validateListCoursesQuery,
  validateLinkProgramCourseBody,
  validateCreateSectionBody,
  validateUpdateSectionBody,
  validateListSectionsQuery,
  validateCreateStudentProfileBody,
  validateUpdateStudentProfileBody,
  validateListStudentProfilesQuery,
  validateCreateInstructorProfileBody,
  validateUpdateInstructorProfileBody,
  validateListInstructorProfilesQuery,
  validateCreateCourseOfferingBody,
  validateUpdateCourseOfferingBody,
  validateListCourseOfferingsQuery,
  validateAssignOfferingInstructorBody,
  validateCreateEnrollmentBody,
  validateUpdateEnrollmentBody,
  validateListEnrollmentsQuery,
} = require('../utils/academicValidators');

const router = express.Router();

const ACADEMIC_READERS = [
  ROLES.ADMINISTRATOR,
  ROLES.EXAM_COORDINATOR,
  ROLES.INSTRUCTOR,
  ROLES.MODERATOR,
];

const ENROLLMENT_READERS = [
  ROLES.ADMINISTRATOR,
  ROLES.EXAM_COORDINATOR,
  ROLES.INSTRUCTOR,
  ROLES.STUDENT,
];

const idParam = validateParams(validateUuidParam('id'));
const userIdParam = validateParams(validateUuidParam('userId'));
const programIdParam = validateParams(validateUuidParam('programId'));
const courseIdParam = validateParams(validateUuidParam('courseId'));
const instructorUserIdParam = validateParams(validateUuidParam('instructorUserId'));

router.use(authenticate, noStore);

// ---------------- Departments ----------------
router.get(
  '/departments',
  authorize(...ACADEMIC_READERS),
  validateQuery(validateListDepartmentsQuery),
  academicController.listDepartments
);
router.post(
  '/departments',
  authorize(ROLES.ADMINISTRATOR),
  validateBody(validateCreateDepartmentBody),
  academicController.createDepartment
);
router.get(
  '/departments/:id',
  authorize(...ACADEMIC_READERS),
  idParam,
  academicController.getDepartmentById
);
router.patch(
  '/departments/:id',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  validateBody(validateUpdateDepartmentBody),
  academicController.updateDepartment
);
router.delete(
  '/departments/:id',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  academicController.deactivateDepartment
);

// ---------------- Programs & Program-Courses ----------------
router.get(
  '/programs',
  authorize(...ACADEMIC_READERS),
  validateQuery(validateListProgramsQuery),
  academicController.listPrograms
);
router.post(
  '/programs',
  authorize(ROLES.ADMINISTRATOR),
  validateBody(validateCreateProgramBody),
  academicController.createProgram
);
router.get(
  '/programs/:id',
  authorize(...ACADEMIC_READERS),
  idParam,
  academicController.getProgramById
);
router.patch(
  '/programs/:id',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  validateBody(validateUpdateProgramBody),
  academicController.updateProgram
);
router.delete(
  '/programs/:id',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  academicController.deactivateProgram
);
router.get(
  '/programs/:programId/courses',
  authorize(...ACADEMIC_READERS),
  programIdParam,
  academicController.listProgramCourses
);
router.post(
  '/programs/:programId/courses',
  authorize(ROLES.ADMINISTRATOR),
  programIdParam,
  validateBody(validateLinkProgramCourseBody),
  academicController.linkProgramCourse
);
router.delete(
  '/programs/:programId/courses/:courseId',
  authorize(ROLES.ADMINISTRATOR),
  programIdParam,
  courseIdParam,
  academicController.unlinkProgramCourse
);

// ---------------- Academic Terms ----------------
router.get(
  '/academic-terms',
  authorize(...ACADEMIC_READERS),
  validateQuery(validateListTermsQuery),
  academicController.listTerms
);
router.post(
  '/academic-terms',
  authorize(ROLES.ADMINISTRATOR),
  validateBody(validateCreateTermBody),
  academicController.createTerm
);
router.get(
  '/academic-terms/:id',
  authorize(...ACADEMIC_READERS),
  idParam,
  academicController.getTermById
);
router.patch(
  '/academic-terms/:id',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  validateBody(validateUpdateTermBody),
  academicController.updateTerm
);
router.delete(
  '/academic-terms/:id',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  academicController.cancelTerm
);

// ---------------- Courses ----------------
router.get(
  '/courses',
  authorize(...ACADEMIC_READERS),
  validateQuery(validateListCoursesQuery),
  academicController.listCourses
);
router.post(
  '/courses',
  authorize(ROLES.ADMINISTRATOR),
  validateBody(validateCreateCourseBody),
  academicController.createCourse
);
router.get(
  '/courses/:courseId/programs',
  authorize(...ACADEMIC_READERS),
  courseIdParam,
  academicController.listCoursePrograms
);
router.get(
  '/courses/:id',
  authorize(...ACADEMIC_READERS),
  idParam,
  academicController.getCourseById
);
router.patch(
  '/courses/:id',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  validateBody(validateUpdateCourseBody),
  academicController.updateCourse
);
router.delete(
  '/courses/:id',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  academicController.deactivateCourse
);

// ---------------- Sections ----------------
router.get(
  '/sections',
  authorize(...ACADEMIC_READERS),
  validateQuery(validateListSectionsQuery),
  academicController.listSections
);
router.post(
  '/sections',
  authorize(ROLES.ADMINISTRATOR),
  validateBody(validateCreateSectionBody),
  academicController.createSection
);
router.get(
  '/sections/:id',
  authorize(...ACADEMIC_READERS),
  idParam,
  academicController.getSectionById
);
router.patch(
  '/sections/:id',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  validateBody(validateUpdateSectionBody),
  academicController.updateSection
);
router.delete(
  '/sections/:id',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  academicController.deleteSection
);

// ---------------- Student Profiles ----------------
router.get('/student-profiles/me', authorize(ROLES.STUDENT), academicController.getMyStudentProfile);
router.get(
  '/student-profiles',
  authorize(ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR),
  validateQuery(validateListStudentProfilesQuery),
  academicController.listStudentProfiles
);
router.post(
  '/student-profiles',
  authorize(ROLES.ADMINISTRATOR),
  validateBody(validateCreateStudentProfileBody),
  academicController.createStudentProfile
);
router.get(
  '/student-profiles/:userId',
  userIdParam,
  authorizeSelfOrRoles('userId', ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR),
  academicController.getStudentProfile
);
router.patch(
  '/student-profiles/:userId',
  authorize(ROLES.ADMINISTRATOR),
  userIdParam,
  validateBody(validateUpdateStudentProfileBody),
  academicController.updateStudentProfile
);
router.delete(
  '/student-profiles/:userId',
  authorize(ROLES.ADMINISTRATOR),
  userIdParam,
  academicController.deleteStudentProfile
);

// ---------------- Instructor Profiles ----------------
router.get(
  '/instructor-profiles/me',
  authorize(ROLES.INSTRUCTOR),
  academicController.getMyInstructorProfile
);
router.get(
  '/instructor-profiles',
  authorize(ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR),
  validateQuery(validateListInstructorProfilesQuery),
  academicController.listInstructorProfiles
);
router.post(
  '/instructor-profiles',
  authorize(ROLES.ADMINISTRATOR),
  validateBody(validateCreateInstructorProfileBody),
  academicController.createInstructorProfile
);
router.get(
  '/instructor-profiles/:userId',
  userIdParam,
  authorizeSelfOrRoles('userId', ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR),
  academicController.getInstructorProfile
);
router.patch(
  '/instructor-profiles/:userId',
  authorize(ROLES.ADMINISTRATOR),
  userIdParam,
  validateBody(validateUpdateInstructorProfileBody),
  academicController.updateInstructorProfile
);
router.delete(
  '/instructor-profiles/:userId',
  authorize(ROLES.ADMINISTRATOR),
  userIdParam,
  academicController.deleteInstructorProfile
);

// ---------------- Course Offerings & Instructors ----------------
router.get(
  '/course-offerings',
  authorize(...ACADEMIC_READERS),
  validateQuery(validateListCourseOfferingsQuery),
  academicController.listCourseOfferings
);
router.post(
  '/course-offerings',
  authorize(ROLES.ADMINISTRATOR),
  validateBody(validateCreateCourseOfferingBody),
  academicController.createCourseOffering
);
router.get(
  '/course-offerings/:id',
  authorize(...ACADEMIC_READERS),
  idParam,
  academicController.getCourseOfferingById
);
router.patch(
  '/course-offerings/:id',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  validateBody(validateUpdateCourseOfferingBody),
  academicController.updateCourseOffering
);
router.delete(
  '/course-offerings/:id',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  academicController.cancelCourseOffering
);
router.get(
  '/course-offerings/:id/instructors',
  authorize(...ACADEMIC_READERS),
  idParam,
  academicController.listOfferingInstructors
);
router.post(
  '/course-offerings/:id/instructors',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  validateBody(validateAssignOfferingInstructorBody),
  academicController.assignOfferingInstructor
);
router.delete(
  '/course-offerings/:id/instructors/:instructorUserId',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  instructorUserIdParam,
  academicController.removeOfferingInstructor
);

// ---------------- Enrollments ----------------
router.get(
  '/enrollments/me',
  authorize(ROLES.STUDENT),
  validateQuery(validateListEnrollmentsQuery),
  academicController.listMyEnrollments
);
router.get(
  '/enrollments',
  authorize(...ENROLLMENT_READERS),
  validateQuery(validateListEnrollmentsQuery),
  academicController.listEnrollments
);
router.post(
  '/enrollments',
  authorize(ROLES.ADMINISTRATOR),
  validateBody(validateCreateEnrollmentBody),
  academicController.createEnrollment
);
router.get(
  '/enrollments/:id',
  authorize(...ENROLLMENT_READERS),
  idParam,
  academicController.getEnrollmentById
);
router.patch(
  '/enrollments/:id',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  validateBody(validateUpdateEnrollmentBody),
  academicController.updateEnrollment
);
router.delete(
  '/enrollments/:id',
  authorize(ROLES.ADMINISTRATOR),
  idParam,
  academicController.withdrawEnrollment
);

module.exports = router;
