-- ExamGuard initial PostgreSQL schema
-- Target: a fresh Neon PostgreSQL database. This script creates objects only;
-- it contains no DROP, TRUNCATE, extension installation, or sample personal data.
-- Apply once to an empty database, then evolve it through reviewed migrations.
--
-- The six seeded roles are the fixed project roles from the revised blueprint.
-- Object-level authorization (course/session ownership and assignments) remains
-- an application responsibility in addition to the role assignments below.

BEGIN;

-- ---------------------------------------------------------------------------
-- Identity and role management
-- ---------------------------------------------------------------------------

CREATE TABLE roles (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    role_key    text NOT NULL UNIQUE
                CHECK (role_key IN (
                    'student',
                    'instructor',
                    'exam_coordinator',
                    'invigilator',
                    'moderator',
                    'administrator'
                )),
    role_name   text NOT NULL UNIQUE,
    description text,
    created_at  timestamptz NOT NULL DEFAULT now()
);

INSERT INTO roles (role_key, role_name, description) VALUES
    ('student', 'Student', 'Views own academic and examination information.'),
    ('instructor', 'Instructor', 'Manages assigned course content and marks.'),
    ('exam_coordinator', 'Exam Coordinator', 'Manages examination operations.'),
    ('invigilator', 'Invigilator', 'Performs assigned examination duties.'),
    ('moderator', 'Moderator', 'Reviews assigned papers and results.'),
    ('administrator', 'Administrator', 'Manages institution-wide configuration.')
ON CONFLICT (role_key) DO NOTHING;

CREATE TABLE users (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email           text NOT NULL,
    password_hash   text NOT NULL,
    given_name      text NOT NULL,
    family_name     text NOT NULL,
    account_status  text NOT NULL DEFAULT 'active'
                    CHECK (account_status IN ('pending', 'active', 'inactive', 'locked')),
    last_login_at   timestamptz,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    CHECK (length(btrim(email)) > 2),
    CHECK (length(btrim(given_name)) > 0),
    CHECK (length(btrim(family_name)) > 0),
    CHECK (length(password_hash) > 0)
);

-- Email addresses are treated case-insensitively. The application should trim
-- and normalize addresses before storing them as well.
CREATE UNIQUE INDEX users_email_lower_uq ON users (lower(btrim(email)));
CREATE INDEX users_account_status_idx ON users (account_status);

CREATE TABLE user_roles (
    user_id         uuid NOT NULL,
    role_id         uuid NOT NULL,
    assigned_by     uuid,
    assigned_at     timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, role_id),
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE RESTRICT,
    FOREIGN KEY (assigned_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX user_roles_role_id_idx ON user_roles (role_id, user_id);

-- ---------------------------------------------------------------------------
-- Academic structure
-- ---------------------------------------------------------------------------

CREATE TABLE departments (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    department_code text NOT NULL UNIQUE,
    name        text NOT NULL UNIQUE,
    status      text NOT NULL DEFAULT 'active'
                CHECK (status IN ('active', 'inactive')),
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CHECK (length(btrim(department_code)) > 0),
    CHECK (length(btrim(name)) > 0)
);

CREATE TABLE programs (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    department_id   uuid NOT NULL,
    program_code    text NOT NULL,
    name            text NOT NULL,
    status          text NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'inactive')),
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (department_id, program_code),
    FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE RESTRICT,
    CHECK (length(btrim(program_code)) > 0),
    CHECK (length(btrim(name)) > 0)
);

CREATE TABLE academic_terms (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    term_code   text NOT NULL UNIQUE,
    name        text NOT NULL,
    starts_on   date NOT NULL,
    ends_on     date NOT NULL,
    status      text NOT NULL DEFAULT 'planned'
                CHECK (status IN ('planned', 'active', 'completed', 'cancelled')),
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CHECK (length(btrim(term_code)) > 0),
    CHECK (length(btrim(name)) > 0),
    CHECK (ends_on >= starts_on)
);

CREATE INDEX academic_terms_status_dates_idx
    ON academic_terms (status, starts_on, ends_on);

CREATE TABLE courses (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    department_id   uuid NOT NULL,
    course_code     text NOT NULL,
    title           text NOT NULL,
    credits         numeric(4, 1) NOT NULL CHECK (credits > 0),
    description     text,
    status          text NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'inactive')),
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (department_id, course_code),
    FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE RESTRICT,
    CHECK (length(btrim(course_code)) > 0),
    CHECK (length(btrim(title)) > 0)
);

-- Courses may be included in more than one program.
CREATE TABLE program_courses (
    program_id  uuid NOT NULL,
    course_id   uuid NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (program_id, course_id),
    FOREIGN KEY (program_id) REFERENCES programs (id) ON DELETE CASCADE,
    FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE RESTRICT
);

CREATE INDEX program_courses_course_id_idx ON program_courses (course_id, program_id);

CREATE TABLE sections (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    program_id          uuid NOT NULL,
    academic_term_id    uuid NOT NULL,
    section_code        text NOT NULL,
    name                text NOT NULL,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    UNIQUE (program_id, academic_term_id, section_code),
    UNIQUE (id, program_id, academic_term_id),
    FOREIGN KEY (program_id) REFERENCES programs (id) ON DELETE RESTRICT,
    FOREIGN KEY (academic_term_id) REFERENCES academic_terms (id) ON DELETE RESTRICT,
    CHECK (length(btrim(section_code)) > 0),
    CHECK (length(btrim(name)) > 0)
);

CREATE INDEX sections_term_program_idx
    ON sections (academic_term_id, program_id);

CREATE TABLE student_profiles (
    user_id         uuid PRIMARY KEY,
    student_number  text NOT NULL UNIQUE,
    program_id      uuid NOT NULL,
    admitted_on     date,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT,
    FOREIGN KEY (program_id) REFERENCES programs (id) ON DELETE RESTRICT,
    CHECK (length(btrim(student_number)) > 0)
);

CREATE INDEX student_profiles_program_idx ON student_profiles (program_id);

CREATE TABLE instructor_profiles (
    user_id         uuid PRIMARY KEY,
    employee_number text NOT NULL UNIQUE,
    department_id   uuid NOT NULL,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT,
    FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE RESTRICT,
    CHECK (length(btrim(employee_number)) > 0)
);

CREATE INDEX instructor_profiles_department_idx
    ON instructor_profiles (department_id);

-- A course offering is a course for a program, term, and academic section.
CREATE TABLE course_offerings (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id           uuid NOT NULL,
    program_id          uuid NOT NULL,
    academic_term_id    uuid NOT NULL,
    section_id          uuid NOT NULL,
    status              text NOT NULL DEFAULT 'planned'
                        CHECK (status IN ('planned', 'open', 'completed', 'cancelled')),
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    UNIQUE (course_id, academic_term_id, section_id),
    UNIQUE (id, course_id),
    FOREIGN KEY (program_id, course_id)
        REFERENCES program_courses (program_id, course_id) ON DELETE RESTRICT,
    FOREIGN KEY (section_id, program_id, academic_term_id)
        REFERENCES sections (id, program_id, academic_term_id) ON DELETE RESTRICT
);

CREATE INDEX course_offerings_term_idx
    ON course_offerings (academic_term_id, status);
CREATE INDEX course_offerings_section_idx ON course_offerings (section_id);
CREATE INDEX course_offerings_program_idx ON course_offerings (program_id, course_id);

