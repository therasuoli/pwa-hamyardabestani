import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { setupAudioUnlock } from './services/audio';
import { ErrorBoundary } from './components/ErrorBoundary';
import './styles/index.css';

// Unlock playback on the first user gesture (mobile autoplay policies),
// and start warming the offline audio cache shortly after launch.
setupAudioUnlock();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
