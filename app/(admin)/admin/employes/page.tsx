import Link from 'next/link';
import { AlertTriangle, ArrowRight, TrendingUp, UserPlus } from 'lucide-react';
import { getAdminProvider } from '@/lib/admin/provider';
import { TEAM_ROLE_LABEL } from '@/lib/admin/labels';
import { AccessStatusToggle, StandByBadge } from '@/components/admin/AccessStatusToggle';
import { formatFcfa } from '@/lib/utils';

export default async function AdminEmployesPage() {
  const employees = await getAdminProvider().listEmployees();

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-text">Employés</h1>
          <p className="text-muted text-sm mt-1">Travailleurs de terrain : tâches en cours, chantiers et avances à réconcilier.</p>
          <p className="text-muted text-xs mt-1">
            Pour fermer un accès sans rien perdre, mets le compte <strong>en stand by</strong> (colonne Accès) :
            le travail déjà fait reste enregistré et visible ici.
          </p>
        </div>
        <Link
          href="/admin/employes/nouveau"
          className="inline-flex items-center gap-2 text-sm font-semibold bg-accent text-white px-4 py-2.5 rounded-xl hover:bg-accent-bright transition-colors shrink-0"
        >
          <UserPlus size={15} /> Créer un accès employé
        </Link>
      </div>

      {/* Desktop table */}
      <div className="hidden md:block bg-white rounded-2xl border border-stone-100 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted border-b border-stone-100 bg-stone-50/50">
              <th className="px-5 py-3 font-medium">Employé</th>
              <th className="px-5 py-3 font-medium">Rôle</th>
              <th className="px-5 py-3 font-medium">Chantiers</th>
              <th className="px-5 py-3 font-medium">Tâches actives</th>
              <th className="px-5 py-3 font-medium">Avances</th>
              <th className="px-5 py-3 font-medium">Accès</th>
              <th className="px-5 py-3 font-medium text-right"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {employees.map(({ member, activeTasks, unreconciledAdvances, outstandingAmount }) => (
              <tr key={member.id} className="hover:bg-stone-50/50 align-top">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link href={`/admin/employes/${member.id}`} className="font-medium text-text hover:text-accent transition-colors">{member.displayName}</Link>
                    {member.status !== 'active' && <StandByBadge />}
                  </div>
                  <p className="text-[11px] text-muted">{member.contact}</p>
                </td>
                <td className="px-5 py-3 text-muted">{TEAM_ROLE_LABEL[member.role]}</td>
                <td className="px-5 py-3 text-muted">{member.assignedProjectIds.length}</td>
                <td className="px-5 py-3 text-muted">{activeTasks}</td>
                <td className="px-5 py-3">
                  {unreconciledAdvances > 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-red-600">
                      <AlertTriangle size={13} /> {unreconciledAdvances} non réconciliée{unreconciledAdvances > 1 ? 's' : ''}
                      {outstandingAmount !== 0 && <span className="text-muted font-normal">· écart {formatFcfa(outstandingAmount)}</span>}
                    </span>
                  ) : <span className="text-[11px] text-emerald-700 font-medium">À jour</span>}
                </td>
                <td className="px-5 py-3">
                  <AccessStatusToggle
                    memberId={member.id}
                    memberName={member.displayName}
                    status={member.status}
                    variant="inline"
                  />
                </td>
                <td className="px-5 py-3 text-right">
                  <div className="flex items-center justify-end gap-3">
                    {member.role === 'prospector' && (
                      <Link
                        href={`/admin/employes/${member.id}/prospection`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:text-accent-bright transition-colors"
                      >
                        <TrendingUp size={13} /> Prospection
                      </Link>
                    )}
                    <Link href={`/admin/employes/${member.id}`} className="text-accent inline-flex"><ArrowRight size={16} /></Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards — le bouton d'accès vit hors du lien vers la fiche. */}
      <div className="md:hidden space-y-3">
        {employees.map(({ member, activeTasks, unreconciledAdvances, outstandingAmount }) => (
          <div key={member.id} className="bg-white rounded-2xl border border-stone-100 shadow-sm p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <Link href={`/admin/employes/${member.id}`} className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-medium text-text">{member.displayName}</p>
                  {member.status !== 'active' && <StandByBadge />}
                </div>
                <p className="text-[11px] text-muted">{TEAM_ROLE_LABEL[member.role]} · {activeTasks} tâche(s)</p>
              </Link>
              {unreconciledAdvances > 0 ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 shrink-0"><AlertTriangle size={12} /> {formatFcfa(outstandingAmount)}</span>
              ) : <span className="text-[11px] text-emerald-700 font-medium shrink-0">À jour</span>}
            </div>

            {member.role === 'prospector' && (
              <Link
                href={`/admin/employes/${member.id}/prospection`}
                className="flex items-center justify-center gap-2 text-xs font-semibold bg-accent text-white rounded-xl px-3 py-2 hover:bg-accent-bright transition-colors"
              >
                <TrendingUp size={13} /> Voir les prospections
              </Link>
            )}

            <div className="pt-3 border-t border-stone-100">
              <AccessStatusToggle
                memberId={member.id}
                memberName={member.displayName}
                status={member.status}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
