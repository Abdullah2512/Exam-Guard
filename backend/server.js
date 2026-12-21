
const express = require('express');
const cors = require('cors');
require('dotenv').config();
const pool = require('./config/db');
const app = express();

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'ExamGuard API is running!'
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`ExamGuard server running on port ${PORT}`);
});

app.get('/api/health/db', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT NOW() AS current_time'
    );

    res.json({
      success: true,
      message: 'Neon PostgreSQL connected!',
      time: result.rows[0].current_time
    });
  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      success: false,
      message: 'Database connection failed'
    });
  }
});

app.listen(PORT, () => {
  console.log(`ExamGuard server running on port ${PORT}`);
});
