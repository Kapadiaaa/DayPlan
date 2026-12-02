# Dayplan: Workday Task Manager

A full-stack task manager for planning the workday. Each user has a private task list with priorities, due dates and notes, plus filters, search, sorting and a progress summary.

Built with MongoDB, Express, React and Node.js.

## Features

- Sign up and sign in with email and password (JWT, valid for 7 days)
- Add tasks from a single row, with priority and an optional due date
- Edit tasks inline (title, notes, priority, due date), mark done, delete with undo
- Sidebar views with live counts: All tasks, Open, Due today, Overdue, Completed
- Search across titles and notes, filter by priority, sort by newest, due date or priority
- Greeting, open and high-priority counts, and a progress bar
- Overdue tasks marked in red
- Works on phones, with keyboard support (`N` new task, `/` search, `Esc` cancel edit)

## Tech stack

| Layer    | Technology                                      |
| -------- | ----------------------------------------------- |
| Frontend | React 18, Vite, plain CSS                       |
| Backend  | Node.js 18+, Express 5                          |
| Database | MongoDB with Mongoose                           |
| Auth     | JSON Web Tokens, bcrypt password hashing        |
| Hosting  | Vercel (client), Render (API), MongoDB Atlas    |

## Project structure

```
todo/
├── server/
│   ├── models/          User.js, Task.js
│   ├── routes/          auth.js, tasks.js
│   ├── middleware/      auth.js (checks the JWT)
│   ├── server.js        app setup, CORS, error handling, DB connection
│   └── .env.example
├── client/
│   ├── src/
│   │   ├── pages/       Auth.jsx, Tasks.jsx
│   │   ├── components/  TaskItem, TaskComposer, Toast, Icons
│   │   ├── utils/       dates.js
│   │   ├── api.js       fetch wrapper and session storage
│   │   ├── App.jsx      switches between sign in and the task screen
│   │   ├── main.jsx
│   │   └── styles.css
│   └── vite.config.js   dev proxy from /api to the local server
└── README.md
```

## Running locally

You need Node.js 18 or newer and either a local MongoDB server or a MongoDB Atlas connection string.

**1. Start the API**

```bash
cd server
npm install
cp .env.example .env      # on Windows: copy .env.example .env
npm run dev
```

Fill in `.env` before starting (see below). You should see `MongoDB connected` in the terminal.

**2. Start the client** (in a second terminal)

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173 and create an account. In development the Vite server forwards `/api` requests to `http://localhost:5000`, so the client needs no environment variables.

## Environment variables

**server/.env**

| Variable     | Example                               | Purpose                          |
| ------------ | ------------------------------------- | -------------------------------- |
| `PORT`       | `5000`                                | Port the API listens on          |
| `MONGO_URI`  | `mongodb://127.0.0.1:27017/todo-app`  | Database connection string       |
| `JWT_SECRET` | a long random string                  | Signs login tokens               |
| `CLIENT_URL` | `http://localhost:5173`               | Allowed frontend origin for CORS (comma-separate several) |

One way to generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

**client (production only)**

| Variable       | Example                              |
| -------------- | ------------------------------------ |
| `VITE_API_URL` | `https://your-api.onrender.com/api`  |

`.env` files are listed in `.gitignore` and must never be committed.

## API

All `/api/tasks` routes need an `Authorization: Bearer <token>` header.

| Method | Route                  | Description |
| ------ | ---------------------- | ----------- |
| POST   | `/api/auth/register`   | Create an account. Body: `name`, `email`, `password` |
| POST   | `/api/auth/login`      | Sign in. Body: `email`, `password`. Returns `token` and `user` |
| GET    | `/api/tasks`           | List tasks. Query: `filter` (all, open, today, overdue, completed), `priority`, `search`, `sort` (newest, due, priority), `today` (YYYY-MM-DD) |
| GET    | `/api/tasks/stats`     | Counts: total, open, completed, today, overdue, highPriority |
| POST   | `/api/tasks`           | Create a task. Body: `title`, `notes`, `priority`, `dueDate`, `completed` |
| PUT    | `/api/tasks/:id`       | Update any of the fields above |
| DELETE | `/api/tasks/:id`       | Delete a task |
| GET    | `/api/health`          | Health check |

Errors come back as `{ "message": "..." }` with these status codes:

- `400` invalid input
- `401` missing or expired token, or wrong credentials
- `404` task not found, or it belongs to someone else
- `409` email already registered
- `500` unexpected server error

The client sends its local date as `today` so that "Due today" and "Overdue" follow the user's timezone rather than the server's. Due dates are stored as `YYYY-MM-DD` strings for the same reason.

## How it works

**Login.** The form posts to `/api/auth/login`. The server finds the user, compares the password with the bcrypt hash and returns a signed JWT. The client keeps the token in `localStorage` and `api.js` adds it to every request. `middleware/auth.js` verifies it and sets `req.userId`. If any request returns `401`, the client clears the session and shows the sign in page.

**Privacy between users.** Every task query includes `owner: req.userId`, including updates and deletes, so a user can't read or change another user's tasks even with a valid task id.

**Filters and search.** `routes/tasks.js` builds one MongoDB query from the request: the view sets `completed` and `dueDate` conditions, priority adds an exact match, and search adds a case-insensitive regex on `title` or `notes` (special characters are escaped). Sorting runs in an aggregation pipeline so priority can be ordered high, medium, low and tasks without a due date go last.

## Deployment

**1. Database (MongoDB Atlas)**
- Create a free M0 cluster.
- Add a database user under Database Access.
- Under Network Access, allow `0.0.0.0/0` (Render's free tier has no fixed IP).
- Copy the connection string and add a database name, e.g. `.../todo-app?retryWrites=true&w=majority`.

**2. API (Render)**
- Push the repository to GitHub.
- New Web Service, root directory `server`.
- Build command `npm install`, start command `npm start`.
- Environment variables: `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` (set to `http://localhost:5173` for now).
- After deploying, check `https://<your-service>.onrender.com/api/health`.

**3. Frontend (Vercel)**
- Import the repository, root directory `client`, framework preset Vite.
- Environment variable `VITE_API_URL` = `https://<your-service>.onrender.com/api`.
- Deploy.

**4. Connect them**
- On Render, set `CLIENT_URL` to the Vercel address (no trailing slash) and redeploy.
- Open the live site and create an account.

The free Render plan sleeps after inactivity, so the first request can take around 30 seconds. The sign in page shows a message when this happens.

## Possible next steps

- Categories or tags
- Reminders by email
- Sharing tasks with teammates
- Drag and drop ordering
- Dark theme
