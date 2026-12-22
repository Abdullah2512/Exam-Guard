const express = require('express');
const cors = require('cors');
const pool = require('./config/db');
const { securityHeaders } = require('./middleware/securityHeaders');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const roleRoutes = require('./routes/roleRoutes');
const academicRoutes = require('./routes/academicRoutes');
const { questionBankRouter, paperRouter } = require('./routes/questionBankRoutes');
const { roomRouter, examSessionRouter, incidentRouter } = require('./routes/examOpsRoutes');
const { gradingRouter, resultRouter } = require('./routes/gradingRoutes');
const { notificationRouter, reportRouter, dashboardRouter, auditRouter } = require('./routes/systemRoutes');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

const buildCorsOptions = () => {
  const configured = process.env.CORS_ORIGIN;
  if (configured && configured.trim().length > 0) {
    const allowedOrigins = configured
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);

    return {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    };
  }

  return {
    origin: process.env.NODE_ENV === 'production' ? false : true,
    credentials: true,
  };
};

app.use(securityHeaders);
app.use(cors(buildCorsOptions()));
app.use(express.json({ limit: '100kb' }));

// Existing health endpoints preserved
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'ExamGuard API is running!',
  });
});

app.get('/api/health/db', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW() AS current_time');
    res.json({
      success: true,
      message: 'Neon PostgreSQL connected!',
      time: result.rows[0].current_time,
    });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({
      success: false,
      message: 'Database connection failed',
    });
  }
});

// Versioned API routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/roles', roleRoutes);
app.use('/api/v1/academics', academicRoutes);
app.use('/api/v1/question-bank', questionBankRouter);
app.use('/api/v1/papers', paperRouter);
app.use('/api/v1/rooms', roomRouter);
app.use('/api/v1/exam-sessions', examSessionRouter);
app.use('/api/v1/incidents', incidentRouter);
app.use('/api/v1/grading', gradingRouter);
app.use('/api/v1/results', resultRouter);
app.use('/api/v1/notifications', notificationRouter);
app.use('/api/v1/reports', reportRouter);
app.use('/api/v1/dashboards', dashboardRouter);
app.use('/api/v1/audit-logs', auditRouter);

// 404 & centralized error handler
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
