import { Link, useLocation } from 'react-router-dom';
import { Menu } from 'antd';
import { SECTIONS } from './sections.js';

// Вкладки разделов владельца: ссылки, у каждого раздела свой адрес
export default function SectionTabs({ sections = SECTIONS }) {
  const { pathname } = useLocation();
  const current = sections.find((s) => pathname === s.path || pathname.startsWith(`${s.path}/`));

  return (
    <Menu
      mode="horizontal"
      aria-label="Разделы"
      selectedKeys={current ? [current.path] : []}
      items={sections.map((s) => ({ key: s.path, label: <Link to={s.path}>{s.title}</Link> }))}
      className="section-tabs"
    />
  );
}
