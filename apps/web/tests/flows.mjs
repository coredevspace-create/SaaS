/**
 * Parcours fonctionnels en mode aperçu (STORYBLOC_FIXTURES=1).
 *   node tests/flows.mjs [base-url]
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const base = process.argv[2] ?? 'http://localhost:3100';
const b = await chromium.launch();
let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) failed++;
};
async function page() {
  const ctx = await b.newContext({ locale: 'fr-FR', reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  // Attendre l'hydratation : un champ rempli avant que React prenne la main est ignoré.
  const goto = p.goto.bind(p);
  p.goto = async (url, opts) => {
    const r = await goto(url, opts);
    await p.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
    return r;
  };
  return p;
}

// Onboarding : moins de 15 ans → refus, rien d'enregistré.
{
  const p = await page();
  await p.goto(base + '/bienvenue?next=/app');
  await p.fill('#displayName', 'Tom');
  await p.fill('#birthDate', '2015-03-01');
  await p.click('button[type=submit]');
  await p.waitForSelector('text=pas encore pour toi', { timeout: 5000 }).catch(() => {});
  check(await p.isVisible('text=pas encore pour toi'), 'onboarding : moins de 15 ans refusé');
}
// Onboarding : date absente → erreur de champ.
{
  const p = await page();
  await p.goto(base + '/bienvenue');
  await p.click('button[type=submit]');
  check(await p.isVisible('#birth-err'), 'onboarding : date manquante signalée');
}
// Onboarding : majeur → redirection vers next.
{
  const p = await page();
  await p.goto(base + '/bienvenue?next=/app');
  await p.fill('#birthDate', '1999-06-15');
  await Promise.all([p.waitForURL((u) => u.pathname === '/app', { timeout: 8000 }).catch(() => {}), p.click('button[type=submit]')]);
  check(new URL(p.url()).pathname === '/app', 'onboarding : majeur redirigé vers /app');
}
// Redirection ouverte refusée.
{
  const p = await page();
  await p.goto(base + '/bienvenue?next=//exemple.com');
  await p.fill('#birthDate', '1999-06-15');
  await Promise.all([p.waitForURL((u) => u.pathname === '/app', { timeout: 8000 }).catch(() => {}), p.click('button[type=submit]')]);
  check(new URL(p.url()).host === new URL(base).host, 'next=//exemple.com ne quitte pas le site');
}

// Éditeur : sélection au clavier, réordonnancement Alt+↓, édition, enregistrement.
{
  const p = await page();
  await p.goto(base + '/app/projets/p-cheval');
  const first = p.locator('ol[aria-label="Scènes"] li button[aria-current="true"]');
  await first.focus();
  await p.keyboard.press('ArrowDown');
  check((await p.locator('ol[aria-label="Scènes"] button[aria-current="true"]').innerText()).startsWith('02'), 'éditeur : ↓ sélectionne la scène suivante');
  const before = await p.locator('ol[aria-label="Scènes"] li').nth(2).innerText();
  await p.keyboard.press('Alt+ArrowDown');
  const after = await p.locator('ol[aria-label="Scènes"] li').nth(2).innerText();
  check(before !== after && (await p.isVisible('text=Modifications non enregistrées')), 'éditeur : Alt+↓ déplace la scène et marque le projet modifié');
  await p.fill('#scene-text', 'Une réplique réécrite à la main.');
  check(await p.isVisible('text=régénère la voix'), 'éditeur : modifier le texte signale que la voix est à refaire');
  await p.click('button:has-text("Enregistrer")');
  await p.waitForSelector('text=rien n’a été écrit', { timeout: 5000 }).catch(() => {});
  check(await p.isVisible('text=rien n’a été écrit'), 'éditeur : enregistrer en aperçu le dit, sans faire semblant');
}
// Éditeur : un plan invalide bloque l'enregistrement.
{
  const p = await page();
  await p.goto(base + '/app/projets/p-cheval');
  await p.fill('#scene-text', '');
  await p.waitForTimeout(300);
  check(await p.isVisible('text=Ce plan n’est pas valide'), 'éditeur : réplique vide refusée par shotSpecSchema');
  check(await p.locator('button:has-text("Enregistrer")').isDisabled(), 'éditeur : enregistrement bloqué tant que le plan est invalide');
}
// Éditeur : lancer le rendu → modale → 501 affiché tel quel.
{
  const p = await page();
  await p.goto(base + '/app/projets/p-cheval');
  await p.click('button:has-text("Générer la vidéo")');
  check(await p.isVisible('role=dialog'), 'éditeur : la génération demande confirmation');
  await p.click('role=dialog >> button:has-text("Lancer le rendu")');
  await p.waitForSelector('text=pipeline n’est pas branché', { timeout: 5000 }).catch(() => {});
  check(await p.isVisible('text=pipeline n’est pas branché'), 'éditeur : sans backend, le rendu le dit, pas de faux succès');
}
// Nouvelle vidéo : solde insuffisant → bouton bloqué avec explication.
{
  const p = await page();
  await p.goto(base + '/app/nouvelle');
  await p.click('role=radio[name="120 s"]');
  check(!(await p.isVisible('text=Il te manque')), 'nouvelle vidéo : 120 s = 4 crédits, solde de 14 suffisant');
  await p.fill('#idea', 'Court');
  await p.click('button:has-text("Écrire le storyboard")');
  await p.waitForTimeout(300);
  check(await p.isVisible('text=idée trop courte'), 'nouvelle vidéo : idée trop courte (< 10 caractères) refusée par le schéma partagé');
  await p.fill('#idea', "Un élève dit qu'il a un cheval et toute la classe le croit.");
  await Promise.all([p.waitForURL((u) => u.pathname.endsWith('/generation'), { timeout: 8000 }).catch(() => {}), p.click('button:has-text("Écrire le storyboard")')]);
  check(new URL(p.url()).pathname.endsWith('/generation'), 'nouvelle vidéo : création puis écran de génération');
  await p.waitForSelector('text=la génération n’est pas branchée', { timeout: 8000 }).catch(() => {});
  check(await p.isVisible('text=la génération n’est pas branchée'), 'génération : sans backend, l’erreur est affichée');
}
// Pilules : navigation au clavier.
{
  const p = await page();
  await p.goto(base + '/app/nouvelle');
  await p.focus('role=radio[name="60 s"]');
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(200);
  check((await p.getAttribute('role=radio[name="90 s"]', 'aria-checked')) === 'true', 'pilules : → passe à l’option suivante');
  check(await p.isVisible('text=3 crédits'), 'nouvelle vidéo : coût recalculé en direct (90 s = 3 crédits)');
}

// Personnages : formulaire, aperçu en direct, validation du schéma partagé.
{
  const p = await page();
  await p.goto(base + '/app/personnages');
  await p.click('button:has-text("Nouveau personnage")');
  check(await p.isVisible('role=dialog'), 'personnages : le formulaire s’ouvre');
  await p.click('role=dialog >> button:has-text("Enregistrer")');
  await p.waitForTimeout(300);
  check(await p.locator('role=dialog >> [role=alert]').count() > 0, 'personnages : nom vide refusé');
  await p.fill('#ch-name', 'Lina');
  await p.click('role=dialog >> role=radio[name="Queue de cheval"]');
  await p.click('role=dialog >> button:has-text("Enregistrer")');
  await p.waitForSelector('text=rien n’a été écrit', { timeout: 5000 }).catch(() => {});
  check(await p.isVisible('text=rien n’a été écrit'), 'personnages : enregistrement en aperçu signalé honnêtement');
}
// Abonnement : Stripe non configuré → message explicite, pas de redirection.
{
  const p = await page();
  await p.goto(base + '/app/abonnement');
  await p.click('button:has-text("Choisir Pro")');
  await p.waitForSelector('text=Stripe n’est pas configuré', { timeout: 5000 }).catch(() => {});
  check(await p.isVisible('text=Stripe n’est pas configuré'), 'abonnement : checkout sans clés Stripe → erreur explicite');
  check(new URL(p.url()).pathname === '/app/abonnement', 'abonnement : aucune redirection simulée');
}
// Routes API : contrat respecté (400 sur entrée invalide, 501 sur stub).
{
  const p = await page();
  await p.goto(base + '/app');
  const bad = await p.evaluate(async () => (await fetch('/api/projects/p-cheval/storyboard', { method: 'POST', body: '{"quality":"oui","characterIds":[]}', headers: { 'content-type': 'application/json' } })).status);
  check(bad === 400, 'API : entrée invalide → 400');
  const preview = await p.evaluate(async () => {
    const r = await fetch('/api/projects/p-cheval/render', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } });
    return [r.status, (await r.json()).error];
  });
  check(preview[0] === 503 && preview[1] === 'not_configured', 'API : rendu sans Supabase → 503 not_configured');
  const missing = await p.evaluate(async () => (await fetch('/api/projects/inconnu/status')).status);
  check(missing === 404, 'API : projet inconnu → 404');
}

await b.close();
console.log(failed ? `${failed} échec(s)` : 'tout passe');
process.exit(failed ? 1 : 0);
