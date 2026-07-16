import './admin-theme.css';
import { ShieldCheck } from 'lucide-react';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminMobileNav } from '@/components/admin/AdminMobileNav';
import { AdminMobileDrawer } from '@/components/admin/AdminMobileDrawer';
import { AdminThemeToggle } from '@/components/admin/AdminThemeToggle';
import { ADMIN_USER_NAME, getAdminProvider } from '@/lib/admin/provider';
import { countPendingAccounts } from '@/lib/admin/pending-accounts';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const ap = getAdminProvider();
  const jar = await cookies();
  const lastSeenProspection = jar.get('prospection_last_seen')?.value;
  const adminTheme = (jar.get('admin-theme')?.value ?? 'dark') as 'dark' | 'light';
  const [pendingCount, prospectionCount] = await Promise.all([
    countPendingAccounts(),
    ap.countSentProspectEntries(lastSeenProspection),
  ]);

  return (
    <div className={`admin-shell${adminTheme === 'light' ? ' admin-light' : ''} flex h-screen overflow-hidden`}>
      {/* Sidebar desktop */}
      <AdminSidebar adminName={ADMIN_USER_NAME} pendingCount={pendingCount} prospectionCount={prospectionCount} />

      <div className="flex-1 min-w-0 flex flex-col overflow-y-auto pb-20 lg:pb-0">
        {/* Topbar */}
        <header className="a-topbar sticky top-0 z-40 px-4 sm:px-6 py-2.5">
          <div className="max-w-6xl mx-auto flex items-center gap-2 text-xs">
            {/* Hamburger mobile — ouvre le drawer lateral */}
            <AdminMobileDrawer
              adminName={ADMIN_USER_NAME}
              pendingCount={pendingCount}
              prospectionCount={prospectionCount}
            />

            {/* Shield + texte — masques sur tres petit ecran */}
            <ShieldCheck size={13} className="shrink-0 hidden sm:block" style={{ color: "var(--a-gold)" }} />
            <span className="hidden sm:block truncate min-w-0" style={{ color: "var(--a-mut)" }}>
              Poste de commande Litug &mdash; chaque action sensible est trac&eacute;e dans le journal d&apos;audit.
            </span>

            {/* Actions droite */}
            <div className="ml-auto flex items-center gap-2 shrink-0">
              <AdminThemeToggle initialTheme={adminTheme} />
            </div>
          </div>
        </header>

        <main className="flex-1">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">{children}</div>
        </main>
      </div>

      {/* Bottom nav mobile */}
      <AdminMobileNav pendingCount={pendingCount} prospectionCount={prospectionCount} />
    </div>
  );
}
