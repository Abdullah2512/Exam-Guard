# ExamGuard frontend

The React application for ExamGuard. Setup steps for the whole project are in the [main README](../README.md).

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app at http://localhost:5173 |
| `npm run lint` | Checks the code style |
| `npm run build` | Makes the production build in `dist` |

The API address comes from `VITE_API_BASE_URL`. In development it defaults to `http://localhost:5000/api/v1`. To change it, copy `.env.example` to `.env.local`.
