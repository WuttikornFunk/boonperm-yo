import { Link, Outlet, useNavigation } from 'react-router-dom';

export function Layout() {
  const navigation = useNavigation();
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="flex items-center gap-4 border-b border-slate-800 px-6 py-3">
        <Link to="/" className="text-lg font-bold">บุญเพิ่ม Yo</Link>
        <nav className="flex gap-3 text-sm text-slate-300">
          <Link to="/">แผนที่</Link>
          <Link to="/practice">ฝึกพูด</Link>
          <Link to="/me">โปรไฟล์</Link>
          <Link to="/settings">ตั้งค่า</Link>
          <Link to="/lab/tts">Lab</Link>
        </nav>
      </header>
      <main className="mx-auto max-w-3xl p-6">
        {navigation.state === 'loading' && <p className="mb-3 text-sm text-slate-400">กำลังโหลดหน้า…</p>}
        <Outlet />
      </main>
    </div>
  );
}
