import { useEffect, useRef, useState } from 'react';
import { describeDue } from '../utils/dates.js';
import { CalendarIcon, CheckIcon, NotesIcon, PencilIcon, TrashIcon } from './Icons.jsx';

const PRIORITY_LABELS = { high: 'High', medium: 'Medium', low: 'Low' };

function TaskEditor({ task, onSave, onCancel }) {
  const [draft, setDraft] = useState({
    title: task.title,
    notes: task.notes || '',
    priority: task.priority,
    dueDate: task.dueDate || '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const titleRef = useRef(null);

  useEffect(() => {
    titleRef.current?.focus();
    titleRef.current?.select();
  }, []);

  const update = (key) => (event) => {
    setDraft((current) => ({ ...current, [key]: event.target.value }));
    if (error) setError('');
  };

  async function submit(event) {
    event?.preventDefault();
    const title = draft.title.trim();
    if (!title) {
      setError('The title cannot be empty.');
      titleRef.current?.focus();
      return;
    }

    setBusy(true);
    try {
      await onSave({
        title,
        notes: draft.notes.trim(),
        priority: draft.priority,
        dueDate: draft.dueDate || null,
      });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onCancel();
    } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      submit(event);
    }
  }

  const id = task._id;

  return (
    <form className="editor" onSubmit={submit} onKeyDown={handleKeyDown} noValidate>
      <label htmlFor={`title-${id}`} className="sr-only">
        Title
      </label>
      <input
        id={`title-${id}`}
        ref={titleRef}
        className="input editor-title"
        value={draft.title}
        maxLength={140}
        onChange={update('title')}
        aria-invalid={error ? 'true' : undefined}
      />

      <label htmlFor={`notes-${id}`} className="sr-only">
        Notes
      </label>
      <textarea
        id={`notes-${id}`}
        className="input textarea"
        placeholder="Add notes"
        rows={2}
        value={draft.notes}
        onChange={update('notes')}
      />

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      <div className="editor-row">
        <label className="chip-select">
          <span className="sr-only">Priority</span>
          <span className={`dot dot-${draft.priority}`} aria-hidden="true" />
          <select value={draft.priority} onChange={update('priority')}>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>

        <label className="chip-date">
          <span className="sr-only">Due date</span>
          <input
            type="date"
            className={draft.dueDate ? '' : 'is-empty'}
            value={draft.dueDate}
            onChange={update('dueDate')}
          />
        </label>

        <span className="editor-hint">Esc to cancel</span>

        <div className="editor-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}
            Save
          </button>
        </div>
      </div>
    </form>
  );
}

export default function TaskItem({ task, today, index, onToggle, onSave, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const editButtonRef = useRef(null);

  const due = describeDue(task.dueDate, today);
  const overdue = !task.completed && due?.state === 'overdue';

  function closeEditor() {
    setEditing(false);
    requestAnimationFrame(() => editButtonRef.current?.focus());
  }

  async function handleSave(changes) {
    await onSave(task._id, changes);
    setEditing(false);
  }

  function handleDelete() {
    setLeaving(true);
    // Let the fade-out finish before the row is removed.
    setTimeout(() => onDelete(task), 180);
  }

  if (editing) {
    return (
      <li className="task is-editing">
        <TaskEditor task={task} onSave={handleSave} onCancel={closeEditor} />
      </li>
    );
  }

  const classes = ['task', task.completed && 'is-done', overdue && 'is-overdue', leaving && 'is-leaving']
    .filter(Boolean)
    .join(' ');

  return (
    <li className={classes} style={{ '--i': Math.min(index, 10) }}>
      <button
        type="button"
        className="check"
        role="checkbox"
        aria-checked={task.completed}
        aria-label={`Mark "${task.title}" as ${task.completed ? 'not done' : 'done'}`}
        onClick={() => onToggle(task)}
      >
        <CheckIcon size={12} />
      </button>

      <div className="task-body" onDoubleClick={() => setEditing(true)}>
        <p className="task-title">{task.title}</p>
        {task.notes && <p className="task-notes">{task.notes}</p>}

        <div className="task-meta">
          <span className={`meta-item priority priority-${task.priority}`}>
            <span className={`dot dot-${task.priority}`} aria-hidden="true" />
            {PRIORITY_LABELS[task.priority]}
          </span>

          {due && (
            <span className={`meta-item due ${overdue ? 'is-overdue' : ''} ${due.state === 'today' && !task.completed ? 'is-today' : ''}`}>
              <CalendarIcon size={13} />
              {overdue ? `Overdue · ${due.label}` : due.label}
            </span>
          )}

          {task.notes && (
            <span className="meta-item meta-subtle" title="Has notes">
              <NotesIcon size={13} />
              <span className="sr-only">Has notes</span>
            </span>
          )}
        </div>
      </div>

      <div className="task-actions">
        <button
          type="button"
          ref={editButtonRef}
          className="icon-btn"
          onClick={() => setEditing(true)}
          aria-label={`Edit "${task.title}"`}
          title="Edit"
        >
          <PencilIcon size={16} />
        </button>
        <button
          type="button"
          className="icon-btn danger"
          onClick={handleDelete}
          aria-label={`Delete "${task.title}"`}
          title="Delete"
        >
          <TrashIcon size={16} />
        </button>
      </div>
    </li>
  );
}
