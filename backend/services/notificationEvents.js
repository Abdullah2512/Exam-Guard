const pool = require('../config/db');

/**
 * Notifications that other services send by themselves, inside the transaction
 * of the change they describe. Messages never hold marks, questions or answers.
 */
const RECIPIENT_QUERIES = {
  students: `SELECT e.student_user_id AS user_id
               FROM exam_sessions es
               JOIN enrollments e ON e.course_offering_id = es.course_offering_id
              WHERE es.id = $1 AND e.status = 'enrolled'`,
  instructors: `SELECT ci.instructor_user_id AS user_id
                  FROM exam_sessions es
                  JOIN course_offering_instructors ci ON ci.course_offering_id = es.course_offering_id
                 WHERE es.id = $1`,
  invigilators: `SELECT invigilator_user_id AS user_id
                   FROM invigilator_assignments
                  WHERE exam_session_id = $1 AND assignment_status <> 'cancelled'`,
};

/** Tells each recipient once, except the person who made the change. */
const notifyUsers = async (
  { actorUserId, recipientUserIds, notificationType, title, message, referenceType, referenceId },
  client = pool
) => {
  const recipients = [...new Set(recipientUserIds)].filter((id) => id && id !== actorUserId);
  if (recipients.length === 0) return;
  await client.query(
    `INSERT INTO notifications (
        recipient_user_id, notification_type, title, message, reference_type, reference_id
     )
     SELECT recipient, $2, $3, $4, $5, $6
       FROM unnest($1::uuid[]) AS recipient`,
    [recipients, notificationType, title, message, referenceType, referenceId]
  );
};

/** `audiences` are keys of RECIPIENT_QUERIES. */
const notifySession = async ({ sessionId, audiences, ...notification }, client = pool) => {
  const recipientUserIds = [];
  for (const audience of audiences) {
    const res = await client.query(RECIPIENT_QUERIES[audience], [sessionId]);
    recipientUserIds.push(...res.rows.map((row) => row.user_id));
  }
  await notifyUsers(
    { ...notification, recipientUserIds, referenceType: 'exam_session', referenceId: sessionId },
    client
  );
};

/** Active users with a role, for work that anyone in that role can pick up. */
const notifyRole = async ({ roleKey, ...notification }, client = pool) => {
  const res = await client.query(
    `SELECT u.id
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id
      WHERE r.role_key = $1 AND u.account_status = 'active'`,
    [roleKey]
  );
  await notifyUsers({ ...notification, recipientUserIds: res.rows.map((row) => row.id) }, client);
};

module.exports = { notifyUsers, notifySession, notifyRole };
