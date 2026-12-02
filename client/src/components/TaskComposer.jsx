import { useState } from 'react';
import { PlusIcon } from './Icons.jsx';

const TITLE_LIMIT = 140;

export default function TaskComposer({ onAdd, inputRef }) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('medium');
  const [dueDate, setDueDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    const cleanTitle = title.trim();

    if (!cleanTitle) {
      setError('Type a title for the task first.');
      inputRef.current?.focus();
      return;
    }

    setBusy(true);
    setError('');
    try {
      await onAdd({ title: cleanTitle, priority, dueDate: dueDate || null });
      setTitle('');
      setDueDate('');
      setPriority('medium');
      inputRef.current?.focus();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const remaining = TITLE_LIMIT - title.length;

  return (
    <form className="composer-wrap" onSubmit={handleSubmit} noValidate>
      <div className={`composer ${error ? 'has-error' : ''}`}>
        <PlusIcon className="composer-icon" />
        <label htmlFor="new-task" className="sr-only">
          New task title
        </label>
        <input
          id="new-task"
          ref={inputRef}
          className="composer-input"
          type="text"
          placeholder="Add a task, then press Enter"
          value={title}
          maxLength={TITLE_LIMIT}
          autoComplete="off"
          onChange={(e) => {
            setTitle(e.target.value);
            if (error) setError('');
          }}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? 'new-task-error' : undefined}
        />
        {remaining <= 20 && (
          <span className={`char-count ${remaining <= 5 ? 'is-low' : ''}`} aria-live="polite">
            {remaining}
          </span>
        )}

        <div className="composer-controls">
          <label className="chip-select">
            <span className="sr-only">Priority</span>
            <span className={`dot dot-${priority}`} aria-hidden="true" />
            <select value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </label>

          <label className="chip-date">
            <span className="sr-only">Due date</span>
            <input
              type="date"
              className={dueDate ? '' : 'is-empty'}
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </label>

          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
            {busy ? <span className="spinner" aria-hidden="true" /> : null}
            Add task
          </button>
        </div>
      </div>

      {error && (
        <p className="composer-error" id="new-task-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
