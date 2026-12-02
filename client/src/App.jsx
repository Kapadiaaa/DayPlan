import { useEffect, useState } from 'react';
import { onUnauthorized, session, isTokenExpired } from './api.js';
import Auth from './pages/Auth.jsx';
import Tasks from './pages/Tasks.jsx';

const EXPIRED_MESSAGE = 'Your session has expired. Please sign in again.';

function restoreSession() {
  const { token, user } = session.load();
  if (!token || !user) return { user: null, notice: '' };

  if (isTokenExpired(token)) {
    session.clear();
    return { user: null, notice: EXPIRED_MESSAGE };
  }
  return { user, notice: '' };
}

export default function App() {
  const [initial] = useState(restoreSession);
  const [user, setUser] = useState(initial.user);
  const [notice, setNotice] = useState(initial.notice);

  useEffect(() => {
    onUnauthorized(() => {
      session.clear();
      setUser(null);
      setNotice(EXPIRED_MESSAGE);
    });
  }, []);

  function handleAuthenticated({ token, user }) {
    session.save(token, user);
    setNotice('');
    setUser(user);
  }

  function handleSignOut() {
    session.clear();
    setNotice('');
    setUser(null);
  }

  if (!user) {
    return <Auth onAuthenticated={handleAuthenticated} notice={notice} />;
  }

  return <Tasks user={user} onSignOut={handleSignOut} />;
}