CREATE TABLE course_offering_instructors (
    course_offering_id uuid NOT NULL,
    instructor_user_id uuid NOT NULL,
    assigned_by        uuid,
    assigned_at        timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (course_offering_id, instructor_user_id),
    FOREIGN KEY (course_offering_id)
        REFERENCES course_offerings (id) ON DELETE RESTRICT,
    FOREIGN KEY (instructor_user_id)
        REFERENCES instructor_profiles (user_id) ON DELETE RESTRICT,
    FOREIGN KEY (assigned_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX course_offering_instructors_user_idx
    ON course_offering_instructors (instructor_user_id, course_offering_id);

CREATE TABLE enrollments (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    course_offering_id  uuid NOT NULL,
    student_user_id     uuid NOT NULL,
    status              text NOT NULL DEFAULT 'enrolled'
                        CHECK (status IN ('enrolled', 'withdrawn', 'completed')),
    enrolled_at         timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    UNIQUE (course_offering_id, student_user_id),
    UNIQUE (id, course_offering_id),
    UNIQUE (id, course_offering_id, student_user_id),
    FOREIGN KEY (course_offering_id)
        REFERENCES course_offerings (id) ON DELETE RESTRICT,
    FOREIGN KEY (student_user_id)
        REFERENCES student_profiles (user_id) ON DELETE RESTRICT
);

CREATE INDEX enrollments_student_idx
    ON enrollments (student_user_id, status);
CREATE INDEX enrollments_offering_status_idx
    ON enrollments (course_offering_id, status);

-- ---------------------------------------------------------------------------
-- Question bank and examination papers
-- ---------------------------------------------------------------------------

CREATE TABLE topics (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id   uuid NOT NULL,
    name        text NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (course_id, name),
    UNIQUE (id, course_id),
    FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE RESTRICT,
    CHECK (length(btrim(name)) > 0)
);

CREATE TABLE course_learning_outcomes (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id   uuid NOT NULL,
    outcome_code text NOT NULL,
    description text NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (course_id, outcome_code),
    UNIQUE (id, course_id),
    FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE RESTRICT,
    CHECK (length(btrim(outcome_code)) > 0),
    CHECK (length(btrim(description)) > 0)
);

CREATE TABLE questions (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id       uuid NOT NULL,
    created_by      uuid NOT NULL,
    status          text NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'archived')),
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, course_id),
    FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE RESTRICT,
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE RESTRICT
);

CREATE INDEX questions_course_status_idx ON questions (course_id, status);
CREATE INDEX questions_created_by_idx ON questions (created_by);

-- Question content is versioned so a paper can reference an exact revision.
-- Answer keys and marking guidance must be excluded from student-facing queries.
CREATE TABLE question_versions (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id     uuid NOT NULL,
    course_id       uuid NOT NULL,
    version_number  integer NOT NULL CHECK (version_number > 0),
    question_type   text NOT NULL
                    CHECK (question_type IN (
                        'mcq', 'short_answer', 'descriptive', 'numerical', 'case_based'
                    )),
    difficulty      text NOT NULL
                    CHECK (difficulty IN ('easy', 'medium', 'hard')),
    prompt          text NOT NULL,
    answer_key      text,
    marking_guidance text,
    default_marks   numeric(8, 2) NOT NULL CHECK (default_marks > 0),
    status          text NOT NULL DEFAULT 'draft'
                    CHECK (status IN (
                        'draft', 'submitted', 'revision_required',
                        'approved', 'rejected', 'archived'
                    )),
    created_by      uuid NOT NULL,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (question_id, version_number),
    UNIQUE (id, course_id),
    FOREIGN KEY (question_id, course_id)
        REFERENCES questions (id, course_id) ON DELETE RESTRICT,
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE RESTRICT,
    CHECK (length(btrim(prompt)) > 0)
);

CREATE INDEX question_versions_course_status_idx
    ON question_versions (course_id, status);
CREATE INDEX question_versions_created_by_idx
    ON question_versions (created_by);

CREATE TABLE question_options (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    question_version_id uuid NOT NULL,
    option_label        text NOT NULL,
    option_text         text NOT NULL,
    is_correct          boolean NOT NULL DEFAULT false,
    created_at          timestamptz NOT NULL DEFAULT now(),
    UNIQUE (question_version_id, option_label),
    FOREIGN KEY (question_version_id)
        REFERENCES question_versions (id) ON DELETE CASCADE,
    CHECK (length(btrim(option_label)) > 0),
    CHECK (length(btrim(option_text)) > 0)
);

-- Tags are attached to a version and constrained to the same course.
CREATE TABLE question_version_topics (
    question_version_id uuid NOT NULL,
    course_id           uuid NOT NULL,
    topic_id            uuid NOT NULL,
    PRIMARY KEY (question_version_id, topic_id),
    FOREIGN KEY (question_version_id, course_id)
        REFERENCES question_versions (id, course_id) ON DELETE CASCADE,
    FOREIGN KEY (topic_id, course_id)
        REFERENCES topics (id, course_id) ON DELETE RESTRICT
);

CREATE INDEX question_version_topics_topic_idx
    ON question_version_topics (topic_id, course_id, question_version_id);

CREATE TABLE question_version_outcomes (
    question_version_id uuid NOT NULL,
    course_id           uuid NOT NULL,
    outcome_id          uuid NOT NULL,
    PRIMARY KEY (question_version_id, outcome_id),
    FOREIGN KEY (question_version_id, course_id)
        REFERENCES question_versions (id, course_id) ON DELETE CASCADE,
    FOREIGN KEY (outcome_id, course_id)
        REFERENCES course_learning_outcomes (id, course_id) ON DELETE RESTRICT
);

CREATE INDEX question_version_outcomes_outcome_idx
    ON question_version_outcomes (outcome_id, course_id, question_version_id);

CREATE TABLE papers (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id   uuid NOT NULL,
    title       text NOT NULL,
    created_by  uuid NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, course_id),
    FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE RESTRICT,
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE RESTRICT,
    CHECK (length(btrim(title)) > 0)
);

CREATE INDEX papers_course_created_idx ON papers (course_id, created_at DESC);
CREATE INDEX papers_created_by_idx ON papers (created_by);

CREATE TABLE paper_versions (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    paper_id        uuid NOT NULL,
    course_id       uuid NOT NULL,
    version_number  integer NOT NULL CHECK (version_number > 0),
    status          text NOT NULL DEFAULT 'draft'
                    CHECK (status IN (
                        'draft', 'submitted', 'under_moderation',
                        'revision_required', 'approved', 'rejected', 'released'
                    )),
    created_by      uuid NOT NULL,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (paper_id, version_number),
    UNIQUE (id, course_id),
    FOREIGN KEY (paper_id, course_id)
        REFERENCES papers (id, course_id) ON DELETE RESTRICT,
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE RESTRICT
);

CREATE INDEX paper_versions_course_status_idx
    ON paper_versions (course_id, status);

CREATE TABLE paper_questions (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    paper_version_id    uuid NOT NULL,
    course_id           uuid NOT NULL,
    question_version_id uuid NOT NULL,
    display_order       integer NOT NULL CHECK (display_order > 0),
    max_marks           numeric(8, 2) NOT NULL CHECK (max_marks > 0),
    created_at          timestamptz NOT NULL DEFAULT now(),
    UNIQUE (paper_version_id, display_order),
    UNIQUE (paper_version_id, question_version_id),
    UNIQUE (id, paper_version_id),
    FOREIGN KEY (paper_version_id, course_id)
        REFERENCES paper_versions (id, course_id) ON DELETE CASCADE,
    FOREIGN KEY (question_version_id, course_id)
        REFERENCES question_versions (id, course_id) ON DELETE RESTRICT
);

