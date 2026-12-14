// ── Welcher Plan ist beim Verorten dran? ────────────────────────────────────
//
// Steht hier und nicht in der Komponente, damit es prüfbar bleibt: Die Wahl
// des Plans ist beim Erfassen eines Mangels der Schritt, der am häufigsten
// passiert, und die Reihenfolge der Vorgaben entscheidet, ob jemand zwanzig
// Mal denselben Plan heraussuchen muss.

const MERK = (projectId) => `kp.plan.zuletzt.${projectId || '-'}`

/** Welcher Plan wurde in diesem Projekt zuletzt benutzt? */
export function zuletztGemerkt(projectId) {
  try { return localStorage.getItem(MERK(projectId)) || null } catch { return null }
}

/** Den gewählten Plan merken. Scheitert still – im privaten Modus gibt es keinen Speicher. */
export function merken(projectId, planId) {
  try { if (planId) localStorage.setItem(MERK(projectId), planId) } catch { /* ohne Gedächtnis geht es auch */ }
}

/**
 * Der Plan, der beim Öffnen gezeigt wird:
 *   1. der des vorhandenen Pins – sonst sähe man ihn nicht, und niemand
 *      wüsste, warum der Mangel plötzlich woanders sitzt,
 *   2. der zuletzt benutzte, sofern es ihn noch gibt,
 *   3. der erste.
 *
 * @param {Array<{id: string}>} nutzbar  die wählbaren Pläne
 */
export function startPlan(nutzbar = [], wertPlanId = null, gemerkt = null) {
  if (wertPlanId && nutzbar.some(p => p.id === wertPlanId)) return wertPlanId
  if (gemerkt   && nutzbar.some(p => p.id === gemerkt))     return gemerkt
  return nutzbar[0]?.id || ''
}
