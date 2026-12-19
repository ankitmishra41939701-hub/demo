import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/dm-sans';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import { startConnection } from './sockets/connection';
import { registerServiceWorker } from './utils/install';

startConnection();
registerServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