CREATE INDEX paper_questions_question_version_idx
    ON paper_questions (question_version_id, course_id);

CREATE TABLE paper_moderation_reviews (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    paper_version_id    uuid NOT NULL,
    moderator_user_id   uuid NOT NULL,
    decision            text NOT NULL
                        CHECK (decision IN ('approved', 'revision_required', 'rejected')),
    comments            text,
    reviewed_at         timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (paper_version_id)
        REFERENCES paper_versions (id) ON DELETE RESTRICT,
    FOREIGN KEY (moderator_user_id)
        REFERENCES users (id) ON DELETE RESTRICT
);

CREATE INDEX paper_moderation_reviews_version_time_idx
    ON paper_moderation_reviews (paper_version_id, reviewed_at DESC);
CREATE INDEX paper_moderation_reviews_moderator_idx
    ON paper_moderation_reviews (moderator_user_id, reviewed_at DESC);

CREATE TABLE paper_status_history (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    paper_version_id    uuid NOT NULL,
    previous_status     text
                        CHECK (previous_status IS NULL OR previous_status IN (
                            'draft', 'submitted', 'under_moderation',
                            'revision_required', 'approved', 'rejected', 'released'
                        )),
    new_status          text NOT NULL
                        CHECK (new_status IN (
                            'draft', 'submitted', 'under_moderation',
                            'revision_required', 'approved', 'rejected', 'released'
                        )),
    changed_by          uuid,
    reason              text,
    changed_at          timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (paper_version_id)
        REFERENCES paper_versions (id) ON DELETE RESTRICT,
    FOREIGN KEY (changed_by) REFERENCES users (id) ON DELETE RESTRICT,
    CHECK (previous_status IS NULL OR previous_status <> new_status)
);

CREATE INDEX paper_status_history_version_time_idx
    ON paper_status_history (paper_version_id, changed_at DESC);

-- ---------------------------------------------------------------------------
-- Exam scheduling, rooms, seating, invigilation, attendance, and incidents
-- ---------------------------------------------------------------------------

CREATE TABLE exam_sessions (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    course_offering_id  uuid NOT NULL,
    course_id           uuid NOT NULL,
    paper_version_id    uuid NOT NULL,
    title               text NOT NULL,
    starts_at           timestamptz NOT NULL,
    ends_at             timestamptz NOT NULL,
    status              text NOT NULL DEFAULT 'scheduled'
                        CHECK (status IN (
                            'scheduled', 'in_progress', 'completed', 'cancelled'
                        )),
    created_by          uuid NOT NULL,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, course_offering_id),
    UNIQUE (id, course_offering_id, paper_version_id),
    FOREIGN KEY (course_offering_id, course_id)
        REFERENCES course_offerings (id, course_id) ON DELETE RESTRICT,
    FOREIGN KEY (paper_version_id, course_id)
        REFERENCES paper_versions (id, course_id) ON DELETE RESTRICT,
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE RESTRICT,
    CHECK (ends_at > starts_at),
    CHECK (length(btrim(title)) > 0)
);

CREATE INDEX exam_sessions_schedule_idx ON exam_sessions (starts_at, ends_at);
CREATE INDEX exam_sessions_status_schedule_idx
    ON exam_sessions (status, starts_at);
CREATE INDEX exam_sessions_offering_idx
    ON exam_sessions (course_offering_id, starts_at);
CREATE INDEX exam_sessions_paper_version_idx
    ON exam_sessions (paper_version_id);

-- Records creation, status changes, rescheduling, and other operational edits.
CREATE TABLE exam_session_history (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_session_id uuid NOT NULL,
    event_type      text NOT NULL
                    CHECK (event_type IN (
                        'created', 'status_changed', 'schedule_changed',
                        'room_changed', 'other'
                    )),
    details         jsonb NOT NULL DEFAULT '{}'::jsonb
                    CHECK (jsonb_typeof(details) = 'object'),
    reason          text,
    changed_by      uuid,
    changed_at      timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (exam_session_id)
        REFERENCES exam_sessions (id) ON DELETE RESTRICT,
    FOREIGN KEY (changed_by) REFERENCES users (id) ON DELETE RESTRICT
);

CREATE INDEX exam_session_history_session_time_idx
    ON exam_session_history (exam_session_id, changed_at DESC);

CREATE TABLE rooms (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    room_code   text NOT NULL UNIQUE,
    building    text,
    name        text NOT NULL,
    capacity    integer NOT NULL CHECK (capacity > 0),
    status      text NOT NULL DEFAULT 'active'
                CHECK (status IN ('active', 'inactive')),
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CHECK (length(btrim(room_code)) > 0),
    CHECK (length(btrim(name)) > 0)
);

CREATE TABLE seats (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id     uuid NOT NULL,
    seat_code   text NOT NULL,
    row_label   text,
    seat_number integer,
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (room_id, seat_code),
    UNIQUE (id, room_id),
    FOREIGN KEY (room_id) REFERENCES rooms (id) ON DELETE RESTRICT,
    CHECK (length(btrim(seat_code)) > 0),
    CHECK (seat_number IS NULL OR seat_number > 0)
);

