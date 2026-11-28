import { useSyncExternalStore } from 'react';
import { Button, Flex, Result, Space, Typography } from 'antd';
import Server from '../components/Server.jsx';
import Loading from '../components/Loading.jsx';
import { getStatus, logout, subscribe } from './auth.js';

export default function App() {
  const status = useSyncExternalStore(subscribe, getStatus);
  const hasSession = status === 'ready' || status === 'forbidden';
  return (
    <main className="console">
      <Flex className="console-header" align="center" justify="space-between" wrap gap={12}>
        <Typography.Title level={1}>Сервер</Typography.Title>
        <Space wrap>
          <Button href="/services">Все приложения</Button>
          {hasSession && <Button onClick={logout}>Выйти</Button>}
        </Space>
      </Flex>
      {status === 'loading' && <Loading text="Проверяем доступ…" />}
      {status === 'ready' && <Server />}
      {status === 'forbidden' && <Result status="403" title="Доступ закрыт" subTitle="Для управления сервером нужна роль «Администратор» в приложении «Сервер»." />}
      {(status === 'signed-out' || status === 'error') && (
        <Result
          status="warning"
          title={status === 'signed-out' ? 'Сеанс завершён' : 'Не удалось выполнить вход'}
          extra={<Button type="primary" href="/server/">Войти снова</Button>}
        />
      )}
    </main>
  );
}
