import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/jetbrains-mono';
import { App } from '@/app/App';
import '@/styles/globals.css';

if (
  typeof window !== 'undefined' &&
  '__TAURI_INTERNALS__' in window &&
  /Linux/i.test(navigator.userAgent)
) {
  document.documentElement.classList.add('tauri-linux');
}

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Failed to find root element');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