CREATE TABLE session_rooms (
    exam_session_id uuid NOT NULL,
    room_id         uuid NOT NULL,
    assigned_by     uuid,
    assigned_at     timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (exam_session_id, room_id),
    FOREIGN KEY (exam_session_id)
        REFERENCES exam_sessions (id) ON DELETE RESTRICT,
    FOREIGN KEY (room_id) REFERENCES rooms (id) ON DELETE RESTRICT,
    FOREIGN KEY (assigned_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX session_rooms_room_idx ON session_rooms (room_id, exam_session_id);

CREATE TABLE invigilator_assignments (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_session_id     uuid NOT NULL,
    room_id             uuid NOT NULL,
    invigilator_user_id uuid NOT NULL,
    assignment_status   text NOT NULL DEFAULT 'assigned'
                        CHECK (assignment_status IN (
                            'assigned', 'confirmed', 'completed', 'cancelled'
                        )),
    assigned_by         uuid,
    assigned_at         timestamptz NOT NULL DEFAULT now(),
    UNIQUE (exam_session_id, room_id, invigilator_user_id),
    FOREIGN KEY (exam_session_id, room_id)
        REFERENCES session_rooms (exam_session_id, room_id) ON DELETE RESTRICT,
    FOREIGN KEY (invigilator_user_id)
        REFERENCES users (id) ON DELETE RESTRICT,
    FOREIGN KEY (assigned_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX invigilator_assignments_user_idx
    ON invigilator_assignments (invigilator_user_id, assignment_status);
CREATE TABLE seat_allocations (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_session_id     uuid NOT NULL,
    course_offering_id  uuid NOT NULL,
    enrollment_id       uuid NOT NULL,
    room_id             uuid NOT NULL,
    seat_id             uuid NOT NULL,
    assigned_by         uuid,
    assigned_at         timestamptz NOT NULL DEFAULT now(),
    UNIQUE (exam_session_id, enrollment_id),
    UNIQUE (exam_session_id, seat_id),
    FOREIGN KEY (exam_session_id, course_offering_id)
        REFERENCES exam_sessions (id, course_offering_id) ON DELETE RESTRICT,
    FOREIGN KEY (enrollment_id, course_offering_id)
        REFERENCES enrollments (id, course_offering_id) ON DELETE RESTRICT,
    FOREIGN KEY (exam_session_id, room_id)
        REFERENCES session_rooms (exam_session_id, room_id) ON DELETE RESTRICT,
    FOREIGN KEY (seat_id, room_id)
        REFERENCES seats (id, room_id) ON DELETE RESTRICT,
    FOREIGN KEY (assigned_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX seat_allocations_enrollment_idx
    ON seat_allocations (enrollment_id, course_offering_id, exam_session_id);
CREATE INDEX seat_allocations_session_offering_idx
    ON seat_allocations (exam_session_id, course_offering_id);
CREATE INDEX seat_allocations_room_idx
    ON seat_allocations (exam_session_id, room_id);

CREATE TABLE attendance (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_session_id     uuid NOT NULL,
    course_offering_id  uuid NOT NULL,
    enrollment_id       uuid NOT NULL,
    attendance_status   text NOT NULL
                        CHECK (attendance_status IN (
                            'present', 'absent', 'late', 'excused'
                        )),
    marked_by           uuid NOT NULL,
    marked_at           timestamptz NOT NULL DEFAULT now(),
    notes               text,
    UNIQUE (exam_session_id, enrollment_id),
    FOREIGN KEY (exam_session_id, course_offering_id)
        REFERENCES exam_sessions (id, course_offering_id) ON DELETE RESTRICT,
    FOREIGN KEY (enrollment_id, course_offering_id)
        REFERENCES enrollments (id, course_offering_id) ON DELETE RESTRICT,
    FOREIGN KEY (marked_by) REFERENCES users (id) ON DELETE RESTRICT
);

CREATE INDEX attendance_session_status_idx
    ON attendance (exam_session_id, attendance_status);
CREATE INDEX attendance_session_offering_idx
    ON attendance (exam_session_id, course_offering_id);
CREATE INDEX attendance_enrollment_idx
    ON attendance (enrollment_id, course_offering_id);

CREATE TABLE incidents (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_session_id     uuid NOT NULL,
    course_offering_id  uuid NOT NULL,
    enrollment_id       uuid,
    room_id             uuid,
    category            text NOT NULL
                        CHECK (category IN (
                            'attendance', 'late_arrival', 'unfair_means',
                            'disruption', 'other'
                        )),
    description         text NOT NULL,
    status              text NOT NULL DEFAULT 'open'
                        CHECK (status IN ('open', 'under_review', 'resolved', 'dismissed')),
    reported_by         uuid NOT NULL,
    reported_at         timestamptz NOT NULL DEFAULT now(),
    resolved_by         uuid,
    resolved_at         timestamptz,
    resolution_notes    text,
    FOREIGN KEY (exam_session_id, course_offering_id)
        REFERENCES exam_sessions (id, course_offering_id) ON DELETE RESTRICT,
    FOREIGN KEY (enrollment_id, course_offering_id)
        REFERENCES enrollments (id, course_offering_id) ON DELETE RESTRICT,
    FOREIGN KEY (exam_session_id, room_id)
        REFERENCES session_rooms (exam_session_id, room_id) ON DELETE RESTRICT,
    FOREIGN KEY (reported_by) REFERENCES users (id) ON DELETE RESTRICT,
    FOREIGN KEY (resolved_by) REFERENCES users (id) ON DELETE RESTRICT,
    CHECK (length(btrim(description)) > 0),
    CHECK (
        (
            status IN ('resolved', 'dismissed')
            AND resolved_by IS NOT NULL
            AND resolved_at IS NOT NULL
        )
        OR (
            status IN ('open', 'under_review')
            AND resolved_by IS NULL
            AND resolved_at IS NULL
        )
    )
);

CREATE INDEX incidents_session_time_idx
    ON incidents (exam_session_id, reported_at DESC);
CREATE INDEX incidents_session_offering_idx
    ON incidents (exam_session_id, course_offering_id);
CREATE INDEX incidents_enrollment_idx
    ON incidents (enrollment_id, course_offering_id)
    WHERE enrollment_id IS NOT NULL;
CREATE INDEX incidents_session_room_idx
    ON incidents (exam_session_id, room_id)
    WHERE room_id IS NOT NULL;
CREATE INDEX incidents_status_idx ON incidents (status, reported_at DESC);

-- ---------------------------------------------------------------------------
-- Marks, moderation, results, and rechecking
-- ---------------------------------------------------------------------------

CREATE TABLE question_marks (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_session_id     uuid NOT NULL,
    course_offering_id  uuid NOT NULL,
    paper_version_id    uuid NOT NULL,
    enrollment_id       uuid NOT NULL,
    paper_question_id   uuid NOT NULL,
    marks_awarded       numeric(8, 2) NOT NULL CHECK (marks_awarded >= 0),
    entered_by          uuid NOT NULL,
    entered_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    UNIQUE (exam_session_id, enrollment_id, paper_question_id),
    FOREIGN KEY (exam_session_id, course_offering_id, paper_version_id)
        REFERENCES exam_sessions (id, course_offering_id, paper_version_id)
        ON DELETE RESTRICT,
    FOREIGN KEY (enrollment_id, course_offering_id)
        REFERENCES enrollments (id, course_offering_id) ON DELETE RESTRICT,
    FOREIGN KEY (paper_question_id, paper_version_id)
        REFERENCES paper_questions (id, paper_version_id) ON DELETE RESTRICT,
    FOREIGN KEY (entered_by) REFERENCES users (id) ON DELETE RESTRICT
);

CREATE INDEX question_marks_session_idx
    ON question_marks (exam_session_id, course_offering_id, paper_version_id);
CREATE INDEX question_marks_enrollment_idx
    ON question_marks (enrollment_id, course_offering_id);
CREATE INDEX question_marks_question_idx
    ON question_marks (paper_question_id, paper_version_id);
CREATE INDEX question_marks_entered_by_idx
    ON question_marks (entered_by, entered_at DESC);

-- The application should insert a history row in the same transaction as each
-- marks change, including the actor and reason.
CREATE TABLE question_mark_history (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    question_mark_id    uuid NOT NULL,
    previous_marks      numeric(8, 2),
    new_marks           numeric(8, 2) NOT NULL CHECK (new_marks >= 0),
    changed_by          uuid,
    reason              text,
    changed_at          timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (question_mark_id)
        REFERENCES question_marks (id) ON DELETE RESTRICT,
    FOREIGN KEY (changed_by) REFERENCES users (id) ON DELETE RESTRICT,
    CHECK (previous_marks IS NULL OR previous_marks >= 0)
);

CREATE INDEX question_mark_history_mark_time_idx
    ON question_mark_history (question_mark_id, changed_at DESC);

CREATE TABLE results (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_session_id     uuid NOT NULL,
    course_offering_id  uuid NOT NULL,
    paper_version_id    uuid NOT NULL,
    enrollment_id       uuid NOT NULL,
    student_user_id     uuid NOT NULL,
    total_marks         numeric(8, 2) NOT NULL CHECK (total_marks >= 0),
    grade               text,
    status              text NOT NULL DEFAULT 'draft'
                        CHECK (status IN (
                            'draft', 'submitted', 'under_moderation',
                            'revision_required', 'approved', 'published'
                        )),
    finalized_by        uuid,
    finalized_at        timestamptz,
    published_by        uuid,
    published_at        timestamptz,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    UNIQUE (exam_session_id, enrollment_id),
    UNIQUE (id, student_user_id),
    FOREIGN KEY (exam_session_id, course_offering_id, paper_version_id)
        REFERENCES exam_sessions (id, course_offering_id, paper_version_id)
        ON DELETE RESTRICT,
    FOREIGN KEY (enrollment_id, course_offering_id, student_user_id)
        REFERENCES enrollments (id, course_offering_id, student_user_id)
        ON DELETE RESTRICT,
    FOREIGN KEY (finalized_by) REFERENCES users (id) ON DELETE RESTRICT,
    FOREIGN KEY (published_by) REFERENCES users (id) ON DELETE RESTRICT,
    CHECK (
        (
            status IN ('approved', 'published')
            AND finalized_by IS NOT NULL
            AND finalized_at IS NOT NULL
        )
        OR (
            status NOT IN ('approved', 'published')
            AND finalized_by IS NULL
            AND finalized_at IS NULL
        )
    ),
    CHECK (
        (status = 'published' AND published_by IS NOT NULL AND published_at IS NOT NULL)
        OR (status <> 'published' AND published_by IS NULL AND published_at IS NULL)
    )
);

CREATE INDEX results_session_status_idx ON results (exam_session_id, status);
CREATE INDEX results_session_offering_paper_idx
    ON results (exam_session_id, course_offering_id, paper_version_id);
CREATE INDEX results_enrollment_offering_student_idx
    ON results (enrollment_id, course_offering_id, student_user_id);
CREATE INDEX results_student_idx ON results (student_user_id, status);
CREATE INDEX results_offering_idx ON results (course_offering_id, status);

CREATE TABLE grace_mark_requests (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    result_id               uuid NOT NULL,
    requested_by            uuid NOT NULL,
    requested_adjustment    numeric(8, 2) NOT NULL CHECK (requested_adjustment > 0),
    reason                  text NOT NULL,
    status                  text NOT NULL DEFAULT 'requested'
                            CHECK (status IN (
                                'requested', 'under_review', 'approved',
                                'rejected', 'withdrawn', 'applied'
                            )),
    requested_at            timestamptz NOT NULL DEFAULT now(),
    decided_by              uuid,
    decided_at              timestamptz,
    applied_at              timestamptz,
    resolution              text,
    UNIQUE (id, result_id),
    FOREIGN KEY (result_id) REFERENCES results (id) ON DELETE RESTRICT,
    FOREIGN KEY (requested_by) REFERENCES users (id) ON DELETE RESTRICT,
    FOREIGN KEY (decided_by) REFERENCES users (id) ON DELETE RESTRICT,
    CHECK (length(btrim(reason)) > 0),
    CHECK (
        (
            status IN ('approved', 'rejected', 'applied')
            AND decided_by IS NOT NULL
            AND decided_at IS NOT NULL
        )
        OR (
            status IN ('requested', 'under_review', 'withdrawn')
            AND decided_by IS NULL
            AND decided_at IS NULL
        )
    ),
    CHECK (
        (status = 'applied' AND applied_at IS NOT NULL)
        OR (status <> 'applied' AND applied_at IS NULL)
    )
);

CREATE UNIQUE INDEX grace_mark_one_pending_request_per_result_uq
    ON grace_mark_requests (result_id)
    WHERE status IN ('requested', 'under_review', 'approved');
CREATE INDEX grace_mark_requests_requester_status_idx
    ON grace_mark_requests (requested_by, status, requested_at DESC);

CREATE TABLE grace_mark_status_history (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    grace_mark_request_id   uuid NOT NULL,
    previous_status         text,
    new_status              text NOT NULL
                            CHECK (new_status IN (
                                'requested', 'under_review', 'approved',
                                'rejected', 'withdrawn', 'applied'
                            )),
    changed_by              uuid,
    reason                  text,
    changed_at              timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (grace_mark_request_id)
        REFERENCES grace_mark_requests (id) ON DELETE RESTRICT,
    FOREIGN KEY (changed_by) REFERENCES users (id) ON DELETE RESTRICT,
    CHECK (previous_status IS NULL OR previous_status IN (
        'requested', 'under_review', 'approved',
        'rejected', 'withdrawn', 'applied'
    )),
    CHECK (previous_status IS NULL OR previous_status <> new_status)
);

CREATE INDEX grace_mark_history_request_time_idx
    ON grace_mark_status_history (grace_mark_request_id, changed_at DESC);

CREATE TABLE result_moderations (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    result_id            uuid NOT NULL,
    grace_mark_request_id uuid UNIQUE,
    moderator_user_id    uuid NOT NULL,
    decision             text NOT NULL
                        CHECK (decision IN ('approved', 'revision_required', 'rejected')),
    adjustment_type      text NOT NULL DEFAULT 'none'
                        CHECK (adjustment_type IN ('none', 'correction', 'grace_marks')),
    marks_adjustment     numeric(8, 2) NOT NULL DEFAULT 0,
    comments             text,
    reviewed_at          timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (result_id) REFERENCES results (id) ON DELETE RESTRICT,
    FOREIGN KEY (grace_mark_request_id, result_id)
        REFERENCES grace_mark_requests (id, result_id) ON DELETE RESTRICT,
    FOREIGN KEY (moderator_user_id)
        REFERENCES users (id) ON DELETE RESTRICT,
    CHECK (
        (
            decision = 'approved'
            AND adjustment_type = 'none'
            AND marks_adjustment = 0
            AND grace_mark_request_id IS NULL
        )
        OR (
            decision = 'approved'
            AND adjustment_type = 'correction'
            AND marks_adjustment <> 0
            AND grace_mark_request_id IS NULL
        )
        OR (
            decision = 'approved'
            AND adjustment_type = 'grace_marks'
            AND marks_adjustment > 0
            AND grace_mark_request_id IS NOT NULL
        )
        OR (
            decision <> 'approved'
            AND adjustment_type = 'none'
            AND marks_adjustment = 0
            AND grace_mark_request_id IS NULL
        )
    )
);

CREATE INDEX result_moderations_result_time_idx
    ON result_moderations (result_id, reviewed_at DESC);
CREATE INDEX result_moderations_moderator_idx
    ON result_moderations (moderator_user_id, reviewed_at DESC);

CREATE TABLE result_status_history (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    result_id       uuid NOT NULL,
    previous_status text
                    CHECK (previous_status IS NULL OR previous_status IN (
                        'draft', 'submitted', 'under_moderation',
                        'revision_required', 'approved', 'published'
                    )),
    new_status      text NOT NULL
                    CHECK (new_status IN (
                        'draft', 'submitted', 'under_moderation',
                        'revision_required', 'approved', 'published'
                    )),
    changed_by      uuid,
    reason          text,
    changed_at      timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (result_id) REFERENCES results (id) ON DELETE RESTRICT,
    FOREIGN KEY (changed_by) REFERENCES users (id) ON DELETE RESTRICT,
    CHECK (previous_status IS NULL OR previous_status <> new_status)
);

CREATE INDEX result_status_history_result_time_idx
    ON result_status_history (result_id, changed_at DESC);

CREATE TABLE rechecking_requests (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    result_id           uuid NOT NULL,
    student_user_id     uuid NOT NULL,
    request_number      integer NOT NULL DEFAULT 1 CHECK (request_number > 0),
    reason              text NOT NULL,
    status              text NOT NULL DEFAULT 'requested'
                        CHECK (status IN (
                            'requested', 'under_review', 'approved',
                            'rejected', 'completed', 'withdrawn'
                        )),
    requested_at        timestamptz NOT NULL DEFAULT now(),
    decided_by          uuid,
    decided_at          timestamptz,
    resolution          text,
    UNIQUE (result_id, request_number),
    FOREIGN KEY (result_id, student_user_id)
        REFERENCES results (id, student_user_id) ON DELETE RESTRICT,
    FOREIGN KEY (decided_by) REFERENCES users (id) ON DELETE RESTRICT,
    CHECK (length(btrim(reason)) > 0),
    CHECK (
        (
            status IN ('approved', 'rejected', 'completed')
            AND decided_by IS NOT NULL
            AND decided_at IS NOT NULL
        )
        OR (
            status IN ('requested', 'under_review', 'withdrawn')
            AND decided_by IS NULL
            AND decided_at IS NULL
        )
    )
);

CREATE UNIQUE INDEX rechecking_one_open_request_per_result_uq
    ON rechecking_requests (result_id)
    WHERE status IN ('requested', 'under_review', 'approved');
CREATE INDEX rechecking_requests_student_status_idx
    ON rechecking_requests (student_user_id, status, requested_at DESC);

CREATE TABLE rechecking_status_history (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    rechecking_request_id uuid NOT NULL,
    previous_status      text,
    new_status           text NOT NULL
                        CHECK (new_status IN (
                            'requested', 'under_review', 'approved',
                            'rejected', 'completed', 'withdrawn'
                        )),
    changed_by           uuid,
    reason               text,
    changed_at           timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (rechecking_request_id)
        REFERENCES rechecking_requests (id) ON DELETE RESTRICT,
    FOREIGN KEY (changed_by) REFERENCES users (id) ON DELETE RESTRICT,
    CHECK (previous_status IS NULL OR previous_status IN (
        'requested', 'under_review', 'approved',
        'rejected', 'completed', 'withdrawn'
    )),
    CHECK (previous_status IS NULL OR previous_status <> new_status)
);

CREATE INDEX rechecking_history_request_time_idx
    ON rechecking_status_history (rechecking_request_id, changed_at DESC);

-- ---------------------------------------------------------------------------
-- Notifications and audit trail
-- ---------------------------------------------------------------------------

CREATE TABLE notifications (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_user_id   uuid NOT NULL,
    notification_type   text NOT NULL
                        CHECK (notification_type IN (
                            'exam_schedule', 'room_change', 'seating',
                            'assignment', 'moderation', 'result_publication',
                            'rechecking'
                        )),
    title               text NOT NULL,
    message             text NOT NULL,
    reference_type      text,
    reference_id        uuid,
    deduplication_key  text,
    created_at          timestamptz NOT NULL DEFAULT now(),
    read_at             timestamptz,
    UNIQUE (recipient_user_id, deduplication_key),
    FOREIGN KEY (recipient_user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CHECK (length(btrim(title)) > 0),
    CHECK (length(btrim(message)) > 0),
    CHECK (
        (reference_type IS NULL AND reference_id IS NULL)
        OR (reference_type IS NOT NULL AND reference_id IS NOT NULL)
    )
);

CREATE INDEX notifications_recipient_time_idx
    ON notifications (recipient_user_id, created_at DESC);
-- The matching key is intentional: this partial index stays smaller for the
-- frequently queried unread subset.
CREATE INDEX notifications_unread_idx
    ON notifications (recipient_user_id, created_at DESC)
    WHERE read_at IS NULL;

-- reference_type/reference_id is intentionally polymorphic. The application
-- must validate that the recipient may access the referenced object.
CREATE TABLE audit_logs (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id   uuid,
    action          text NOT NULL,
    entity_type     text NOT NULL,
    entity_id       uuid,
    event_at        timestamptz NOT NULL DEFAULT now(),
    ip_address      inet,
    user_agent      text,
    metadata        jsonb NOT NULL DEFAULT '{}'::jsonb
                    CHECK (jsonb_typeof(metadata) = 'object'),
    FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CHECK (length(btrim(action)) > 0),
    CHECK (length(btrim(entity_type)) > 0)
);

CREATE INDEX audit_logs_actor_time_idx
    ON audit_logs (actor_user_id, event_at DESC);
CREATE INDEX audit_logs_entity_time_idx
    ON audit_logs (entity_type, entity_id, event_at DESC);
CREATE INDEX audit_logs_event_time_idx ON audit_logs (event_at DESC);

-- ---------------------------------------------------------------------------
-- Integrity helpers and timestamp maintenance
-- ---------------------------------------------------------------------------

CREATE FUNCTION examguard_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER users_set_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER departments_set_updated_at
    BEFORE UPDATE ON departments
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER programs_set_updated_at
    BEFORE UPDATE ON programs
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER academic_terms_set_updated_at
    BEFORE UPDATE ON academic_terms
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER courses_set_updated_at
    BEFORE UPDATE ON courses
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER sections_set_updated_at
    BEFORE UPDATE ON sections
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER student_profiles_set_updated_at
    BEFORE UPDATE ON student_profiles
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER instructor_profiles_set_updated_at
    BEFORE UPDATE ON instructor_profiles
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER course_offerings_set_updated_at
    BEFORE UPDATE ON course_offerings
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER enrollments_set_updated_at
    BEFORE UPDATE ON enrollments
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER questions_set_updated_at
    BEFORE UPDATE ON questions
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER question_versions_set_updated_at
    BEFORE UPDATE ON question_versions
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER papers_set_updated_at
    BEFORE UPDATE ON papers
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER paper_versions_set_updated_at
    BEFORE UPDATE ON paper_versions
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER exam_sessions_set_updated_at
    BEFORE UPDATE ON exam_sessions
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER rooms_set_updated_at
    BEFORE UPDATE ON rooms
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER question_marks_set_updated_at
    BEFORE UPDATE ON question_marks
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();
CREATE TRIGGER results_set_updated_at
    BEFORE UPDATE ON results
    FOR EACH ROW EXECUTE FUNCTION examguard_set_updated_at();

-- Check the per-question ceiling in the database; it cannot be expressed as a
-- simple CHECK because the ceiling lives on paper_questions.
CREATE FUNCTION examguard_validate_question_marks()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_max_marks numeric(8, 2);
BEGIN
    SELECT pq.max_marks
      INTO v_max_marks
      FROM paper_questions AS pq
     WHERE pq.id = NEW.paper_question_id
       AND pq.paper_version_id = NEW.paper_version_id
     FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Paper question % does not belong to paper version %',
            NEW.paper_question_id, NEW.paper_version_id
            USING ERRCODE = '23503';
    END IF;

    IF NEW.marks_awarded > v_max_marks THEN
        RAISE EXCEPTION 'Marks awarded (%) exceed question maximum (%)',
            NEW.marks_awarded, v_max_marks
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER question_marks_validate_ceiling
    BEFORE INSERT OR UPDATE OF marks_awarded, paper_question_id, paper_version_id
    ON question_marks
    FOR EACH ROW EXECUTE FUNCTION examguard_validate_question_marks();

CREATE FUNCTION examguard_validate_question_max_marks()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.max_marks < OLD.max_marks AND EXISTS (
        SELECT 1
          FROM question_marks AS qm
         WHERE qm.paper_question_id = OLD.id
           AND qm.paper_version_id = OLD.paper_version_id
           AND qm.marks_awarded > NEW.max_marks
    ) THEN
        RAISE EXCEPTION 'New maximum marks cannot be lower than marks already awarded'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER paper_questions_validate_max_marks
    BEFORE UPDATE OF max_marks ON paper_questions
    FOR EACH ROW EXECUTE FUNCTION examguard_validate_question_max_marks();

-- Serialize allocations for a session/room and enforce room capacity. Unique
-- constraints on seat_allocations separately prevent duplicate seats/candidates.
CREATE FUNCTION examguard_validate_seat_allocation_capacity()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_capacity      integer;
    v_allocated     bigint;
BEGIN
    SELECT r.capacity
      INTO v_capacity
      FROM session_rooms AS sr
      JOIN rooms AS r ON r.id = sr.room_id
     WHERE sr.exam_session_id = NEW.exam_session_id
       AND sr.room_id = NEW.room_id
     FOR UPDATE OF sr, r;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Room % is not assigned to exam session %',
            NEW.room_id, NEW.exam_session_id
            USING ERRCODE = '23503';
    END IF;

    SELECT count(*)
      INTO v_allocated
      FROM seat_allocations AS sa
     WHERE sa.exam_session_id = NEW.exam_session_id
       AND sa.room_id = NEW.room_id
       AND (TG_OP = 'INSERT' OR sa.id <> NEW.id);

    IF v_allocated >= v_capacity THEN
        RAISE EXCEPTION 'Room % capacity of % has been reached for this session',
            NEW.room_id, v_capacity
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER seat_allocations_validate_capacity
    BEFORE INSERT OR UPDATE OF exam_session_id, room_id
    ON seat_allocations
    FOR EACH ROW EXECUTE FUNCTION examguard_validate_seat_allocation_capacity();

CREATE FUNCTION examguard_prevent_capacity_below_allocations()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_max_allocated bigint;
BEGIN
    SELECT COALESCE(MAX(allocation_count), 0)
      INTO v_max_allocated
      FROM (
          SELECT count(*) AS allocation_count
            FROM seat_allocations AS sa
            JOIN exam_sessions AS es ON es.id = sa.exam_session_id
           WHERE sa.room_id = NEW.id
             AND es.status IN ('scheduled', 'in_progress')
           GROUP BY sa.exam_session_id
      ) AS allocations_per_session;

    IF NEW.capacity < v_max_allocated THEN
        RAISE EXCEPTION 'Room capacity (%) cannot be below the busiest session allocation (%)',
            NEW.capacity, v_max_allocated
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER rooms_validate_capacity_update
    BEFORE UPDATE OF capacity ON rooms
    FOR EACH ROW EXECUTE FUNCTION examguard_prevent_capacity_below_allocations();

-- A question version is immutable after approval. Revisions must create a new
-- version so papers retain the exact approved content they reference.
CREATE FUNCTION examguard_guard_question_version()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.status NOT IN ('draft', 'revision_required') THEN
            RAISE EXCEPTION 'Only draft or revision-required question versions may be deleted'
                USING ERRCODE = '55000';
        END IF;
        RETURN OLD;
    END IF;

    IF OLD.status NOT IN ('draft', 'revision_required')
       AND ROW(
           NEW.question_id, NEW.course_id, NEW.version_number,
           NEW.question_type, NEW.difficulty, NEW.prompt, NEW.answer_key,
           NEW.marking_guidance, NEW.default_marks, NEW.created_by
       ) IS DISTINCT FROM ROW(
           OLD.question_id, OLD.course_id, OLD.version_number,
           OLD.question_type, OLD.difficulty, OLD.prompt, OLD.answer_key,
           OLD.marking_guidance, OLD.default_marks, OLD.created_by
       ) THEN
        RAISE EXCEPTION 'Submitted or approved question content is immutable; create a new version'
            USING ERRCODE = '55000';
    END IF;

    IF NEW.status NOT IN ('approved', 'archived')
       AND EXISTS (
           SELECT 1
             FROM paper_questions AS pq
            WHERE pq.question_version_id = OLD.id
       ) THEN
        RAISE EXCEPTION 'A question version used by a paper cannot leave the approved state'
            USING ERRCODE = '55000';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER question_versions_guard
    BEFORE UPDATE OR DELETE ON question_versions
    FOR EACH ROW EXECUTE FUNCTION examguard_guard_question_version();

CREATE FUNCTION examguard_guard_question_version_children()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_question_version_id uuid;
    v_status              text;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_question_version_id := OLD.question_version_id;
    ELSE
        v_question_version_id := NEW.question_version_id;
    END IF;

    IF TG_OP = 'UPDATE'
       AND NEW.question_version_id <> OLD.question_version_id THEN
        RAISE EXCEPTION 'Question options and tags cannot be moved between versions'
            USING ERRCODE = '55000';
    END IF;

    SELECT qv.status
      INTO v_status
      FROM question_versions AS qv
     WHERE qv.id = v_question_version_id
     FOR SHARE;

    IF NOT FOUND AND TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    IF NOT FOUND OR v_status NOT IN ('draft', 'revision_required') THEN
        RAISE EXCEPTION 'Question options and tags can only change on draft or revision-required versions'
            USING ERRCODE = '55000';
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER question_options_guard
    BEFORE INSERT OR UPDATE OR DELETE ON question_options
    FOR EACH ROW EXECUTE FUNCTION examguard_guard_question_version_children();
CREATE TRIGGER question_version_topics_guard
    BEFORE INSERT OR UPDATE OR DELETE ON question_version_topics
    FOR EACH ROW EXECUTE FUNCTION examguard_guard_question_version_children();
CREATE TRIGGER question_version_outcomes_guard
    BEFORE INSERT OR UPDATE OR DELETE ON question_version_outcomes
    FOR EACH ROW EXECUTE FUNCTION examguard_guard_question_version_children();

-- Papers may only be assembled from approved question versions. Approved
-- paper contents are frozen; corrections should be made in a new paper version.
CREATE FUNCTION examguard_guard_paper_questions()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_paper_version_id uuid;
    v_question_status  text;
    v_paper_status     text;
BEGIN
    IF TG_OP = 'DELETE' OR TG_OP = 'UPDATE' THEN
        v_paper_version_id := OLD.paper_version_id;
        SELECT pv.status
          INTO v_paper_status
          FROM paper_versions AS pv
         WHERE pv.id = v_paper_version_id
         FOR NO KEY UPDATE;

        IF FOUND AND (
            v_paper_status NOT IN ('draft', 'revision_required')
            OR EXISTS (
                SELECT 1
                  FROM exam_sessions AS es
                 WHERE es.paper_version_id = v_paper_version_id
            )
        ) THEN
            RAISE EXCEPTION 'Paper questions can only change while the version is draft or revision-required'
                USING ERRCODE = '55000';
        END IF;

        IF NOT FOUND AND TG_OP = 'DELETE' THEN
            RETURN OLD;
        END IF;
    END IF;

    IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
        IF TG_OP = 'UPDATE'
           AND NEW.paper_version_id <> OLD.paper_version_id THEN
            RAISE EXCEPTION 'A paper question cannot be moved between paper versions'
                USING ERRCODE = '55000';
        END IF;

        SELECT pv.status
          INTO v_paper_status
          FROM paper_versions AS pv
         WHERE pv.id = NEW.paper_version_id
         FOR NO KEY UPDATE;

        IF FOUND AND (
            v_paper_status NOT IN ('draft', 'revision_required')
            OR EXISTS (
                SELECT 1
                  FROM exam_sessions AS es
                 WHERE es.paper_version_id = NEW.paper_version_id
            )
        ) THEN
            RAISE EXCEPTION 'Paper questions can only change while the version is draft or revision-required'
                USING ERRCODE = '55000';
        END IF;

        SELECT qv.status
          INTO v_question_status
          FROM question_versions AS qv
         WHERE qv.id = NEW.question_version_id
           AND qv.course_id = NEW.course_id
         FOR SHARE;

        IF NOT FOUND OR v_question_status <> 'approved' THEN
            RAISE EXCEPTION 'Paper questions must reference an approved question version'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER paper_questions_guard
    BEFORE INSERT OR UPDATE OR DELETE ON paper_questions
    FOR EACH ROW EXECUTE FUNCTION examguard_guard_paper_questions();

CREATE FUNCTION examguard_require_approved_paper_for_session()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_status text;
BEGIN
    SELECT pv.status
      INTO v_status
      FROM paper_versions AS pv
     WHERE pv.id = NEW.paper_version_id
     FOR SHARE;

    IF NOT FOUND OR v_status NOT IN ('approved', 'released') THEN
        RAISE EXCEPTION 'An exam session must reference an approved or released paper version'
            USING ERRCODE = '23514';
    END IF;

    IF NOT EXISTS (
        SELECT 1
          FROM paper_questions AS pq
         WHERE pq.paper_version_id = NEW.paper_version_id
    ) THEN
        RAISE EXCEPTION 'An exam session cannot use an empty paper version'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER exam_sessions_require_approved_paper
    BEFORE INSERT OR UPDATE OF paper_version_id ON exam_sessions
    FOR EACH ROW EXECUTE FUNCTION examguard_require_approved_paper_for_session();

CREATE FUNCTION examguard_validate_paper_version_status()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.status IN ('approved', 'released')
       AND NOT EXISTS (
           SELECT 1
             FROM paper_questions AS pq
            WHERE pq.paper_version_id = NEW.id
       ) THEN
        RAISE EXCEPTION 'A paper version must contain at least one question before approval or release'
            USING ERRCODE = '55000';
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NEW.status NOT IN ('approved', 'released')
           AND EXISTS (
               SELECT 1
                 FROM exam_sessions AS es
                WHERE es.paper_version_id = OLD.id
                  AND es.status <> 'cancelled'
           ) THEN
            RAISE EXCEPTION 'A paper used by a non-cancelled exam session must remain approved or released'
                USING ERRCODE = '55000';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER paper_versions_validate_status
    BEFORE INSERT OR UPDATE OF status ON paper_versions
    FOR EACH ROW EXECUTE FUNCTION examguard_validate_paper_version_status();

CREATE FUNCTION examguard_guard_paper_version_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF OLD.status NOT IN ('draft', 'revision_required')
       OR EXISTS (
           SELECT 1
             FROM exam_sessions AS es
            WHERE es.paper_version_id = OLD.id
       ) THEN
        RAISE EXCEPTION 'Only unused draft or revision-required paper versions may be deleted'
            USING ERRCODE = '55000';
    END IF;

    RETURN OLD;
END;
$$;

CREATE TRIGGER paper_versions_guard_delete
    BEFORE DELETE ON paper_versions
    FOR EACH ROW EXECUTE FUNCTION examguard_guard_paper_version_delete();

CREATE FUNCTION examguard_validate_grace_mark_moderation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_request_status text;
    v_requested_marks numeric(8, 2);
BEGIN
    IF NEW.grace_mark_request_id IS NULL THEN
        RETURN NEW;
    END IF;

    SELECT gmr.status, gmr.requested_adjustment
      INTO v_request_status, v_requested_marks
      FROM grace_mark_requests AS gmr
     WHERE gmr.id = NEW.grace_mark_request_id
       AND gmr.result_id = NEW.result_id
     FOR SHARE;

    IF NOT FOUND
       OR v_request_status NOT IN ('approved', 'applied')
       OR NEW.marks_adjustment <> v_requested_marks THEN
        RAISE EXCEPTION 'Grace-mark moderation must match an approved request and its requested amount'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER result_moderations_validate_grace_request
    BEFORE INSERT OR UPDATE OF grace_mark_request_id, result_id, decision,
        adjustment_type, marks_adjustment
    ON result_moderations
    FOR EACH ROW EXECUTE FUNCTION examguard_validate_grace_mark_moderation();

CREATE FUNCTION examguard_validate_grace_mark_application()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.status = 'applied'
       AND NOT EXISTS (
           SELECT 1
             FROM result_moderations AS rm
            WHERE rm.grace_mark_request_id = NEW.id
              AND rm.result_id = NEW.result_id
              AND rm.decision = 'approved'
              AND rm.adjustment_type = 'grace_marks'
       ) THEN
        RAISE EXCEPTION 'A grace-mark request requires an approved moderation record before application'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER grace_mark_requests_validate_application
    BEFORE INSERT OR UPDATE OF status ON grace_mark_requests
    FOR EACH ROW EXECUTE FUNCTION examguard_validate_grace_mark_application();

-- Workflow and marks history rows are events, not mutable current-state rows.
CREATE FUNCTION examguard_prevent_history_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'History and moderation records cannot be updated or deleted'
        USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER question_mark_history_append_only
    BEFORE UPDATE OR DELETE ON question_mark_history
    FOR EACH ROW EXECUTE FUNCTION examguard_prevent_history_mutation();
CREATE TRIGGER paper_moderation_reviews_append_only
    BEFORE UPDATE OR DELETE ON paper_moderation_reviews
    FOR EACH ROW EXECUTE FUNCTION examguard_prevent_history_mutation();
CREATE TRIGGER paper_status_history_append_only
    BEFORE UPDATE OR DELETE ON paper_status_history
    FOR EACH ROW EXECUTE FUNCTION examguard_prevent_history_mutation();
CREATE TRIGGER exam_session_history_append_only
    BEFORE UPDATE OR DELETE ON exam_session_history
    FOR EACH ROW EXECUTE FUNCTION examguard_prevent_history_mutation();
CREATE TRIGGER result_moderations_append_only
    BEFORE UPDATE OR DELETE ON result_moderations
    FOR EACH ROW EXECUTE FUNCTION examguard_prevent_history_mutation();
CREATE TRIGGER result_status_history_append_only
    BEFORE UPDATE OR DELETE ON result_status_history
    FOR EACH ROW EXECUTE FUNCTION examguard_prevent_history_mutation();
CREATE TRIGGER rechecking_status_history_append_only
    BEFORE UPDATE OR DELETE ON rechecking_status_history
    FOR EACH ROW EXECUTE FUNCTION examguard_prevent_history_mutation();
CREATE TRIGGER grace_mark_status_history_append_only
    BEFORE UPDATE OR DELETE ON grace_mark_status_history
    FOR EACH ROW EXECUTE FUNCTION examguard_prevent_history_mutation();

-- Audit entries are append-only for ordinary application operations. Database
-- owners/superusers can still alter triggers and must be tightly controlled.
CREATE FUNCTION examguard_prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'Audit log entries cannot be updated or deleted'
        USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER audit_logs_append_only
    BEFORE UPDATE OR DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION examguard_prevent_audit_log_mutation();

CREATE TRIGGER audit_logs_prevent_truncate
    BEFORE TRUNCATE ON audit_logs
    FOR EACH STATEMENT EXECUTE FUNCTION examguard_prevent_audit_log_mutation();

COMMIT;
