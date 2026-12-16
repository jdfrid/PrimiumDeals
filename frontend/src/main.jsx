import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './styles/index.css';
import { initAnalytics } from './utils/analytics';

// Initialize analytics on app load
initAnalytics();

const rootElement = document.getElementById('root');
document.getElementById('seo-snapshot')?.remove();

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);


