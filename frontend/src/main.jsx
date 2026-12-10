import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { initAds } from './lib/ads'

// Ping the backend immediately on app start so Render wakes up
// before the user even tries to log in or browse data.
const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
fetch(`${API.replace('/api', '')}/health`, { method: 'GET' })
  .catch(() => {}); // fire-and-forget, ignore errors

initAds(); // no-op until ad IDs are configured (see src/lib/ads.js)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
