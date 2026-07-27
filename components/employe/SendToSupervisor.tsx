'use client';

import { useActionState, useState } from 'react';
import { Send, CheckCircle2, Lock } from 'lucide-react';
import { sendProspectsAction } from '@/app/(employe)/equipe/actions';

/**
 * Envoi des brouillons au superviseur. L'envoi est DÉFINITIF : une fois chez le
 * superviseur, la fiche est verrouillée en base (migration 017) — ni modifiable
 * ni supprimable. On demande donc une confirmation, en disant pourquoi.
 */
export function SendToSupervisor({ draftCount }: { draftCount: number }) {
  const [confirming, setConfirming] = useState(false);
  const [state, action, pending] = useActionState(sendProspectsAction, null);

  if (draftCount === 0) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-stone-100 bg-white px-4 py-3 text-sm text-muted">
        <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
        {state?.ok
          ? 'Prospections envoyées au superviseur. Le superviseur les voit maintenant.'
          : 'Tout est envoyé — aucune prospection en attente.'}
      </div>
    );
  }

  const plural = draftCount > 1;

  if (!confirming) {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl border border-accent/20 bg-accent-light/40 px-4 py-3">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-text">
            {draftCount} {plural ? 'prospections non envoyées' : 'prospection non envoyée'}
          </p>
          <p className="text-[11px] text-muted">Le superviseur ne les verra qu&apos;une fois envoyées.</p>
          {state?.error && <p className="text-[11px] text-red-600 mt-0.5">{state.error}</p>}
        </div>
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="inline-flex items-center justify-center gap-2 text-sm font-semibold bg-accent text-white px-4 py-2.5 rounded-xl hover:bg-accent-bright transition-colors cursor-pointer shrink-0"
        >
          <Send size={15} /> Envoyer au superviseur
        </button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-2.5 rounded-2xl border border-accent/20 bg-accent-light/40 px-4 py-3">
      <p className="flex items-start gap-1.5 text-xs text-text">
        <Lock size={13} className="mt-0.5 shrink-0 text-accent" />
        <span>
          {plural
            ? `Ces ${draftCount} fiches partent chez le superviseur. Une fois envoyées, elles sont verrouillées : tu ne pourras plus les modifier ni les supprimer.`
            : 'Cette fiche part chez le superviseur. Une fois envoyée, elle est verrouillée : tu ne pourras plus la modifier ni la supprimer.'}{' '}
          Relis-{plural ? 'les' : 'la'} avant d&apos;envoyer.
        </span>
      </p>

      {state?.error && <p className="text-[11px] text-red-600">{state.error}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 text-sm font-semibold bg-accent text-white px-4 py-2.5 rounded-xl hover:bg-accent-bright transition-colors cursor-pointer disabled:opacity-60"
        >
          <Send size={15} /> {pending ? 'Envoi...' : "Confirmer l'envoi"}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="text-sm text-muted px-4 py-2.5 rounded-xl hover:bg-white/60 transition-colors cursor-pointer"
        >
          Annuler
        </button>
      </div>
    </form>
  );
}
