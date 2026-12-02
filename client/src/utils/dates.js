const DAY_MS = 24 * 60 * 60 * 1000;

export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Today's date in the user's own timezone, e.g. "2026-12-02".
export function todayISO() {
  return toISODate(new Date());
}

function parseISODate(value) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// Turns a due date into a short label and a state used for styling:
// 'overdue', 'today', 'soon' or ''.
export function describeDue(dueDate, today) {
  if (!dueDate) return null;

  const due = parseISODate(dueDate);
  const diff = Math.round((due - parseISODate(today)) / DAY_MS);
  const sameYear = dueDate.slice(0, 4) === today.slice(0, 4);
  const short = due.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });

  if (diff === 0) return { label: 'Today', state: 'today' };
  if (diff === 1) return { label: 'Tomorrow', state: 'soon' };
  if (diff === -1) return { label: 'Yesterday', state: 'overdue' };
  if (diff < 0) return { label: short, state: 'overdue' };
  if (diff < 7) return { label: due.toLocaleDateString(undefined, { weekday: 'long' }), state: '' };
  return { label: short, state: '' };
}

export function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
