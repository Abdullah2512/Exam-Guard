# ExamGuard

ExamGuard is a web-based examination management system for a university. It covers the whole process: courses and enrollment, question bank, exam papers, scheduling, seating, invigilation, marks and published results.

Web Engineering project, Group 2: Abdullah Khan, Arisha Tariq and M Usman.

## Roles

| Role | Main work |
|---|---|
| Administrator | Users, roles, academic records and audit logs |
| Exam Coordinator | Exam schedule, rooms, seating, invigilators, releasing papers and publishing results |
| Instructor | Questions, papers and marks for assigned courses |
| Moderator | Reviews questions, papers, results and rechecking requests |
| Invigilator | Assigned duties, attendance and incidents |
| Student | Own courses, exams, seat, results and rechecking requests |

Exams are written on paper. Students see their schedule, seat and results in the app, but not the exam paper.

## Technology

- **Frontend:** React, Vite, JavaScript, Tailwind CSS
- **Backend:** Node.js, Express, JWT, bcrypt
- **Database:** PostgreSQL on Neon

## Setup

The commands are for Windows PowerShell.

### 1. Install what you need

- [Node.js](https://nodejs.org) version 24
- [Git](https://git-scm.com)
- A free [Neon](https://neon.tech) account

### 2. Download the project

```powershell
git clone https://github.com/Abdullah2512/Exam-Guard.git
cd Exam-Guard
```

### 3. Create the database

1. Create a new project in Neon.
2. Open its **SQL Editor**, paste everything from `database/schema.sql` and run it. Run it only once, on an empty database.
3. Copy the connection string from the Neon dashboard for the next step.

### 4. Start the backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

The last command prints a random secret. Open `backend/.env`, then:

- set `DATABASE_URL` to your Neon connection string
- set `JWT_SECRET` to the random secret

Start the server and leave this terminal open:

```powershell
npm run dev
```

It should print `ExamGuard server running on port 5000`.

### 5. Start the frontend

Open a second terminal in the project folder:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The frontend uses the backend on port 5000 by default, so it needs no settings file.

### 6. Create the first administrator

A new database has no users. Open a third terminal and register an account. The password needs at least 8 characters, with an uppercase letter, a lowercase letter, a number and a symbol.

```powershell
$pw = Read-Host "Choose a password"
$body = @{ email = 'admin@examguard.test'; password = $pw; givenName = 'System'; familyName = 'Admin' } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/v1/auth/register -ContentType 'application/json' -Body $body
```

New accounts are students. Make this one an administrator by running this in the Neon SQL Editor:

```sql
UPDATE user_roles
SET role_id = (SELECT id FROM roles WHERE role_key = 'administrator')
WHERE user_id = (SELECT id FROM users WHERE email = 'admin@examguard.test');
```

Sign in at http://localhost:5173 and create the other users in **User Management**.

## Try one full exam

Use a different account for each role, because nobody can approve their own work.

1. **Administrator:** create a department, program, course, term, section and course offering. Give the instructor and student their profiles, assign the instructor and enroll the student.
2. **Instructor:** create questions and submit them. **Moderator:** approve them.
3. **Instructor:** build a paper and submit it. **Moderator:** approve it.
4. **Coordinator:** release the paper, add a room with seats, schedule the exam, assign the room and invigilator, and allocate seats.
5. **Invigilator:** confirm the duty and mark attendance.
6. **Coordinator:** start the exam, then complete it.
7. **Instructor:** enter marks and submit the result. **Moderator:** approve it.
8. **Coordinator:** publish the result. **Student:** view it in My Results.

## Checks

| Folder | Command | What it does |
|---|---|---|
| `backend` | `npm test` | Unit tests |
| `backend` | `npm run test:integration` | API tests. They write to the database in `.env`, so use a separate test database. |
| `frontend` | `npm run lint` | Checks the code style |
| `frontend` | `npm run build` | Makes the production build in `dist` |

## Deployment

**Backend (Railway)**

- Root directory: `backend`
- Start command: `npm start`
- Variables: `DATABASE_URL`, `JWT_SECRET`, `NODE_ENV=production`, and `CORS_ORIGIN` set to the frontend address, with no slash at the end

**Frontend (Netlify)**

- Base directory: `frontend`
- Build command: `npm run build`
- Publish directory: `frontend/dist`
- Variable: `VITE_API_BASE_URL` set to the backend address followed by `/api/v1`, for example `https://your-backend.up.railway.app/api/v1`

Redeploy the frontend after changing its variable, because the address is built into the app.

## Common problems

| Problem | Fix |
|---|---|
| "Route not found: POST /auth/login" | `/api/v1` is missing from the end of `VITE_API_BASE_URL` |
| The app can't reach the server | Check that the backend is running on port 5000 |
| Sign-in is blocked by CORS | Set `CORS_ORIGIN` to the exact frontend address and restart the backend |
| "Authentication service is not configured properly" | `JWT_SECRET` is missing from `backend/.env` |
| Too many sign-in attempts | Wait 15 minutes, or restart the local backend |

## Project folders

```text
backend/    Express API, business rules and tests
database/   schema.sql, the full database structure
frontend/   React application
```
