// Tolerate small mistakes in VITE_API_URL: stray spaces, a trailing slash,
// or a missing /api at the end.
const rawUrl = (import.meta.env.VITE_API_URL || '/api').trim().replace(/\/+$/, '');
const BASE_URL = rawUrl.endsWith('/api') ? rawUrl : `${rawUrl}/api`;

const TOKEN_KEY = 'dayplan.token';
const USER_KEY = 'dayplan.user';

let handleUnauthorized = () => {};

// App.jsx registers a callback here so any 401 from a protected
// route sends the user back to the sign in page.
export function onUnauthorized(callback) {
  handleUnauthorized = callback;
}

export const session = {
  load() {
    const token = localStorage.getItem(TOKEN_KEY);
    try {
      const user = JSON.parse(localStorage.getItem(USER_KEY));
      return { token, user };
    } catch {
      return { token: null, user: null };
    }
  },
  save(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

// Reads the exp claim from the JWT payload. This is only used to skip
// a pointless request with an old token; the server still verifies it.
export function isTokenExpired(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(payload));
    return exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const token = localStorage.getItem(TOKEN_KEY);
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(BASE_URL + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Check your connection and try again.");
  }

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && auth) handleUnauthorized();
    const error = new Error(data?.message || `Request failed (${res.status}).`);
    error.status = res.status;
    throw error;
  }

  return data;
}

export const api = {
  register: (details) => request('/auth/register', { method: 'POST', body: details, auth: false }),
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials, auth: false }),

  getTasks: (params) => request(`/tasks?${new URLSearchParams(params)}`),
  getStats: (today) => request(`/tasks/stats?today=${today}`),
  createTask: (task) => request('/tasks', { method: 'POST', body: task }),
  updateTask: (id, changes) => request(`/tasks/${id}`, { method: 'PUT', body: changes }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
};
