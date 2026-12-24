// Parcours complets de l'application avec un faux Supabase (aucun accès internet nécessaire).
// Lancer :  node tests/e2e.js     (nécessite : npm i -D playwright, puis npx playwright install chromium)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { FakeServer, clientScript } = require('./fake-supabase');

const WWW = path.join(__dirname, '..', 'www');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const results = []; let failed = 0;
const check = (name, ok, extra) => { results.push((ok ? 'OK   ' : 'FAIL ') + name + (ok ? '' : '  -> ' + (extra || ''))); if (!ok) failed++; };

(async () => {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
    const f = path.join(WWW, p);
    if (!f.startsWith(WWW) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
  }).listen(0);
  const url = 'http://localhost:' + server.address().port + '/';
  const fake = new FakeServer();
  const browser = await chromium.launch();
  const errors = [];
  async function device(name) {
    const ctx = await browser.newContext({ viewport: { width: 400, height: 820 }, serviceWorkers: 'block' });
    await ctx.exposeFunction('__srv', (uid, op, a) => fake.handle(uid, op, a));
    await ctx.addInitScript(clientScript);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(name + ': ' + e.message));
    await page.goto(url); return page;
  }
  const refresh = async (p) => { await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(500); };
  const text = async (p, sel) => (await p.textContent(sel)) || '';
  const submitSheet = async (p) => { await p.click('#sheetRoot button[type=submit]'); await p.waitForTimeout(500); };

  // ---- Maman crée la famille
  const mom = await device('maman');
  await mom.waitForSelector('[data-act=welcome]');
  check('écran d’accueil : rejoindre / créer', (await text(mom, '.intro')).includes('Rejoindre'));
  await mom.click('[data-act=welcome][data-m=create]');
  await mom.fill('#f-name', 'Maman'); await mom.click('button[type=submit]');
  await mom.waitForSelector('[data-form=wz2]');
  check('créer la famille : page 2 « Qui est dans ta famille ? »', (await text(mom, '.intro')).includes('Qui est dans ta famille') && (await mom.locator('.wdots i.on').count()) === 2);
  await mom.fill('#f-pn', 'Léo'); await mom.click('[data-act=wzAdd]'); await mom.waitForTimeout(200);
  await mom.fill('#f-pn', 'Amandine'); await mom.check('input[name=prole][value=adult]', { force: true }); await mom.click('[data-act=wzAdd]'); await mom.waitForTimeout(200);
  check('créer la famille : 2 personnes ajoutées à la liste', (await mom.locator('.wzrow').count()) === 3);
  await mom.click('button[type=submit]');
  await mom.waitForSelector('.codebig');
  await mom.waitForTimeout(800);
  check('créer la famille : Léo (enfant) et Amandine (adulte) créés', fake.t.members.some((m) => m.name === 'Léo' && m.role === 'child') && fake.t.members.some((m) => m.name === 'Amandine' && m.role === 'adult'));
  const code = (await text(mom, '.codebig')).trim();
  check('le code de famille s’affiche (ABC-123)', /^[A-Z0-9]{3}-[A-Z0-9]{3}$/.test(code), code);
  // membres
  await mom.click('[data-act=addMember]'); await mom.fill('#f-name', 'leo'); await submitSheet(mom);
  check('doublon de prénom refusé', (await text(mom, '#err')).length > 0 || (await mom.textContent('#toast')).length > 0);
  await mom.click('[data-act=closeSheet] >> nth=1').catch(() => {});
  await mom.keyboard.press('Escape');
  // tâches + récompense
  check('Famille adulte : ligne Réglages › (pas de réglages dépliés)', (await mom.locator('[data-act=page][data-p=settings]').count()) === 1 && (await mom.locator('[data-act=taskEdit]').count()) === 0);
  await mom.click('[data-act=page][data-p=settings]');
  const stx = await text(mom, 'main');
  check('Page Réglages adulte : tâches, récompenses, notifications, apparence, application', ['Tâches types','Récompenses','Notifications','Apparence','Application'].every(w => stx.includes(w)));
  await mom.click('[data-p=set-notifs]');
  const ntx = await text(mom, 'main');
  check('Page Notifications adulte : 4 interrupteurs', (await mom.locator('[data-act=notifPref]').count()) === 4 && ntx.includes('Demandes des enfants'));
  await mom.click('.backbtn');
  await mom.click('[data-p=set-tasks]');
  for (const [l, p] of [['Ranger sa chambre', 5], ['Mettre la table', 3], ['Sortir les poubelles', 4]]) {
    await mom.click('[data-act=taskEdit]:not([data-id])'); await mom.fill('#f-label', l); await mom.fill('#f-pts', String(p)); await submitSheet(mom);
  }
  check('3 tâches créées', fake.t.tasks.length === 3, fake.t.tasks.length);
  await mom.click('.backbtn'); await mom.click('[data-p=set-penalties]');
  await mom.click('[data-act=penaltyEdit]:not([data-id])'); await mom.fill('#f-label', 'Dispute'); await mom.fill('#f-pts', '10'); await submitSheet(mom);
  check('pénalité créée (10 points)', fake.t.penalties.length === 1 && fake.t.penalties[0].points === 10, JSON.stringify(fake.t.penalties));
  check('page Pénalités : la raison est listée', (await text(mom, 'main')).includes('Dispute'));
  await mom.click('.backbtn'); await mom.click('[data-p=set-tasks]');
  check('adulte : plus d’onglet Récompenses, 5 onglets', (await mom.locator('[data-tab=rewards]').count()) === 0 && (await mom.locator('.tabbar .tab').count()) === 5);
  await mom.click('.backbtn'); await mom.click('[data-p=set-rewards]');
  check('Réglages > Récompenses : bouton Ajouter avec bouton Ajouter', (await text(mom, '.rwsmall')).includes('Ajouter une récompense'));
  await mom.click('.rwsmall [data-act=rewardEdit]:not([data-id])');
  await mom.fill('#f-label', 'Film du soir'); await mom.fill('#f-cost', '10'); await submitSheet(mom);
  check('récompense créée', fake.t.rewards.length === 1);
  await mom.screenshot({ path: path.join(__dirname, 'out-rewards-adult.png') });

  // ---- Léo rejoint
  const kid = await device('leo');
  await kid.waitForSelector('#f-code');
  await kid.fill('#f-name', 'LÉO'); await kid.fill('#f-code', 'zzz-999'); await kid.click('button[type=submit]'); await kid.waitForTimeout(400);
  check('mauvais code refusé', (await text(kid, '#err')).includes('incorrect'));
  await kid.fill('#f-name', 'Inconnu'); await kid.fill('#f-code', code.toLowerCase()); await kid.click('button[type=submit]'); await kid.waitForTimeout(400);
  check('prénom inconnu refusé', (await text(kid, '#err')).includes('Aucun profil'));
  await kid.fill('#f-name', 'LÉO'); await kid.fill('#f-code', code.toLowerCase()); await kid.click('button[type=submit]');
  await kid.waitForSelector('.hero');
  check('Léo arrive avec le rôle enfant (pas d’onglet À valider)', (await kid.locator('[data-tab=approve]').count()) === 0 && (await text(kid, '.hi')).includes('Léo'));
  await kid.reload(); await kid.waitForSelector('.hero');
  check('connexion mémorisée après rechargement', (await text(kid, '.hi')).includes('Léo'));
  // Léo envoie une tâche
  await kid.click('[data-act=openEarn]');
  check('l’enfant choisit parmi les tâches des adultes', (await kid.locator('.taskopt').count()) === 3 && (await kid.locator('#sheetRoot input[type=text],#sheetRoot input[type=number]').count()) === 0);
  await kid.click('#sheetRoot button[type=submit]'); await kid.waitForTimeout(200);
  check('tâche obligatoire', (await text(kid, '#err')).includes('tâche'));
  await kid.check('input[name=task]', { force: true }); await kid.click('#sheetRoot button[type=submit]'); await kid.waitForTimeout(200);
  check('photo obligatoire', (await text(kid, '#err')).includes('photo'));
  await kid.setInputFiles('#f-photo', { name: 'p.png', mimeType: 'image/png', buffer: PNG }); await kid.waitForTimeout(500);
  await kid.screenshot({ path: path.join(__dirname, 'out-kid-earn.png') });
  await kid.click('#sheetRoot button[type=submit]'); await kid.waitForTimeout(700);
  const e0 = fake.t.entries[0];
  check('demande envoyée en attente, points et nom pris de la tâche', !!e0 && e0.status === 'pending' && e0.points === 3 && e0.label === 'Mettre la table', JSON.stringify(e0));
  check('photo enregistrée dans le stockage', Object.keys(fake.objects).length === 1);

  // ---- Maman valide
  await refresh(mom); await mom.click('[data-tab=approve]');
  await mom.waitForSelector('.phbox img', { timeout: 5000 });
  check('l’adulte voit la photo', true);
  await mom.screenshot({ path: path.join(__dirname, 'out-approve.png') });
  const pts = fake.t.entries[0].points;
  await mom.click('[data-act=decide][data-v=approved]'); await mom.waitForTimeout(700);
  check('validation : points comptés', fake.t.entries[0].status === 'approved');
  check('photo supprimée après décision', Object.keys(fake.objects).length === 0);
  await refresh(kid);
  check('Léo voit ses points', (await text(kid, '.big')).trim() === String(pts), await text(kid, '.big'));

  // ---- Récompense
  await kid.click('[data-tab=rewards]');
  check('récompense trop chère : encore X points', (await text(kid, '.reward')).includes('Encore'));
  await mom.click('[data-tab=home]');
  check('accueil adulte : bandeau, cartes enfants Donner/Retirer et raccourcis', (await text(mom, 'main')).includes('Tout est à jour') && (await mom.locator('.pc').count()) >= 2 && (await mom.locator('.kcard .kgive').count()) >= 1 && (await mom.locator('.tiles .tl').count()) === 4);
  await mom.click('.pc:has-text("Léo")'); await mom.click('#sheetRoot [data-act=adjust][data-sign="1"]');
  check('Donner : seulement les tâches, pas les pénalités', (await mom.locator('#sheetRoot .pickrow.bad').count()) === 0 && (await mom.locator('#sheetRoot .pickrow.good').count()) >= 1);
  await mom.click('#sheetRoot [data-act=adjPick][data-label=""]');
  await mom.fill('#f-pts', '10'); await mom.fill('#f-label', 'Bonus'); await submitSheet(mom);
  check('l’adulte ajoute des points directement', fake.t.entries.some((e) => e.label === 'Bonus' && e.status === 'approved'));
  await mom.click('.pc:has-text("Léo")'); await mom.click('#sheetRoot [data-act=adjust][data-sign="-1"]');
  check('Retirer : seulement les pénalités, pas les tâches', (await mom.locator('#sheetRoot .pickrow.good').count()) === 0 && (await mom.locator('#sheetRoot .pickrow.bad').count()) >= 1);
  await mom.click('#sheetRoot [data-act=adjPick].bad');
  check('pénalité : choisir la raison remplit motif et points et garde « Retirer »', (await mom.inputValue('#f-label')) === 'Dispute' && (await mom.inputValue('#f-pts')) === '10' && (await mom.inputValue('input[name=sign]')) === '-1');
  await submitSheet(mom);
  check('pénalité appliquée : −10 points pour Léo', fake.t.entries.some((e) => e.label === 'Dispute' && e.points === -10 && e.status === 'approved'), JSON.stringify(fake.t.entries.map(e=>[e.label,e.points])));
  await mom.click('.pc:has-text("Léo")'); await mom.click('#sheetRoot [data-act=adjust][data-sign="1"]');
  await mom.click('#sheetRoot [data-act=adjPick][data-label=""]');
  await mom.fill('#f-pts', '10'); await mom.fill('#f-label', 'Pardon'); await submitSheet(mom);
  await refresh(kid); await kid.click('[data-act=redeemAsk]'); await kid.click('[data-act=redeemGo]'); await kid.waitForTimeout(600);
  check('l’enfant demande la récompense (en attente)', fake.t.redemptions[0] && fake.t.redemptions[0].status === 'pending');
  await refresh(mom); await mom.click('[data-tab=approve]');
  await mom.click('[data-act=decide][data-kind=redemptions][data-v=approved]'); await mom.waitForTimeout(600);
  check('l’adulte valide la récompense', fake.t.redemptions[0].status === 'approved');
  await refresh(kid); await kid.click('[data-tab=home]');
  check('solde de Léo après récompense', (await text(kid, '.big')).trim() === String(pts + 10 - 10), await text(kid, '.big'));
  check('récompense validée affichée en grand chez l’enfant', (await text(kid, '.prize')).includes('Bravo'));
  await kid.click('[data-act=rewardUsed]'); await kid.waitForTimeout(600); await refresh(kid);
  check('bouton Récupérée : enregistré et carte disparue', !!fake.t.redemptions[0].used_at && (await kid.$('.prize')) === null);

  try {
  // ---- Avatar
  await kid.click('[data-tab=me]'); await kid.click('[data-act=avatarEdit]:has-text("Mon avatar")');
  check('éditeur d’avatar ouvert', (await text(kid, '#sheetRoot')).includes('Forme du visage'));
  await kid.waitForTimeout(900); await kid.screenshot({ path: path.join(__dirname, 'out-ed1.png') });
  await kid.evaluate(() => { document.querySelector('#sheetRoot .sheet').dataset.keep = '1'; });
  await kid.click('#sheetRoot [data-act=avTab][data-tab=hair]'); await kid.click('#sheetRoot .avopt:has-text("Pointus")');
  check('l’éditeur ne se recrée pas à chaque choix (pas de saut)', (await kid.locator('#sheetRoot .sheet[data-keep="1"]').count()) === 1);
  check('un seul choix surligné pour la coupe', (await kid.locator('#sheetRoot .avopt.on').count()) === 1 && (await text(kid, '#sheetRoot .avopt.on')).includes('Pointus')); await kid.screenshot({ path: path.join(__dirname, 'out-ed2.png') });
  await kid.click('#sheetRoot [data-act=avTab][data-tab=acc]'); await kid.click('#sheetRoot .avopt:has-text("Couronne")');
  await kid.click('#sheetRoot [data-act=avSave]'); await kid.waitForTimeout(600);
  const leoAv = fake.t.members.find((m) => m.name === 'Léo').avatar;
  check('avatar enregistré (coiffure + accessoire)', leoAv && JSON.parse(leoAv).h === 4 && JSON.parse(leoAv).ha === 6, String(leoAv));
  check('avatar affiché en haut', (await kid.locator('.topbar .avatar.pic svg').count()) === 1);
  await kid.screenshot({ path: path.join(__dirname, 'out-avatar.png') });
  await kid.click('.topbar .avbtn');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FABJADq0o3cVqAAAAAElFTkSuQmCC', 'base64');
  await kid.setInputFiles('#f-avphoto', { name: 'p.png', mimeType: 'image/png', buffer: png }); await kid.waitForTimeout(500);
  await kid.click('#sheetRoot [data-act=avSave]'); await kid.waitForTimeout(600);
  check('photo de profil enregistrée', String(fake.t.members.find((m) => m.name === 'Léo').avatar).startsWith('data:image/jpeg;base64,'));
  check('photo affichée', (await kid.locator('.topbar .avatar.pic img').count()) === 1);
  await kid.click('.topbar .avbtn'); await kid.click('#sheetRoot [data-act=avMode][data-mode=avatar]'); await kid.click('#sheetRoot [data-act=avSave]'); await kid.waitForTimeout(500);
  await mom.click('[data-tab=family]'); await mom.click('.mrow:has-text("Léo") [data-act=editMember]'); await mom.click('#sheetRoot [data-act=avatarEdit]');
  await mom.click('#sheetRoot [data-act=avTab][data-tab=hair]'); await mom.click('#sheetRoot .avopt:has-text("Afro")'); await mom.click('#sheetRoot [data-act=avSave]'); await mom.waitForTimeout(500);
  check('un adulte peut changer l’avatar d’un enfant', JSON.parse(fake.t.members.find((m) => m.name === 'Léo').avatar).h === 12);
  } catch (e) { check('bloc avatar (serveur de test ancien)', false, String(e.message).slice(0, 60)); await kid.keyboard.press('Escape').catch(() => {}); await mom.keyboard.press('Escape').catch(() => {}); }
  await mom.click('[data-tab=family]');
  const famTxt = await text(mom, 'main');
  check('Famille adulte : partie « Toi » avec niveau, objectif, historique, sans badges', famTxt.includes('Toi') && famTxt.includes('Niveau') && famTxt.includes('Mon objectif') && famTxt.includes('Mon historique') && !famTxt.includes('Badges'), famTxt.slice(0, 120));
  check('« Toi » placée entre Membres et Réglages', famTxt.indexOf('Membres') < famTxt.indexOf('Toi') && famTxt.indexOf('Toi') < famTxt.indexOf('Réglages'));
  await mom.screenshot({ path: path.join(__dirname, 'out-famille-toi.png'), fullPage: true });
  await mom.click('[data-tab=home]');

  // ---- Calendrier
  await mom.click('[data-tab=cal]');
  check('adulte : bouton Ajouter au planning', (await mom.locator('[data-act=evNew]').count()) === 1);
  await mom.click('[data-act=evNew]');
  check('planifier : 3 pages, la page 1 (qui + répétition) est visible en premier', (await mom.locator('#sheetRoot .wpage:not([hidden])').getAttribute('data-p')) === '1' && (await mom.locator('#sheetRoot .wdots i').count()) === 3);
  await mom.check('#sheetRoot input[name=who] >> nth=0');
  await mom.click('#sheetRoot [data-act=wnext]');
  await mom.locator('#sheetRoot label.taskopt:has-text("Mettre la table") input').check();
  await mom.click('#sheetRoot .wpage[data-p="2"] [data-act=wnext]');
  await mom.fill('#f-time', '18:30');
  await mom.click('#sheetRoot button[type=submit]'); await mom.waitForTimeout(700);
  const evs = fake.t.events;
  check('événement créé avec heure et personne', evs.length === 1 && evs[0].title === 'Mettre la table' && evs[0].start_time === '18:30:00' && evs[0].member_ids.length === 1, JSON.stringify(evs));
  await mom.screenshot({ path: path.join(__dirname, 'out-cal-adult.png') });
  check('le planning affiche la tâche', (await text(mom, 'main')).includes('Mettre la table') && (await text(mom, 'main')).includes('18:30'));
  await mom.click('[data-act=evNew]'); await mom.click('#sheetRoot [data-act=wnext]'); await mom.waitForTimeout(300);
  check('refus sans personne (page 1 bloquée)', fake.t.events.length === 1 && (await text(mom, '#sheetRoot')).includes('au moins une personne') && (await mom.locator('#sheetRoot .wpage:not([hidden])').getAttribute('data-p')) === '1');
  // ---- Répétition
  check('formulaire : choix Répéter (4 boutons)', (await mom.locator('#sheetRoot input[name=repeat]').count()) === 4);
  await mom.check('#sheetRoot input[name=who] >> nth=0');
  await mom.locator('#sheetRoot input[name=repeat][value=week]').check({ force: true });
  await mom.click('#sheetRoot [data-act=wnext]');
  await mom.locator('#sheetRoot input[name=task][value=""]').check({ force: true });
  await mom.fill('#f-title', 'Sortir le chien');
  await mom.click('#sheetRoot .wpage[data-p="2"] [data-act=wnext]');
  await mom.click('#sheetRoot button[type=submit]'); await mom.waitForTimeout(700);
  const rep = fake.t.events.find((x) => x.title === 'Sortir le chien');
  check('événement répété chaque semaine enregistré', rep && rep.repeat === 'week', JSON.stringify(rep));
  check('liste : affiche « Chaque semaine »', (await text(mom, 'main')).includes('Chaque semaine'));
  const d0 = new Date(rep.day + 'T12:00:00'), d7 = new Date(d0.getTime() + 7 * 864e5), d8 = new Date(d0.getTime() + 8 * 864e5);
  const dk = (d) => d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  const goDay = async (d) => { const k = dk(d); if (!(await mom.locator('[data-day="' + k + '"]').count())) await mom.click('[data-act=calNext]'); await mom.click('[data-day="' + k + '"]'); await mom.waitForTimeout(250); return text(mom, 'main'); };
  check('revient 7 jours plus tard', (await goDay(d7)).includes('Sortir le chien'));
  check('pas le lendemain de cette semaine-là', !(await goDay(d8)).includes('Sortir le chien'));
  await mom.screenshot({ path: path.join(__dirname, 'out-cal-repeat.png') });
  await mom.click('#sheetRoot .close').catch(() => {}); await mom.waitForTimeout(250);
  await refresh(kid); await kid.click('[data-tab=cal]'); await kid.waitForTimeout(400);
  const kidCal = await text(kid, 'main');
  check('enfant : voit le planning sans pouvoir ajouter', kidCal.includes('Mettre la table') && (await kid.locator('[data-act=evNew],[data-act=evEdit]').count()) === 0, kidCal.slice(0, 160));
  await kid.screenshot({ path: path.join(__dirname, 'out-cal.png') });
  await kid.click('[data-tab=home]');

  // ---- Onglet Moi
  check('enfant : 5 onglets dont Planning au centre', (await kid.locator('.tabbar .tab').count()) === 5 && (await kid.locator('.tabbar .tab').nth(2).getAttribute('data-tab')) === 'cal');
  await kid.click('[data-tab=me]');
  const meTxt = await text(kid, 'main');
  check('Moi : niveau, série, badges, historique', ['Niveau', 'Série', 'Badges', 'Mon historique'].every((k) => meTxt.includes(k)), meTxt.slice(0, 200));
  await kid.click('[data-act=goalSet]'); await kid.waitForTimeout(600);
  check('Moi : objectif enregistré', !!fake.t.members.find((m) => m.name === 'Léo').goal_reward_id);
  await kid.screenshot({ path: path.join(__dirname, 'out-moi.png') });
  await kid.click('[data-act=page][data-p=settings]');
  check('enfant : Réglages sans tâches ni récompenses', !(await text(kid, 'main')).includes('Tâches types'));
  await kid.click('[data-p=set-notifs]');
  check('Notifications enfant : 3 interrupteurs, sans demandes', (await kid.locator('[data-act=notifPref]').count()) === 3 && !(await text(kid, 'main')).includes('Demandes des enfants'));
  await kid.click('.backbtn');
  await kid.click('[data-p=set-theme]');
  check('Réglages > Apparence', (await kid.locator('.themecard [data-act=theme]').count()) === 3);
  await kid.click('.themecard [data-v=dark]'); await kid.waitForTimeout(200);
  check('mode sombre appliqué et mémorisé', (await kid.getAttribute('html', 'data-theme')) === 'dark' && (await kid.evaluate(() => localStorage.getItem('pf-theme'))) === 'dark');
  await kid.click('.themecard [data-v=light]'); await kid.waitForTimeout(200);
  check('mode clair appliqué', (await kid.getAttribute('html', 'data-theme')) === 'light');
  await kid.click('.themecard [data-v=auto]'); await kid.waitForTimeout(200);
  check('mode auto : plus de réglage forcé', (await kid.getAttribute('html', 'data-theme')) === null && (await kid.evaluate(() => localStorage.getItem('pf-theme'))) === null);
  await kid.click('[data-tab=me]');
  await kid.click('[data-act=goalClear]'); await kid.waitForTimeout(400);
  await kid.click('[data-tab=home]');

  // ---- Classement
  await kid.click('[data-tab=rank]');
  check('classement avec « (toi) »', (await text(kid, '.rname >> nth=0') + (await kid.content())).includes('(toi)'));
  await kid.click('[data-act=rank][data-p=all]');
  check('classement : période Total', (await text(kid, '.card')).includes('depuis le début'));
  // l'enfant touche une personne du classement : derniers points gagnés, sans boutons d'adulte
  await kid.click('button.rrow >> nth=0'); await kid.waitForTimeout(300);
  const ro = await text(kid, '#sheetRoot');
  check('enfant : fiche en lecture seule avec derniers points', ro.includes('Derniers points gagnés') && !ro.includes('Retirer') && !ro.includes('Supprimer'));
  await kid.click('[data-act=closeSheet] >> nth=1').catch(() => {}); await kid.waitForTimeout(300);

  // ---- Cagnottes
  {
    const famId = fake.t.families[0].id;
    const leoId = fake.t.members.find((m) => m.name === 'Léo').id, momId = fake.t.members.find((m) => m.name === 'Maman').id;
    const addPts = (mid, n) => fake.t.entries.push({ id: 'seed-' + Math.random(), family_id: famId, member_id: mid, label: 'Seed', points: n, status: 'approved', created_by: momId, created_at: new Date().toISOString(), decided_at: new Date().toISOString() });
    addPts(leoId, 17); addPts(momId, 30);
    const closeIt = async (p) => { await p.click('#sheetRoot .close').catch(() => {}); await p.waitForTimeout(250); };
    const bigOf = async (p) => (await text(p, '.big')).trim();
    await refresh(kid); await kid.click('[data-tab=home]'); await refresh(mom); await mom.click('[data-tab=home]');
    check('Léo a 20 points', (await bigOf(kid)) === '20', await bigOf(kid));
    check('bouton « Regrouper nos points » chez l’enfant', (await kid.locator('.hero [data-act=potNew]').count()) === 1);
    await kid.click('.hero [data-act=potNew]'); await kid.waitForSelector('#f-amount');
    check('création : les autres membres sont invités par défaut', (await kid.locator('#sheetRoot input[name=inv]:checked').count()) === 2);
    await kid.fill('#f-name', 'Parc'); await kid.fill('#f-amount', '15'); await submitSheet(kid);
    const pot1 = fake.t.pots[0];
    check('cagnotte d’un enfant : en attente d’un adulte', !!pot1 && pot1.status === 'pending', JSON.stringify(pot1));
    await refresh(kid);
    check('les 15 points sont mis de côté chez Léo', (await bigOf(kid)) === '5', await bigOf(kid));
    await refresh(mom); await mom.click('[data-tab=approve]');
    check('l’adulte voit la cagnotte à valider', (await text(mom, 'main')).includes('Cagnottes à valider'));
    await mom.click('[data-act=potApprove]'); await mom.waitForTimeout(600);
    check('l’adulte valide la cagnotte', pot1.status === 'active');
    await mom.click('[data-tab=home]'); await mom.click('.potopen'); await mom.waitForSelector('[data-act=potRewardEdit]');
    await mom.click('.potacts [data-act=potRewardEdit], #sheetRoot > .sheet > [data-act=potRewardEdit]').catch(() => {});
    if (!(await mom.locator('#f-cost').count())) await mom.click('[data-act=potRewardEdit]:not([data-id])');
    await mom.fill('#f-label', 'Parc de jeux'); await mom.fill('#f-cost', '30'); await submitSheet(mom);
    await mom.click('[data-act=potRewardEdit]:not([data-id])'); await mom.fill('#f-label', 'Cinéma'); await mom.fill('#f-cost', '100'); await submitSheet(mom);
    check('l’adulte ajoute des récompenses à la cagnotte', fake.t.pot_rewards.length === 2, fake.t.pot_rewards.length);
    await closeIt(mom);
    check('l’adulte voit l’invitation', (await mom.locator('[data-act=potJoin]').count()) >= 1);
    await mom.click('.invite [data-act=potJoin]'); await mom.fill('#f-amount', '15'); await submitSheet(mom);
    check('l’adulte participe avec 15 points', fake.t.pot_members.some((x) => x.member_id === momId && x.status === 'in' && x.amount === 15));
    await closeIt(mom);
    await refresh(kid); await kid.click('.potopen'); await kid.waitForSelector('.potrw');
    check('l’enfant voit les récompenses et ce qui manque pour le cinéma', (await text(kid, '#sheetRoot')).includes('Encore 70'));
    await kid.click('[data-act=potChoose]'); await kid.waitForTimeout(600);
    check('choix de l’enfant : à valider par un adulte', pot1.status === 'claiming', pot1.status);
    await closeIt(kid);
    await refresh(mom); await mom.click('[data-tab=approve]');
    check('l’adulte voit le choix à valider', (await text(mom, 'main')).includes('Choix de cagnotte à valider'));
    await mom.click('[data-act=potClaimOk]'); await mom.waitForTimeout(600);
    check('cagnotte terminée, 30 points dépensés', pot1.status === 'done' && fake.t.pot_members.filter((x) => x.pot_id === pot1.id && x.status === 'in').reduce((a, x) => a + x.amount, 0) === 30);
    await refresh(kid); await kid.click('[data-tab=home]');
    check('carte Bravo chez l’enfant', (await text(kid, '.prize')).includes('Parc de jeux'));
    await kid.click('[data-act=potUsed]'); await kid.waitForTimeout(600); await refresh(kid);
    check('bouton Récupérée de la cagnotte', !!pot1.used_at && (await kid.locator('.prize').count()) === 0);
    // annulation + participation partielle
    await mom.click('[data-tab=home]'); await mom.click('.section-title [data-act=potNew]'); await mom.waitForSelector('#f-amount');
    await mom.fill('#f-name', 'Sortie'); await mom.fill('#f-amount', '5'); await submitSheet(mom);
    const pot2 = fake.t.pots[1];
    check('cagnotte d’un adulte : active tout de suite', !!pot2 && pot2.status === 'active');
    await refresh(kid); await kid.click('.invite [data-act=potJoin]'); await kid.fill('#f-amount', '3'); await submitSheet(kid);
    await closeIt(kid); await refresh(kid);
    check('participation partielle : 3 points mis de côté', (await bigOf(kid)) === '2', await bigOf(kid));
    await mom.click('[data-tab=home]'); await mom.click('.potopen'); await mom.click('[data-act=potCancelAsk]'); await mom.click('[data-act=potCancelGo]'); await mom.waitForTimeout(600);
    check('annulation : cagnotte annulée', pot2.status === 'cancelled');
    await refresh(kid);
    check('annulation : les points sont rendus', (await bigOf(kid)) === '5', await bigOf(kid));
    await closeIt(mom); await closeIt(kid); await kid.click('[data-tab=home]').catch(() => {});
    await mom.click('[data-tab=rank]');
    check('classement : podium avec champion', (await mom.locator('.podium .pod').count()) >= 2 && (await text(mom, '.crown')).includes('Champion'));
    await mom.screenshot({ path: path.join(__dirname, 'out-rank-podium.png') });
    await mom.click('[data-tab=home]');
    await kid.screenshot({ path: path.join(__dirname, 'out-kid-pots.png') });
  }

  // ---- Amandine (adulte)
  const ama = await device('amandine');
  await ama.fill('#f-name', 'amandine'); await ama.fill('#f-code', code); await ama.click('button[type=submit]');
  await ama.waitForSelector('.topbar');
  check('Amandine arrive avec le rôle adulte', (await ama.locator('[data-tab=approve]').count()) === 1 && (await ama.locator('[data-tab=family]').count()) === 1);

  // ---- Rôle et garde-fous
  await mom.click('[data-tab=family]'); await mom.click('.mrow:has-text("Amandine") [data-act=editMember]');
  await mom.check('input[name=role][value=child]', { force: true }); await submitSheet(mom);
  check('l’adulte peut changer un rôle', fake.t.members.find((m) => m.name === 'Amandine').role === 'child');
  await mom.click('.mrow:has-text("Maman") [data-act=editMember]'); await mom.check('input[name=role][value=child]', { force: true }); await submitSheet(mom);
  check('on ne peut pas retirer le rôle adulte à soi-même', fake.t.members.find((m) => m.name === 'Maman').role === 'adult');
  await mom.keyboard.press('Escape');

  // ---- Quitter puis rejoindre
  await kid.click('[data-act=logout]'); await kid.waitForSelector('#f-code');
  check('quitter ramène à l’accueil', true);
  await kid.fill('#f-name', 'Léo'); await kid.fill('#f-code', code); await kid.click('button[type=submit]'); await kid.waitForSelector('.hero');
  check('on peut rejoindre à nouveau', (await text(kid, '.hi')).includes('Léo'));

  // ---- Supprimer un membre
  await mom.click('.mrow:has-text("Amandine") [data-act=editMember]'); await mom.click('[data-act=delaskThing]'); await mom.click('[data-act=memberDelGo]'); await mom.waitForTimeout(600);
  check('suppression d’un membre', !fake.t.members.some((m) => m.name === 'Amandine'));

  // ---- Supprimer la famille
  await mom.screenshot({ path: path.join(__dirname, 'out-family.png') });
  await mom.click('[data-tab=family]'); await mom.click('[data-act=page][data-p=settings]'); await mom.click('[data-p=set-app]');
  await mom.click('[data-act=deleteFamilyAsk]'); await mom.fill('#f-confirm', 'oups'); await submitSheet(mom);
  check('suppression demande la confirmation', fake.t.families.length === 1);
  await mom.fill('#f-confirm', 'supprimer'); await submitSheet(mom);
  check('famille supprimée avec ses données', fake.t.families.length === 0 && fake.t.members.length === 0 && fake.t.entries.length === 0);
  check('retour à l’écran d’accueil', await mom.locator('[data-act=welcome]').count() === 2);
  await refresh(kid);
  check('l’appareil de Léo revient à l’accueil après suppression', await kid.locator('#f-code').count() === 1);

  check('aucune erreur JavaScript', errors.length === 0, errors.join(' | '));
  console.log(results.join('\n')); console.log(failed ? `\n${failed} test(s) en échec` : '\nTous les tests passent');
  await browser.close(); server.close(); process.exit(failed ? 1 : 0);
})().catch((e) => { console.log(results.join('\n')); console.error('ERREUR TEST:', e.message); process.exit(2); });
