import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

const API_BASE = (
  import.meta.env.VITE_API_BASE ||
  'https://tbzybxckrpmmdxzsnupl.supabase.co/functions/v1/api'
).replace(/\/+$/, '');
const USE_LOCAL_API = import.meta.env.VITE_USE_LOCAL_API === 'true';

if (!USE_LOCAL_API && API_BASE && typeof window !== 'undefined' && typeof window.fetch === 'function') {
  const originalFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    if (typeof input === 'string' && (input === '/api' || input.startsWith('/api/'))) {
      return originalFetch(`${API_BASE}${input.slice(4)}`, init);
    }
    if (typeof Request !== 'undefined' && input instanceof Request) {
      try {
        const parsed = new URL(input.url, window.location.origin);
        if (
          parsed.origin === window.location.origin &&
          (parsed.pathname === '/api' || parsed.pathname.startsWith('/api/'))
        ) {
          const target = `${API_BASE}${parsed.pathname.slice(4)}${parsed.search}`;
          return originalFetch(new Request(target, input), init);
        }
      } catch {
        // fall through to originalFetch
      }
    }
    return originalFetch(input, init);
  };
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
