'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Menu, X, LogOut, LayoutDashboard, TrendingUp, Store, HardHat,
  TriangleAlert, ScrollText, Users, ClipboardList, ClipboardCheck,
  Construction, UserCog, ShieldCheck, Inbox, Receipt, Target, Home,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { logout } from '@/app/(auth)/login/actions';

const GROUPS = [
  {
    title: 'Plateforme',
    items: [
      { href: '/admin',              label: "Vue d'ensemble",   icon: LayoutDashboard },
      { href: '/admin/demandes',     label: 'Demandes',         icon: Inbox },
      { href: '/admin/statistiques', label: 'Statistiques',     icon: TrendingUp },
      { href: '/admin/factures',     label: 'Factures',         icon: Receipt },
      { href: '/admin/vendeurs',     label: 'Vendeurs (Sara)',  icon: Store },
      { href: '/admin/mustaf',       label: 'Projets Mustaf',   icon: HardHat },
      { href: '/admin/maisons',      label: 'Exemples maisons', icon: Home },
      { href: '/admin/anomalies',    label: 'Anomalies',        icon: TriangleAlert },
      { href: '/admin/audit',        label: "Journal d'audit",  icon: ScrollText },
    ],
  },
  {
    title: 'Equipe',
    items: [
      { href: '/admin/employes',    label: 'Employés',         icon: Users },
      { href: '/admin/prospection', label: 'Prospection',       icon: Target },
      { href: '/admin/taches',      label: 'Tâches & avances', icon: ClipboardList },
      { href: '/admin/redditions',  label: 'Redditions',        icon: ClipboardCheck },
      { href: '/admin/problemes',   label: 'Problèmes',        icon: Construction },
      { href: '/admin/equipe',      label: 'Rôles & rotation', icon: UserCog },
    ],
  },
  {
    title: 'Compte',
    items: [
      { href: '/admin/securite', label: 'Sécurité', icon: ShieldCheck },
    ],
  },
];

export function AdminMobileDrawer({
  adminName,
  pendingCount = 0,
  prospectionCount = 0,
}: {
  adminName: string;
  pendingCount?: number;
  prospectionCount?: number;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      {/* Bouton hamburger — mobile uniquement */}
      <button
        onClick={() => setOpen(true)}
        className="lg:hidden a-icon-btn cursor-pointer shrink-0"
        aria-label="Ouvrir le menu"
      >
        <Menu size={16} />
      </button>

      {/* Fond semi-transparent */}
      <div
        aria-hidden="true"
        className={cn(
          'lg:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] transition-opacity duration-200',
          open ? 'opacity-100' : 'opacity-0 pointer-events-none',
        )}
        onClick={() => setOpen(false)}
      />

      {/* Panneau de navigation */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Navigation admin"
        className={cn(
          'lg:hidden a-side fixed inset-y-0 left-0 z-50 w-72 flex flex-col px-4 py-6 overflow-y-auto',
          'transition-transform duration-200 ease-in-out',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {/* Logo + fermer */}
        <div className="flex items-center justify-between px-3 mb-7">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Litug" className="h-9 w-auto invert" />
          <button
            onClick={() => setOpen(false)}
            className="a-icon-btn cursor-pointer"
            aria-label="Fermer le menu"
          >
            <X size={16} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-5 overflow-y-auto">
          {GROUPS.map((group) => (
            <div key={group.title} className="space-y-0.5">
              <p className="a-nav-h px-3 mb-1.5">{group.title}</p>
              {group.items.map(({ href, label, icon: Icon }) => {
                const active = href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setOpen(false)}
                    className={cn('a-nav-link', active && 'a-active')}
                  >
                    <Icon size={17} />
                    <span className="flex-1">{label}</span>
                    {href === '/admin/demandes' && pendingCount > 0 && (
                      <span className="a-nav-badge">{pendingCount > 99 ? '99+' : pendingCount}</span>
                    )}
                    {href === '/admin/prospection' && prospectionCount > 0 && (
                      <span className="a-nav-badge">{prospectionCount > 99 ? '99+' : prospectionCount}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Profil + deconnexion */}
        <div className="mt-4 pt-4 space-y-1" style={{ borderTop: "1px solid var(--a-line)" }}>
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="a-profile-av">{adminName.slice(0, 2).toUpperCase()}</div>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate" style={{ color: "var(--a-txt)" }}>{adminName}</p>
              <p className="text-[11px]" style={{ color: "var(--a-mut)" }}>Administrateur</p>
            </div>
          </div>
          <form action={logout}>
            <button type="submit" className="a-nav-link w-full cursor-pointer">
              <LogOut size={16} />
              Se d&eacute;connecter
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
