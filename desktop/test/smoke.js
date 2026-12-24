// Test de l'app pour ordinateur : npm --prefix desktop test (après l'export web dans desktop/web).
// Sans affichage, avec un profil temporaire et sans réseau : liens, boîtes de dialogue et notifications
// sont interceptés dans le processus principal, rien ne s'ouvre sur le bureau.
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { _electron } = require('playwright-core');

const DESKTOP = path.join(__dirname, '..');
if (!fs.existsSync(path.join(DESKTOP, 'web', 'index.html'))) {
  console.error('desktop/web absent : lancer d’abord « npx expo export -p web --output-dir desktop/web » à la racine.');
  process.exit(1);
}

let failures = 0;
function check(name, ok, detail = '') {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'ÉCHEC'} ${name}${detail && !ok ? ` — ${detail}` : ''}`);
}

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pronote-test-'));
  const app = await _electron.launch({
    executablePath: require('electron'),
    args: [DESKTOP, '--ozone-platform=headless', '--password-store=basic'],
    env: { ...process.env, PRONOTE_USER_DATA: profile, PRONOTE_DEV_URL: '' },
  });
  const errors = [];
  const page = await app.firstWindow();
  page.on('pageerror', (e) => errors.push(e.message));
  const main = (fn, arg) => app.evaluate(fn, arg);
  await main(({ shell, dialog, Notification, BrowserWindow }) => {
    const g = globalThis;
    g.__opened = []; g.__dialogs = []; g.__notes = []; g.__sent = [];
    shell.openExternal = async (url) => { g.__opened.push(url); };
    dialog.showMessageBox = async (...a) => { g.__dialogs.push(a.length > 1 ? a[1] : a[0]); return { response: 1, checkboxChecked: false }; };
    Notification.prototype.show = function () { g.__notes.push(this.title); g.__note = this; };
    const w = BrowserWindow.getAllWindows()[0];
    const send = w.webContents.send.bind(w.webContents);
    w.webContents.send = (channel, ...a) => { g.__sent.push([channel, ...a]); send(channel, ...a); };
    w.setSize(1280, 800);
  });
  await page.waitForFunction(() => document.body.innerText.includes('Utiliser l’intranet'), null, { timeout: 15000 });

  // Page isolée : ni Node, ni eval, ni script ou connexion externes.
  const iso = await page.evaluate(() => ({
    node: typeof require !== 'undefined' || typeof module !== 'undefined' || typeof process?.versions !== 'undefined',
    bridge: Object.isFrozen(window.pronote) && typeof window.pronote.fetch === 'function',
  }));
  check('page sans Node, pont figé', !iso.node && iso.bridge, JSON.stringify(iso));
  await page.evaluate(() => setTimeout(() => {
    try { window.__eval = (0, eval)('1') === 1; } catch { window.__eval = false; }
    const s = document.createElement('script'); s.textContent = 'window.__inline = true'; document.head.append(s);
  }, 0));
  await page.waitForTimeout(300);
  check('CSP : eval et script en ligne bloqués', await page.evaluate(() => window.__eval === false && !window.__inline));
  // Mails HTML : les images distantes sont autorisées (img-src https:), le reste est inchangé.
  const imgCsp = await page.evaluate(() => new Promise((resolve) => {
    let blocked = false;
    document.addEventListener('securitypolicyviolation', (e) => { if (e.violatedDirective.startsWith('img-src')) blocked = true; });
    const img = new Image();
    img.src = 'https://example.com/pixel.png';
    setTimeout(() => resolve(!blocked), 400);
  }));
  check('CSP : images distantes des mails autorisées', imgCsp);
  // http base64 (images inline des mails) : le drapeau ne doit jamais élargir les hôtes autorisés.
  const b64 = await page.evaluate(async () => {
    try { await window.pronote.fetch({ url: 'https://example.com/x.png', base64: true }); return 'accepté'; }
    catch { return 'refusé'; }
  });
  const b64Limits = await page.evaluate(async () => {
    const messages = [];
    for (const maxBytes of [0, 10 * 1024 * 1024 + 1]) {
      try { await window.pronote.fetch({ url: 'https://example.com/x.png', base64: true, maxBytes }); messages.push('accepté'); }
      catch (e) { messages.push(String(e.message ?? e)); }
    }
    return messages;
  });
  check(
    'http base64 : hôte hors liste et plafonds invalides refusés',
    b64 === 'refusé' && b64Limits.every((m) => m.includes('limite de téléchargement invalide')),
    JSON.stringify({ b64, b64Limits }),
  );
  const b64Cookie = await page.evaluate(async () => {
    const tries = ['https://intranet.iut-valence.fr/x.png', 'https://cours.univ-grenoble-alpes.fr/x.png']
      .map((url) => window.pronote.fetch({ url, base64: true, headers: { Cookie: 'ZM_AUTH_TOKEN=test' } }));
    return (await Promise.allSettled(tries)).map((r) => ({
      status: r.status,
      message: r.status === 'rejected' ? String(r.reason?.message ?? r.reason ?? '') : '',
    }));
  });
  check(
    'base64 : cookie Zimbra refusé avant réseau vers intranet/Moodle',
    b64Cookie.every((r) => r.status === 'rejected' && r.message.includes('adresse non autorisée')),
    JSON.stringify(b64Cookie),
  );
  check('connexion directe bloquée', await page.evaluate(() => fetch('https://example.com/').then(() => false, () => true)));

  // Requêtes par Electron : seulement les serveurs de l'IUT et de l'UGA, en https.
  const refused = await page.evaluate(async () => {
    const p = window.pronote;
    const tries = [
      p.fetch({ url: 'https://example.com/' }),
      p.fetch({ url: 'http://intranet.iut-valence.fr/' }),
      p.fetch({ url: 'https://intranet.iut-valence.fr:8443/' }),
      p.fetch({ url: 'https://u:p@intranet.iut-valence.fr/' }),
      p.fetch({ url: 'https://intranet.iut-valence.fr.example.com/' }),
      p.openFile({ folder: 'moodle', name: 'a.pdf', url: 'https://example.com/a.pdf' }),
      p.openFile({ folder: '../..', name: 'a.pdf', url: 'https://cours.univ-grenoble-alpes.fr/a.pdf' }),
      p.upload({ url: 'https://example.com/service/upload?fmt=raw', headers: {}, name: 'a', data: new ArrayBuffer(1) }),
      p.moodleLogin('https://example.com/admin/tool/mobile/launch.php?x=1'),
    ];
    return (await Promise.allSettled(tries)).map((r) => r.status);
  });
  check('requêtes hors liste refusées', refused.every((s) => s === 'rejected'), refused.join(','));

  // Liens : navigateur pour le web, rien pour le reste ; la page reste dans l'app.
  await page.evaluate(() => { window.open('https://example.com/a'); window.open('file:///etc/passwd'); location.href = 'https://example.com/b'; });
  await page.waitForTimeout(800);
  const opened = await main(() => globalThis.__opened);
  check('liens ouverts dans le navigateur', opened.join() === 'https://example.com/a,https://example.com/b', opened.join());
  check('la page reste dans l’app', page.url().startsWith('app://pronote/'), page.url());

  // Boîte de dialogue native.
  const answer = await page.evaluate(() => window.pronote.dialog({ title: 'T', message: 'M', buttons: ['Annuler', 'OK'], cancelId: 0 }));
  const dlg = (await main(() => globalThis.__dialogs))[0] ?? {};
  check('boîte de dialogue', answer === 1 && dlg.message === 'T' && dlg.detail === 'M' && dlg.cancelId === 0, JSON.stringify(dlg));

  // Notification : le clic demande la page, une adresse douteuse est ignorée.
  await page.evaluate(() => window.pronote.notify({ id: 'a', title: 'Mail', body: 'x', open: '/mail' }));
  await page.waitForTimeout(200);
  await main(() => globalThis.__note.emit('click'));
  await page.evaluate(() => window.pronote.notify({ id: 'b', title: 'Mail', body: 'x', open: 'javascript:alert(1)' }));
  await page.waitForTimeout(200);
  await main(() => globalThis.__note.emit('click'));
  await page.waitForTimeout(300);
  const opens = (await main(() => globalThis.__sent)).filter((m) => m[0] === 'open').map((m) => String(m[1]));
  check('clic sur une notification', opens.join() === '/mail', opens.join());

  // Raccourcis, envoyés comme une vraie saisie.
  const keys = (list) => main(({ BrowserWindow }, l) => {
    const wc = BrowserWindow.getAllWindows()[0].webContents;
    for (const [keyCode, modifiers] of l) { wc.sendInputEvent({ type: 'keyDown', keyCode, modifiers }); wc.sendInputEvent({ type: 'keyUp', keyCode, modifiers }); }
  }, list);
  const zoom = () => main(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getZoomLevel());
  await keys([['F5', []], ['R', ['control']], ['=', ['control']]]);
  await page.waitForTimeout(300);
  const refreshes = (await main(() => globalThis.__sent)).filter((m) => m[0] === 'refresh').length;
  const zoomed = await zoom();
  await keys([['0', ['control']]]);
  await page.waitForTimeout(200);
  check('F5, Ctrl+R et zoom', refreshes === 2 && zoomed > 0 && (await zoom()) === 0, `${refreshes} ${zoomed}`);

  // Petite fenêtre : la page s'adapte sans erreur.
  await main(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(420, 700));
  await page.waitForTimeout(800);
  check('fenêtre étroite', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));

  // Routes : intranet et licence restent accessibles dans les deux états, sans devenir la route initiale.
  // Les handlers CAS et réseau sont simulés : ce scénario ne contacte aucun serveur.
  await main(({ BrowserWindow, ipcMain }) => {
    BrowserWindow.getAllWindows()[0].setSize(1280, 800);
    ipcMain.removeAllListeners('intranet-cancel');
    for (const channel of ['intranet-login', 'intranet-logout', 'http']) ipcMain.removeHandler(channel);
    ipcMain.handle('intranet-login', () => ({ value: false }));
    ipcMain.handle('intranet-logout', () => ({ value: undefined }));
    ipcMain.handle('http', () => ({ error: 'réseau désactivé pour le test' }));
  });
  await page.goto('app://pronote/intranet');
  await page.waitForFunction(() => document.body.innerText.includes('Notes de l’intranet'), null, { timeout: 15000 });
  check('route intranet accessible sans profil configuré', page.url().startsWith('app://pronote/intranet'), page.url());

  await page.goto('app://pronote/licence');
  await page.waitForFunction(() => document.body.innerText.includes('MIT License'), null, { timeout: 15000 });
  check('route licence accessible sans profil configuré', page.url() === 'app://pronote/licence', page.url());

  await page.goto('app://pronote/');
  await page.waitForFunction(() => document.body.innerText.includes('Utiliser l’intranet'), null, { timeout: 15000 });
  check('redirection sans profil vers Bienvenue', page.url() === 'app://pronote/bienvenue', page.url());
  check('lien LICENCE présent sur Bienvenue', await page.evaluate(() => document.body.innerText.includes('LICENCE')));
  await page.evaluate(() => {
    localStorage.setItem('adeId', JSON.stringify('73758'));
    localStorage.setItem('settings', JSON.stringify({ name: 'Test', lastName: 'Utilisateur' }));
  });
  await page.reload();
  await page.waitForFunction(() => document.body.innerText.includes('Page d’accueil'), null, { timeout: 15000 });
  check('route initiale avec profil configuré', page.url() === 'app://pronote/', page.url());
  await page.goto('app://pronote/bienvenue');
  await page.waitForFunction(() => document.body.innerText.includes('Page d’accueil'), null, { timeout: 15000 });
  check('redirection avec profil vers accueil', page.url() === 'app://pronote/', page.url());
  check('accueil sans lien LICENCE', !(await page.evaluate(() => document.body.innerText.includes('LICENCE'))));

  // Accueil → EDT : le jour choisi est transmis à chaque « Tout voir », sans réinitialiser
  // la sélection lors d'une ouverture directe de l'onglet. Cours factices, aucun réseau.
  await main(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(420, 700));
  await page.evaluate(() => {
    const lesson = (offset) => {
      const start = new Date();
      start.setDate(start.getDate() + offset);
      start.setHours(8, 0, 0, 0);
      const end = new Date(start);
      end.setHours(10, 0, 0, 0);
      return {
        uid: `test-${offset}`, start: start.getTime(), end: end.getTime(), code: `R10${offset}`,
        subject: `Cours ${offset}`, fullName: `Cours ${offset}`, kind: 'TD', detail: '', room: 'D106', teacher: 'Test',
      };
    };
    localStorage.setItem('lessons', JSON.stringify([1, 2, 3, 4].map(lesson)));
  });
  await page.reload();
  const dayButton = () => page.getByRole('button')
    .filter({ hasText: /^(?:lun|mar|mer|jeu|ven|sam|dim)\. [0-9]{2} / }).first();
  const selectedDay = async () => (await dayButton().innerText()).trim();
  const waitPath = (pathname, text) => page.waitForFunction(
    ({ pathname: expected, text: label }) => location.pathname === expected && document.body.innerText.includes(label),
    { pathname, text }, { timeout: 15000 },
  );
  const homeButton = () => page.getByRole('button', { name: "Page d'accueil", exact: true });
  const timetableMore = () => page.getByRole('button', { name: /Tout voir/ }).nth(1);
  await dayButton().waitFor({ timeout: 15000 });
  const firstHomeDay = await selectedDay();
  await page.getByRole('button', { name: 'Suivant', exact: true }).click();
  await page.waitForTimeout(250);
  const homeDay = await selectedDay();
  await timetableMore().click();
  await waitPath('/edt', 'Emploi du temps');
  await page.waitForTimeout(350);
  const firstEdtDay = await selectedDay();
  check('« Tout voir » ouvre le jour choisi sur l’accueil', homeDay !== firstHomeDay && firstEdtDay === homeDay,
    JSON.stringify({ firstHomeDay, homeDay, firstEdtDay }));

  await page.getByRole('button', { name: 'Suivant', exact: true }).click();
  await page.waitForTimeout(250);
  const otherEdtDay = await selectedDay();
  await homeButton().click();
  await waitPath('/', 'Page d’accueil');
  await page.waitForTimeout(250);
  const preservedHomeDay = await selectedDay();
  await timetableMore().click();
  await waitPath('/edt', 'Emploi du temps');
  await page.waitForTimeout(350);
  const secondEdtDay = await selectedDay();
  check('le même jour est redemandé après un changement dans l’EDT',
    preservedHomeDay === homeDay && otherEdtDay !== homeDay && secondEdtDay === homeDay,
    JSON.stringify({ homeDay, preservedHomeDay, otherEdtDay, secondEdtDay }));

  await page.getByRole('button', { name: 'Suivant', exact: true }).click();
  await page.waitForTimeout(250);
  const directEdtDay = await selectedDay();
  await homeButton().click();
  await waitPath('/', 'Page d’accueil');
  await page.getByRole('button', { name: 'Ouvrir le menu', exact: true }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Emploi du temps', exact: true }).click();
  await waitPath('/edt', 'Emploi du temps');
  await page.waitForTimeout(350);
  check('une ouverture directe conserve le jour mémorisé dans l’EDT', (await selectedDay()) === directEdtDay,
    JSON.stringify({ directEdtDay, openedDay: await selectedDay() }));

  await main(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1280, 800));
  await page.goto('app://pronote/licence');
  await page.waitForFunction(() => document.body.innerText.includes('MIT License'), null, { timeout: 15000 });
  check('route licence accessible avec profil configuré', page.url() === 'app://pronote/licence', page.url());

  await page.goto('app://pronote/intranet');
  await page.waitForFunction(() => document.body.innerText.includes('Notes de l’intranet'), null, { timeout: 15000 });
  check('route intranet accessible avec profil configuré', page.url().startsWith('app://pronote/intranet'), page.url());

  check('aucune erreur dans la page', errors.length === 0, errors.join(' | '));
  await app.close();
  fs.rmSync(profile, { recursive: true, force: true });
  console.log(failures ? `\n${failures} échec(s)` : '\nTout est bon.');
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
