import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { greeting, todayISO } from '../utils/dates.js';
import TaskComposer from '../components/TaskComposer.jsx';
import TaskItem from '../components/TaskItem.jsx';
import Toast from '../components/Toast.jsx';
import {
  AlertIcon,
  CheckCircleIcon,
  CircleIcon,
  ClockAlertIcon,
  InboxIcon,
  LogOutIcon,
  LogoMark,
  SearchIcon,
  SunIcon,
  XIcon,
} from '../components/Icons.jsx';

const FILTERS = [
  { id: 'all', label: 'All tasks', countKey: 'total', Icon: InboxIcon },
  { id: 'open', label: 'Open', countKey: 'open', Icon: CircleIcon },
  { id: 'today', label: 'Due today', countKey: 'today', Icon: SunIcon },
  { id: 'overdue', label: 'Overdue', countKey: 'overdue', Icon: ClockAlertIcon },
  { id: 'completed', label: 'Completed', countKey: 'completed', Icon: CheckCircleIcon },
];

const PRIORITY_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
];

const SORT_OPTIONS = [
  { id: 'newest', label: 'Newest first' },
  { id: 'due', label: 'Due date' },
  { id: 'priority', label: 'Priority' },
];

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function initials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

function SummaryText({ stats }) {
  if (!stats) return <p className="summary-text">&nbsp;</p>;

  if (stats.total === 0) {
    return <p className="summary-text">Your list is empty. Add a task below to start planning your day.</p>;
  }
  if (stats.open === 0) {
    return <p className="summary-text">Every task is done. Nice work.</p>;
  }

  const high = stats.highPriority;
  return (
    <p className="summary-text">
      You have <strong>{plural(stats.open, 'open task')}</strong>
      {high === 0 ? ', none of them high priority.' : (
        <>
          , and <strong className="text-high">{high}</strong> of them {high === 1 ? 'is' : 'are'} high priority.
        </>
      )}
    </p>
  );
}

