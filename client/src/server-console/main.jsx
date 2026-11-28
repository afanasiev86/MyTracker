import { createRoot } from 'react-dom/client';
import { ConfigProvider } from 'antd';
import ruRU from 'antd/es/locale/ru_RU';
import App from './App.jsx';
import { initialize } from './auth.js';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <ConfigProvider locale={ruRU} theme={{ hashed: false, token: { colorPrimary: '#2563eb' } }}>
    <App />
  </ConfigProvider>,
);
initialize();
