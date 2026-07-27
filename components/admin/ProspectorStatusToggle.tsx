'use client';

import { useActionState, useState } from 'react';
import { PauseCircle, PlayCircle, AlertTriangle } from 'lucide-react';
import { setProspectorStatusAction, type ProspectorStatusState } from '@/app/(admin)/admin/prospection/actions';
import type { TeamMemberStatus } from '@/lib/admin/types';

interface Props {
  prospectorId: string;
  prospectorName: string;
  status: TeamMemberStatus;
}

export function ProspectorStatusToggle({ prospectorId, prospectorName, status }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [state, action, pending] = useActionState<ProspectorStatusState, FormData>(setProspectorStatusAction, null);
  const suspended = status !== 'active';

  // Réactiver est sans risque → un seul clic. Couper l'accès demande une confirmation.
  if (suspended) {
    return (
      <form action={action}>
        <input type="hidden" name="prospectorId" value={prospectorId} />
        <input type="hidden" name="status" value="active" />
        {state?.error && <p className="text-[11px] text-red-600 mb-1.5">{state.error}</p>}
        <button
          type="submit"
          disabled={pending}
          className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold border border-stone-200 text-text px-3 py-2 rounded-lg hover:bg-stone-50 transition-colors cursor-pointer disabled:opacity-60"
        >
          <PlayCircle size={13} /> {pending ? 'Réactivation…' : 'Réactiver le compte'}
        </button>
      </form>
    );
  }

  if (!confirming) {
    return (
      <div>
        {state?.error && <p className="text-[11px] text-red-600 mb-1.5">{state.error}</p>}
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="flex items-center gap-1.5 text-xs font-medium text-muted hover:text-text transition-colors cursor-pointer"
        >
          <PauseCircle size={13} /> Mettre en stand by
        </button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-2 p-3 rounded-xl border border-amber-200 bg-amber-50/60">
      <input type="hidden" name="prospectorId" value={prospectorId} />
      <input type="hidden" name="status" value="suspended" />

      <p className="flex items-start gap-1.5 text-[11px] text-amber-800">
        <AlertTriangle size={13} className="mt-0.5 shrink-0" />
        <span>
          <strong>{prospectorName}</strong> ne pourra plus se connecter ni saisir quoi que ce soit.
          Ses fiches, ses heures et ses virements restent enregistrés et visibles ici.
        </span>
      </p>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-1.5 text-xs font-semibold bg-accent text-white px-3 py-1.5 rounded-lg hover:bg-accent-bright transition-colors cursor-pointer disabled:opacity-60"
        >
          <PauseCircle size={12} /> {pending ? 'Application…' : 'Confirmer le stand by'}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="text-xs text-muted px-3 py-1.5 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
        >
          Annuler
        </button>
      </div>
    </form>
  );
}