function SkeletonList() {
  return (
    <ul className="task-list" aria-hidden="true">
      {[70, 45, 60, 35].map((width, i) => (
        <li key={i} className="skeleton-row">
          <span className="skel skel-check" />
          <span className="skel-lines">
            <span className="skel" style={{ width: `${width}%` }} />
            <span className="skel skel-small" />
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function Tasks({ user, onSignOut }) {
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState(null);
  const [filter, setFilter] = useState('all');
  const [priority, setPriority] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState(null);

  const composerRef = useRef(null);
  const searchRef = useRef(null);
  const latestRequest = useRef(0);

  const today = todayISO();
  const firstName = user.name.trim().split(/\s+/)[0];
  const activeFilter = FILTERS.find((f) => f.id === filter);

  const showToast = useCallback((message, options = {}) => {
    setToast({ id: Date.now(), message, ...options });
  }, []);
  const dismissToast = useCallback(() => setToast(null), []);

  // Wait until the user stops typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadTasks = useCallback(async () => {
    const params = { filter, sort: sortBy, today: todayISO() };
    if (priority !== 'all') params.priority = priority;
    if (search) params.search = search;

    // If the user changes filters quickly, only the newest response is used.
    const requestId = ++latestRequest.current;
    setFetching(true);
    try {
      const data = await api.getTasks(params);
      if (requestId !== latestRequest.current) return;
      setTasks(data);
      setLoadError('');
    } catch (err) {
      if (requestId === latestRequest.current && err.status !== 401) setLoadError(err.message);
    } finally {
      if (requestId === latestRequest.current) {
        setLoading(false);
        setFetching(false);
      }
    }
  }, [filter, priority, sortBy, search]);

  const loadStats = useCallback(async () => {
    try {
      setStats(await api.getStats(todayISO()));
    } catch {
      // The list shows its own error; the counts just keep their last value.
    }
  }, []);

  const refresh = useCallback(() => Promise.all([loadTasks(), loadStats()]), [loadTasks, loadStats]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // Keyboard shortcuts: "n" for a new task, "/" for search.
  useEffect(() => {
    function handleKey(event) {
      const tag = event.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target.isContentEditable) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === 'n') {
        event.preventDefault();
        composerRef.current?.focus();
      } else if (event.key === '/') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  async function handleAdd(task) {
    await api.createTask(task);
    await refresh();
    showToast('Task added');
  }

  async function handleToggle(task) {
    const completed = !task.completed;
    // Update the row straight away so the click feels instant.
    setTasks((current) => current.map((t) => (t._id === task._id ? { ...t, completed } : t)));
    setStats((current) =>
      current && {
        ...current,
        completed: current.completed + (completed ? 1 : -1),
        open: current.open + (completed ? -1 : 1),
      }
    );

    try {
      await api.updateTask(task._id, { completed });
      if (completed) showToast('Marked as done');
    } catch (err) {
      if (err.status !== 401) showToast(err.message, { tone: 'error' });
    } finally {
      refresh();
    }
  }

  async function handleSave(id, changes) {
    await api.updateTask(id, changes);
    await refresh();
    showToast('Changes saved');
  }

  async function handleDelete(task) {
    setTasks((current) => current.filter((t) => t._id !== task._id));
    try {
      await api.deleteTask(task._id);
      loadStats();
      showToast('Task deleted', {
        action: {
          label: 'Undo',
          run: async () => {
            const { title, notes, priority, dueDate, completed } = task;
            try {
              await api.createTask({ title, notes, priority, dueDate, completed });
              refresh();
            } catch (err) {
              showToast(err.message, { tone: 'error' });
            }
          },
        },
      });
    } catch (err) {
      refresh();
      if (err.status !== 401) showToast(err.message, { tone: 'error' });
    }
  }

  function clearSearchAndPriority() {
    setSearchInput('');
    setSearch('');
    setPriority('all');
  }

  function emptyState() {
    if (search || priority !== 'all') {
      return {
        Icon: SearchIcon,
        title: 'No matching tasks',
        text: search
          ? `Nothing in "${activeFilter.label}" matches "${search}". Try another word or clear the filters.`
          : `There are no ${priority} priority tasks in "${activeFilter.label}".`,
        action: { label: 'Clear filters', run: clearSearchAndPriority },
      };
    }

    const addAction = { label: 'Add a task', run: () => composerRef.current?.focus() };

    switch (filter) {
      case 'open':
        return stats?.total
          ? { Icon: CheckCircleIcon, title: 'All caught up', text: 'Every task on your list is complete.' }
          : { Icon: CircleIcon, title: 'No open tasks', text: 'Add a task above to get started.', action: addAction };
      case 'today':
        return { Icon: SunIcon, title: 'Nothing due today', text: "Give a task today's date and it will show up here." };
      case 'overdue':
        return { Icon: CheckCircleIcon, title: 'Nothing overdue', text: "You're on top of your deadlines." };
      case 'completed':
        return { Icon: CheckCircleIcon, title: 'No completed tasks yet', text: 'Tick off a task and it will move here.' };
      default:
        return {
          Icon: InboxIcon,
          title: 'Your list is empty',
          text: 'Add your first task in the field above. Press N at any time to jump there.',
          action: addAction,
        };
    }
  }

  const percent = stats?.total ? Math.round((stats.completed / stats.total) * 100) : 0;
  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  function renderList() {
    if (loading) return <SkeletonList />;

    if (loadError) {
      return (
        <div className="empty" role="alert">
          <div className="empty-icon is-error">
            <AlertIcon size={22} />
          </div>
          <h3>Couldn't load your tasks</h3>
          <p>{loadError}</p>
          <button type="button" className="btn btn-ghost" onClick={refresh}>
            Try again
          </button>
        </div>
      );
    }

    if (tasks.length === 0) {
      const { Icon, title, text, action } = emptyState();
      return (
        <div className="empty">
          <div className="empty-icon">
            <Icon size={22} />
          </div>
          <h3>{title}</h3>
          <p>{text}</p>
          {action && (
            <button type="button" className="btn btn-ghost" onClick={action.run}>
              {action.label}
            </button>
          )}
        </div>
      );
    }

    return (
      <ul className="task-list">
        {tasks.map((task, index) => (
          <TaskItem
            key={task._id}
            task={task}
            today={today}
            index={index}
            onToggle={handleToggle}
            onSave={handleSave}
            onDelete={handleDelete}
          />
        ))}
      </ul>
    );
  }

  return (
    <div className="app">
      <a href="#task-panel" className="skip-link">
        Skip to tasks
      </a>

      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <LogoMark />
          </span>
          Dayplan
        </div>

        <nav className="nav-section" aria-label="Task filters">
          <p className="nav-label">Views</p>
          <ul className="nav">
            {FILTERS.map(({ id, label, countKey, Icon }) => {
              const count = stats?.[countKey];
              return (
                <li key={id}>
                  <button
                    type="button"
                    className={`nav-item ${filter === id ? 'is-active' : ''}`}
                    aria-current={filter === id ? 'page' : undefined}
                    onClick={() => setFilter(id)}
                  >
                    <Icon size={17} />
                    <span>{label}</span>
                    <span className={`nav-count ${id === 'overdue' && count > 0 ? 'is-alert' : ''}`}>
                      {count ?? '–'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="sidebar-foot">
          <span className="avatar" aria-hidden="true">
            {initials(user.name)}
          </span>
          <div className="user-meta">
            <p className="user-name">{user.name}</p>
            <p className="user-email">{user.email}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onSignOut} aria-label="Sign out" title="Sign out">
            <LogOutIcon size={17} />
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="main-inner">
          <header className="summary">
            <p className="summary-date">{dateLabel}</p>
            <h1>
              {greeting()}, {firstName}
            </h1>
            <SummaryText stats={stats} />

            <div className="progress-card">
              <div className="progress-top">
                <span className="progress-title">Progress</span>
                <span className="progress-value">{percent}%</span>
              </div>
              <div
                className="progress-track"
                role="progressbar"
                aria-label="Tasks completed"
                aria-valuemin={0}
                aria-valuemax={stats?.total || 0}
                aria-valuenow={stats?.completed || 0}
              >
                <span className="progress-fill" style={{ width: `${percent}%` }} />
              </div>
              <p className="progress-caption">
                {stats ? `${stats.completed} of ${plural(stats.total, 'task')} completed` : 'Loading…'}
              </p>
            </div>
          </header>

          <TaskComposer onAdd={handleAdd} inputRef={composerRef} />

          <div className="toolbar">
            <div className="search">
              <SearchIcon size={16} />
              <label htmlFor="task-search" className="sr-only">
                Search tasks
              </label>
              <input
                id="task-search"
                ref={searchRef}
                className="input"
                type="search"
                placeholder="Search titles and notes"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setSearchInput('')}
              />
              {searchInput ? (
                <button
                  type="button"
                  className="icon-btn search-clear"
                  onClick={() => {
                    setSearchInput('');
                    searchRef.current?.focus();
                  }}
                  aria-label="Clear search"
                >
                  <XIcon size={15} />
                </button>
              ) : (
                <kbd className="search-kbd" aria-hidden="true">
                  /
                </kbd>
              )}
            </div>

            <div className="segmented" role="group" aria-label="Filter by priority">
              {PRIORITY_OPTIONS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={priority === id}
                  onClick={() => setPriority(id)}
                >
                  {id !== 'all' && <span className={`dot dot-${id}`} aria-hidden="true" />}
                  {label}
                </button>
              ))}
            </div>

            <label className="sort">
              <span className="sort-label">Sort</span>
              <select className="select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                {SORT_OPTIONS.map(({ id, label }) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <section className="panel" id="task-panel" aria-labelledby="panel-title" tabIndex={-1}>
            <header className="panel-head">
              <h2 id="panel-title">{activeFilter.label}</h2>
              <span className="panel-meta">
                {fetching && !loading && <span className="spinner spinner-sm" aria-hidden="true" />}
                {!loading && !loadError && plural(tasks.length, 'task')}
              </span>
            </header>
            {renderList()}
          </section>

          <p className="shortcuts" aria-hidden="true">
            <kbd>N</kbd> new task <span>·</span> <kbd>/</kbd> search <span>·</span> double-click a task to edit
          </p>
        </div>
      </main>

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
