import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Button, Layout, Space, Typography } from 'antd';
import { LogoutOutlined } from '@ant-design/icons';
import Board from '../components/Board.jsx';
import Projects from '../components/Projects.jsx';
import Clients from '../components/Clients.jsx';
import Health from '../components/Health.jsx';
import TelegramSettings from '../components/TelegramSettings.jsx';
import GithubSettings from '../components/GithubSettings.jsx';
import ClaudeSettings from '../components/ClaudeSettings.jsx';
import { NewTaskRoute, TaskRoute } from '../components/board/TaskRoutes.jsx';
import ProjectRoute from '../components/projects/ProjectRoute.jsx';
import ClientRoute from '../components/clients/ClientRoute.jsx';
import AppHeader from './AppHeader.jsx';
import SectionTabs from './SectionTabs.jsx';

const DIRECTORY_SECTIONS = [
  { path: '/directory/projects', title: 'Проекты' },
  { path: '/directory/clients', title: 'Клиенты' },
  { path: '/tasks', title: 'К задачам' },
];

function LegacyDirectoryLink() {
  const { pathname, search, hash } = useLocation();
  return <Navigate to={'/directory' + pathname + search + hash} replace />;
}

// Экран владельца: шапка, вкладки и маршруты разделов. Формы и карточки открываются вложенными адресами.
export default function OwnerView({ inTelegram, onLogout, onLogoutEverywhere }) {
  const { pathname } = useLocation();
  const directory = pathname === '/directory' || pathname.startsWith('/directory/');
  return (
    <Layout className="app-layout">
      <Layout.Content className="app-content">
        <AppHeader>
          {!inTelegram && (
            <Space wrap>
              <Button icon={<LogoutOutlined />} onClick={onLogout}>Выйти</Button>
              <Button onClick={onLogoutEverywhere}>Выйти на всех устройствах</Button>
            </Space>
          )}
        </AppHeader>

        {directory && <Typography.Title level={2}>Справочник</Typography.Title>}
        <SectionTabs sections={directory ? DIRECTORY_SECTIONS : undefined} />

        <Routes>
          <Route path="/tasks" element={<Board />}>
            <Route path="new" element={<NewTaskRoute />} />
            <Route path=":id" element={<TaskRoute />} />
          </Route>
          <Route path="/directory" element={<Navigate to="/directory/projects" replace />} />
          <Route path="/projects/*" element={<LegacyDirectoryLink />} />
          <Route path="/clients/*" element={<LegacyDirectoryLink />} />
          <Route path="/directory/projects" element={<Projects />}>
            <Route path="new" element={<ProjectRoute />} />
            <Route path=":id" element={<ProjectRoute />} />
          </Route>
          <Route path="/directory/clients" element={<Clients />}>
            <Route path="new" element={<ClientRoute />} />
            <Route path=":id" element={<ClientRoute />} />
          </Route>
          <Route path="/settings" element={<><Health /><TelegramSettings /><GithubSettings /><ClaudeSettings /></>} />
          <Route path="*" element={<Navigate to="/tasks" replace />} />
        </Routes>
      </Layout.Content>
    </Layout>
  );
}
