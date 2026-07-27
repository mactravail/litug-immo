'use client';

import { useActionState, useState } from 'react';
import { PauseCircle, PlayCircle, AlertTriangle } from 'lucide-react';
import { setTeamMemberStatusAction, type ActionState } from '@/app/(admin)/admin/actions';
import type { TeamMemberStatus } from '@/lib/admin/types';

interface Props {
  memberId: string;
  memberName: string;
  status: TeamMemberStatus;
  /** Ce qui reste enregistré malgré le stand by — rassure avant de confirmer. */
  keeps?: string;
  /** `card` : bloc pleine largeur (fiche, carte). `inline` : cellule de tableau. */
  variant?: 'card' | 'inline';
}

const DEFAULT_KEEPS =
  'Tout son travail reste enregistré : tâches, heures pointées, avances, fiches et virements restent visibles ici.';

/** Pastille « En stand by » — un compte conservé mais dont l'accès est fermé (§5). */
export function StandByBadge() {
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full shrink-0">
      <PauseCircle size={10} /> En stand by
    </span>
  );
}

/**
 * Bouton stand by / réactivation d'un accès (employé de terrain ou prospecteur, §5).
 * Couper l'accès n'efface rien — c'est l'alternative à la suppression du compte.
 */
export function AccessStatusToggle({
  memberId,
  memberName,
  status,
  keeps = DEFAULT_KEEPS,
  variant = 'card',
}: Props) {
  const [confirming, setConfirming] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(setTeamMemberStatusAction, null);
  const suspended = status !== 'active';
  const card = variant === 'card';

  // Réactiver est sans risque → un seul clic. Couper l'accès demande une confirmation.
  if (suspended) {
    return (
      <form action={action} className={card ? undefined : 'inline-block text-left'}>
        <input type="hidden" name="memberId" value={memberId} />
        <input type="hidden" name="status" value="active" />
        {state?.error && <p className="text-[11px] text-red-600 mb-1.5">{state.error}</p>}
        <button
          type="submit"
          disabled={pending}
          className={`inline-flex items-center gap-1.5 text-xs font-semibold border border-stone-200 text-text rounded-lg hover:bg-stone-50 transition-colors cursor-pointer disabled:opacity-60 ${
            card ? 'w-full justify-center px-3 py-2' : 'px-2.5 py-1.5 whitespace-nowrap'
          }`}
        >
          <PlayCircle size={13} /> {pending ? 'Réactivation…' : 'Réactiver le compte'}
        </button>
      </form>
    );
  }

  if (!confirming) {
    return (
      <div className={card ? undefined : 'inline-block text-left'}>
        {state?.error && <p className="text-[11px] text-red-600 mb-1.5">{state.error}</p>}
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-text transition-colors cursor-pointer whitespace-nowrap"
        >
          <PauseCircle size={13} /> Mettre en stand by
        </button>
      </div>
    );
  }

  return (
    <form
      action={action}
      className={`space-y-2 p-3 rounded-xl border border-amber-200 bg-amber-50/60 text-left ${
        card ? '' : 'min-w-[15rem]'
      }`}
    >
      <input type="hidden" name="memberId" value={memberId} />
      <input type="hidden" name="status" value="suspended" />

      <p className="flex items-start gap-1.5 text-[11px] text-amber-800">
        <AlertTriangle size={13} className="mt-0.5 shrink-0" />
        <span>
          <strong>{memberName}</strong> ne pourra plus se connecter ni saisir quoi que ce soit. {keeps}
        </span>
      </p>

      {state?.error && <p className="text-[11px] text-red-600">{state.error}</p>}

      <div className="flex flex-wrap gap-2">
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
