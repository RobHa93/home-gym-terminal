import { useState } from 'react';
import { HomePage } from './pages/HomePage';
import { Session } from './pages/Session';

const SESSION_KEY = 'liftshift.session';

export const App = () => {
  // Bleibt nach einem Neuladen erhalten. Trainingsdaten liegen ausschliesslich auf dem Server.
  const [userId, setUserId] = useState(() => localStorage.getItem(SESSION_KEY));

  const start = (id: string) => {
    localStorage.setItem(SESSION_KEY, id);
    setUserId(id);
  };
  const end = () => {
    localStorage.removeItem(SESSION_KEY);
    setUserId(null);
  };

  return userId ? <Session key={userId} userId={userId} onEnd={end} /> : <HomePage onSelect={start} />;
};
