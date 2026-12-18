import { NavLink } from 'react-router-dom';

const LINKS = [
  { to: '/lab/tts', label: 'TTS (Kokoro)' },
  { to: '/lab/record', label: 'อัดเสียง' },
  { to: '/lab/phoneme', label: 'หน่วยเสียง' },
];

/** เมนูย่อยของหน้าห้องทดลอง */
export function LabNav() {
  return (
    <nav className="flex gap-2 text-sm">
      {LINKS.map((l) => (
        <NavLink
          key={l.to}
          to={l.to}
          className={({ isActive }) => `rounded px-3 py-1 ${isActive ? 'bg-slate-700 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'}`}
        >
          {l.label}
        </NavLink>
      ))}
    </nav>
  );
}
