import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './theme.css';
import './frame.css';
import './layout.css';
import './taskdetail-figma.css';
import './legacy.css';

createRoot(document.getElementById('root')).render(<App />);
