import { useState } from 'react';
import { api } from '../api.js';
import { AlertIcon, CheckIcon, EyeIcon, EyeOffIcon, LogoMark } from '../components/Icons.jsx';

const EMAIL_RE = /^\S+@\S+\.\S+$/;

const PREVIEW_TASKS = [
  { title: 'Review pull requests', priority: 'medium', due: 'Done', done: true },
  { title: 'Prepare Q4 budget summary', priority: 'high', due: 'Today' },
  { title: 'Reply to client feedback', priority: 'medium', due: 'Tomorrow' },
  { title: 'Update onboarding docs', priority: 'low', due: 'Friday' },
];

function Brand({ className = '' }) {
  return (
    <div className={`brand ${className}`}>
      <span className="brand-mark">
        <LogoMark />
      </span>
      Dayplan
    </div>
  );
}

function Showcase() {
  return (
    <aside className="auth-showcase">
      <Brand className="brand-light" />

      <div className="showcase-copy">
        <h1>Plan the day. Finish what matters.</h1>
        <p>
          One focused list for your workday, with priorities, due dates and a clear view of
          what is still left to do.
        </p>

        <div className="preview-card" aria-hidden="true">
          <div className="preview-head">
            <span>Today</span>
            <span>1 of 4 done</span>
          </div>
          <div className="preview-bar">
            <span className="preview-fill" />
          </div>
          {PREVIEW_TASKS.map((task) => (
            <div key={task.title} className={`preview-row ${task.done ? 'is-done' : ''}`}>
              <span className="preview-check">{task.done && <CheckIcon size={11} />}</span>
              <span className="preview-title">{task.title}</span>
              <span className="preview-tag">
                <span className={`dot dot-${task.priority}`} />
                {task.due}
              </span>
            </div>
          ))}
        </div>
      </div>

      <p className="showcase-foot">Your tasks are private to your account.</p>
    </aside>
  );
}

export default function Auth({ onAuthenticated, notice }) {
  const [mode, setMode] = useState('signin');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const isSignup = mode === 'signup';

  function switchMode() {
    setMode(isSignup ? 'signin' : 'signup');
    setErrors({});
    setFormError('');
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }));
  }

  function validate() {
    const found = {};
    if (isSignup && !form.name.trim()) found.name = 'Please enter your name.';

    if (!form.email.trim()) found.email = 'Please enter your email.';
    else if (!EMAIL_RE.test(form.email.trim())) found.email = "That email address doesn't look right.";

    if (!form.password) found.password = 'Please enter your password.';
    else if (isSignup && form.password.length < 6) found.password = 'Use at least 6 characters.';

    return found;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const found = validate();
    setErrors(found);
    const firstInvalid = Object.keys(found)[0];
    if (firstInvalid) {
      document.getElementById(`auth-${firstInvalid}`)?.focus();
      return;
    }

    setBusy(true);
    // Free hosting puts the API to sleep when idle, so the first
    // request can be slow. Tell the user instead of leaving them guessing.
    const slowTimer = setTimeout(() => setSlow(true), 4000);

    try {
      const credentials = { email: form.email.trim(), password: form.password };
      const result = isSignup
        ? await api.register({ ...credentials, name: form.name.trim() })
        : await api.login(credentials);
      onAuthenticated(result);
    } catch (err) {
      setFormError(err.message);
    } finally {
      clearTimeout(slowTimer);
      setSlow(false);
      setBusy(false);
    }
  }

  const fieldProps = (name) => ({
    id: `auth-${name}`,
    name,
    value: form[name],
    onChange: handleChange,
    className: 'input',
    'aria-invalid': errors[name] ? 'true' : undefined,
    'aria-describedby': errors[name] ? `auth-${name}-error` : undefined,
  });

  return (
    <div className="auth">
      <Showcase />

      <main className="auth-panel">
        <div className="auth-form-wrap" key={mode}>
          <Brand className="auth-mobile-brand" />

          <h2>{isSignup ? 'Create your account' : 'Welcome back'}</h2>
          <p className="auth-sub">
            {isSignup ? 'Start planning your workday in under a minute.' : 'Sign in to pick up where you left off.'}
          </p>

          {notice && !formError && (
            <div className="alert alert-info" role="status">
              <AlertIcon size={16} />
              <span>{notice}</span>
            </div>
          )}
          {formError && (
            <div className="alert" role="alert">
              <AlertIcon size={16} />
              <span>{formError}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {isSignup && (
              <div className="field">
                <label htmlFor="auth-name">Full name</label>
                <input {...fieldProps('name')} type="text" autoComplete="name" placeholder="Jordan Lee" />
                {errors.name && (
                  <span className="field-error" id="auth-name-error">
                    {errors.name}
                  </span>
                )}
              </div>
            )}

            <div className="field">
              <label htmlFor="auth-email">Work email</label>
              <input
                {...fieldProps('email')}
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="you@company.com"
              />
              {errors.email && (
                <span className="field-error" id="auth-email-error">
                  {errors.email}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <div className="password-wrap">
                <input
                  {...fieldProps('password')}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  placeholder={isSignup ? 'At least 6 characters' : 'Your password'}
                />
                <button
                  type="button"
                  className="icon-btn password-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
                </button>
              </div>
              {errors.password && (
                <span className="field-error" id="auth-password-error">
                  {errors.password}
                </span>
              )}
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy && <span className="spinner" aria-hidden="true" />}
              {busy
                ? isSignup ? 'Creating account…' : 'Signing in…'
                : isSignup ? 'Create account' : 'Sign in'}
            </button>

            {slow && (
              <p className="hint text-center" role="status">
                The server is waking up. The first request can take up to 30 seconds.
              </p>
            )}
          </form>

          <p className="auth-switch">
            {isSignup ? 'Already have an account?' : 'New here?'}{' '}
            <button type="button" className="link-btn" onClick={switchMode}>
              {isSignup ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
