import type { Lead } from './data/types';

/**
 * Score Sara 0–100 : signaux de qualification collectés pendant la conversation WhatsApp.
 *
 * Visite demandée  +40  (statut qualifie / en_contact / converti)
 * Budget communiqué +20 (budgetFcfa renseigné)
 * Téléphone donné  +20  (phone renseigné)
 * Terrain choisi   +20  (interestedLandId renseigné)
 */
export function computeLeadScore(lead: Lead): number {
  let score = 0;
  if (['qualifie', 'en_contact', 'converti'].includes(lead.status)) score += 40;
  if (lead.budgetFcfa) score += 20;
  if (lead.phone) score += 20;
  if (lead.interestedLandId) score += 20;
  return score;
}

export function scoreDisplay(score: number): { emoji: string; cls: 'hot' | 'warm' | 'cold' } {
  if (score >= 80) return { emoji: '🔥', cls: 'hot' };
  if (score >= 40) return { emoji: '🟡', cls: 'warm' };
  return { emoji: '🔵', cls: 'cold' };
}
