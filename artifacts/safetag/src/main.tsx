import { createRoot } from 'react-dom/client';

import App from './App';
import LanguageCompleteBridge from './components/language-complete-bridge';

import './index.css';

createRoot(document.getElementById('root')!).render(
  <>
    <App />
    <LanguageCompleteBridge />
  </>,
);
