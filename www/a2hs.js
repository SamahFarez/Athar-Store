/* Athar \u00b7 "Add to home screen" helper.
   - Android (Chrome, Samsung\u2026): real one-tap install when the browser allows it.
   - iPhone / iPad: Apple doesn't let a website add itself, so this shows a picture guide
     with an arrow pointing at the button to tap.
   Used by Athar's website and by every app's website (added automatically by website.yml).
   <script src=".../a2hs.js" data-auto defer></script>  \u2192 shows a small button by itself.   */
(function () {
  if (window.AtharA2HS) return;
  var UA = navigator.userAgent || '';
  var IOS = /iphone|ipad|ipod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var ANDROID = /android/i.test(UA);
  var INAPP = /FBAN|FBAV|Instagram|Line\/|Snapchat|TikTok|musical_ly|Twitter|LinkedInApp|GSA\//i.test(UA);
  var IOS_CHROME = IOS && /CriOS/i.test(UA), IOS_OTHER = IOS && /FxiOS|EdgiOS|OPiOS/i.test(UA);
  function standalone() { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } }
  function native() { try { return !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()); } catch (e) { return false; } }
  var L = (function () {
    var l = (document.documentElement.lang || navigator.language || 'en').slice(0, 2).toLowerCase();
    try { var s = localStorage.getItem('at-lang'); if (s) l = JSON.parse(s); } catch (e) {}
    return l === 'ar' || l === 'fr' ? l : 'en';
  })();
  var T = {
    en: { btn: 'Add to home screen', title: 'Add {name} to your home screen', sub: 'It will open like an app, with its own icon.',
      i1: 'Tap \u2022\u2022\u2022 at the bottom of Safari (or the Share button \u2b06\ufe0e if you see it).', i2: 'Tap \u201cShare\u201d.',
      i3: 'Scroll down and tap \u201cAdd to Home Screen\u201d.', i4: 'Keep \u201cOpen as Web App\u201d on, then tap \u201cAdd\u201d.',
      c1: 'Tap the Share button \u2b06\ufe0e at the top, next to the address.', c3: 'Tap \u201cAdd to Home Screen\u201d, then \u201cAdd\u201d.',
      app1: 'This page is open inside another app. Open it in Safari first:', copy: 'Copy the link', copied: 'Link copied: open Safari and paste it.',
      a1: 'Tap \u22ee at the top right of the browser.', a2: 'Tap \u201cAdd to Home screen\u201d or \u201cInstall app\u201d.', a3: 'Tap \u201cAdd\u201d or \u201cInstall\u201d.',
      here: 'The button is here', ok: 'OK', later: 'Not now', done: 'Added! You can find it on your home screen.' },
    fr: { btn: 'Ajouter \u00e0 l\u2019\u00e9cran d\u2019accueil', title: 'Ajoutez {name} \u00e0 votre \u00e9cran d\u2019accueil', sub: 'Elle s\u2019ouvrira comme une appli, avec sa propre ic\u00f4ne.',
      i1: 'Touchez \u2022\u2022\u2022 en bas de Safari (ou le bouton Partager \u2b06\ufe0e si vous le voyez).', i2: 'Touchez \u00ab Partager \u00bb.',
      i3: 'Descendez et touchez \u00ab Sur l\u2019\u00e9cran d\u2019accueil \u00bb.', i4: 'Laissez \u00ab Ouvrir comme app web \u00bb activ\u00e9, puis touchez \u00ab Ajouter \u00bb.',
      c1: 'Touchez le bouton Partager \u2b06\ufe0e en haut, \u00e0 c\u00f4t\u00e9 de l\u2019adresse.', c3: 'Touchez \u00ab Sur l\u2019\u00e9cran d\u2019accueil \u00bb, puis \u00ab Ajouter \u00bb.',
      app1: 'Cette page est ouverte dans une autre appli. Ouvrez-la d\u2019abord dans Safari :', copy: 'Copier le lien', copied: 'Lien copi\u00e9 : ouvrez Safari et collez-le.',
      a1: 'Touchez \u22ee en haut \u00e0 droite du navigateur.', a2: 'Touchez \u00ab Ajouter \u00e0 l\u2019\u00e9cran d\u2019accueil \u00bb ou \u00ab Installer l\u2019appli \u00bb.', a3: 'Touchez \u00ab Ajouter \u00bb ou \u00ab Installer \u00bb.',
      here: 'Le bouton est ici', ok: 'OK', later: 'Plus tard', done: 'Ajout\u00e9e ! Elle est sur votre \u00e9cran d\u2019accueil.' },
    ar: { btn: '\u0623\u0636\u0641\u0647 \u0625\u0644\u0649 \u0627\u0644\u0634\u0627\u0634\u0629 \u0627\u0644\u0631\u0626\u064a\u0633\u064a\u0629', title: '\u0623\u0636\u0641 {name} \u0625\u0644\u0649 \u0634\u0627\u0634\u062a\u0643 \u0627\u0644\u0631\u0626\u064a\u0633\u064a\u0629', sub: '\u0633\u064a\u0641\u062a\u062d \u0643\u062a\u0637\u0628\u064a\u0642\u060c \u0628\u0623\u064a\u0642\u0648\u0646\u0629 \u062e\u0627\u0635\u0629 \u0628\u0647.',
      i1: '\u0627\u0636\u063a\u0637 \u2022\u2022\u2022 \u0623\u0633\u0641\u0644 Safari (\u0623\u0648 \u0632\u0631 \u0627\u0644\u0645\u0634\u0627\u0631\u0643\u0629 \u2b06\ufe0e \u0625\u0646 \u0638\u0647\u0631 \u0644\u0643).', i2: '\u0627\u0636\u063a\u0637 \u00ab\u0645\u0634\u0627\u0631\u0643\u0629\u00bb.',
      i3: '\u0627\u0646\u0632\u0644 \u0644\u0644\u0623\u0633\u0641\u0644 \u0648\u0627\u0636\u063a\u0637 \u00ab\u0625\u0636\u0627\u0641\u0629 \u0625\u0644\u0649 \u0627\u0644\u0634\u0627\u0634\u0629 \u0627\u0644\u0631\u0626\u064a\u0633\u064a\u0629\u00bb.', i4: '\u0627\u062a\u0631\u0643 \u00ab\u0641\u062a\u062d \u0643\u062a\u0637\u0628\u064a\u0642 \u0648\u064a\u0628\u00bb \u0645\u0641\u0639\u0651\u0644\u064b\u0627\u060c \u062b\u0645 \u0627\u0636\u063a\u0637 \u00ab\u0625\u0636\u0627\u0641\u0629\u00bb.',
      c1: '\u0627\u0636\u063a\u0637 \u0632\u0631 \u0627\u0644\u0645\u0634\u0627\u0631\u0643\u0629 \u2b06\ufe0e \u0641\u064a \u0627\u0644\u0623\u0639\u0644\u0649 \u0628\u062c\u0627\u0646\u0628 \u0627\u0644\u0639\u0646\u0648\u0627\u0646.', c3: '\u0627\u0636\u063a\u0637 \u00ab\u0625\u0636\u0627\u0641\u0629 \u0625\u0644\u0649 \u0627\u0644\u0634\u0627\u0634\u0629 \u0627\u0644\u0631\u0626\u064a\u0633\u064a\u0629\u00bb \u062b\u0645 \u00ab\u0625\u0636\u0627\u0641\u0629\u00bb.',
      app1: '\u0647\u0630\u0647 \u0627\u0644\u0635\u0641\u062d\u0629 \u0645\u0641\u062a\u0648\u062d\u0629 \u062f\u0627\u062e\u0644 \u062a\u0637\u0628\u064a\u0642 \u0622\u062e\u0631. \u0627\u0641\u062a\u062d\u0647\u0627 \u0623\u0648\u0644\u064b\u0627 \u0641\u064a Safari:', copy: '\u0646\u0633\u062e \u0627\u0644\u0631\u0627\u0628\u0637', copied: '\u062a\u0645 \u0646\u0633\u062e \u0627\u0644\u0631\u0627\u0628\u0637: \u0627\u0641\u062a\u062d Safari \u0648\u0627\u0644\u0635\u0642\u0647.',
      a1: '\u0627\u0636\u063a\u0637 \u22ee \u0623\u0639\u0644\u0649 \u064a\u0645\u064a\u0646 \u0627\u0644\u0645\u062a\u0635\u0641\u062d.', a2: '\u0627\u0636\u063a\u0637 \u00ab\u0625\u0636\u0627\u0641\u0629 \u0625\u0644\u0649 \u0627\u0644\u0634\u0627\u0634\u0629 \u0627\u0644\u0631\u0626\u064a\u0633\u064a\u0629\u00bb \u0623\u0648 \u00ab\u062a\u062b\u0628\u064a\u062a \u0627\u0644\u062a\u0637\u0628\u064a\u0642\u00bb.', a3: '\u0627\u0636\u063a\u0637 \u00ab\u0625\u0636\u0627\u0641\u0629\u00bb \u0623\u0648 \u00ab\u062a\u062b\u0628\u064a\u062a\u00bb.',
      here: '\u0627\u0644\u0632\u0631 \u0647\u0646\u0627', ok: '\u062d\u0633\u0646\u064b\u0627', later: '\u0644\u064a\u0633 \u0627\u0644\u0622\u0646', done: '\u062a\u0645\u062a \u0627\u0644\u0625\u0636\u0627\u0641\u0629! \u0633\u062a\u062c\u062f\u0647 \u0639\u0644\u0649 \u0634\u0627\u0634\u062a\u0643 \u0627\u0644\u0631\u0626\u064a\u0633\u064a\u0629.' }
  }[L];
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; });
  window.addEventListener('appinstalled', function () { deferred = null; hidePill(); toast(T.done); });

  var css = '.a2-veil{position:fixed;inset:0;background:rgba(4,18,20,.72);z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}' +
    '.a2-card{background:#fffaf1;color:#1b2a2b;width:100%;max-width:520px;border-radius:24px 24px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom,0px));box-shadow:0 -8px 30px rgba(0,0,0,.25)}' +
    '.a2-top .a2-card{border-radius:0 0 24px 24px;padding-top:calc(18px + env(safe-area-inset-top,0px))}.a2-top{align-items:flex-start}' +
    '.a2-h{display:flex;gap:12px;align-items:center;margin-bottom:10px}.a2-h img{width:52px;height:52px;border-radius:14px;flex:none;box-shadow:0 2px 6px rgba(0,0,0,.15)}' +
    '.a2-h b{display:block;font-size:18px;line-height:1.25}.a2-h span{display:block;font-size:14px;color:#6b665c}' +
    '.a2-s{list-style:none;margin:0;padding:0}.a2-s li{display:grid;grid-template-columns:34px 1fr;gap:10px;align-items:center;padding:7px 0;font-size:15.5px}' +
    '.a2-s li i{width:34px;height:34px;border-radius:50%;background:#0e4a50;color:#fff;font-style:normal;font-weight:700;display:grid;place-items:center}' +
    '.a2-b{display:flex;gap:8px;margin-top:12px}.a2-b button{flex:1;min-height:48px;border-radius:24px;border:0;font:600 16px system-ui,sans-serif;background:#0e4a50;color:#fff}' +
    '.a2-b button.g{background:transparent;color:#0e4a50;border:1.5px solid #e3d6c2}' +
    '.a2-arrow{position:fixed;z-index:2147483001;color:#ffd36b;text-align:center;font:700 15px system-ui,sans-serif;pointer-events:none;animation:a2b 1s ease-in-out infinite;text-shadow:0 1px 4px rgba(0,0,0,.6)}' +
    '.a2-arrow svg{display:block;margin:0 auto;width:46px;height:46px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.5))}' +
    '@keyframes a2b{50%{transform:translateY(8px)}}.a2-up{animation-name:a2u}@keyframes a2u{50%{transform:translateY(-8px)}}' +
    '.a2-pill{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147482999;display:flex;align-items:center;gap:8px;background:#0e4a50;color:#fff;border:0;border-radius:26px;padding:12px 18px 12px 14px;font:600 15px system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.3);white-space:nowrap}' +
    '.a2-pill svg{width:22px;height:22px}.a2-pill .x{margin-left:6px;opacity:.7;font-size:18px;padding:0 4px}' +
    '.a2-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#0e4a50;color:#fff;padding:10px 16px;border-radius:20px;z-index:2147483002;font:15px system-ui,sans-serif;max-width:90vw;text-align:center}' +
    '[dir=rtl] .a2-pill .x{margin-left:0;margin-right:6px}' +
    '@media (prefers-reduced-motion:reduce){.a2-arrow{animation:none}}';
  function addCss() { if (document.getElementById('a2-css')) return; var s = document.createElement('style'); s.id = 'a2-css'; s.textContent = css; document.head.appendChild(s); }
  function el(h) { var d = document.createElement('div'); d.innerHTML = h; return d.firstChild; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(t) { addCss(); var d = el('<div class="a2-toast"></div>'); d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3500); }
  var ARROW = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 3h2v13.2l4.6-4.6 1.4 1.4-7 7-7-7 1.4-1.4 4.6 4.6z"/></svg>';
  function info() {
    var icon = '', name = document.title || '';
    var l = document.querySelector('link[rel="apple-touch-icon"]'); if (l) icon = l.href;
    var m = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (m && m.content) name = m.content;
    return { name: name.split('\u00b7')[0].trim() || name, icon: icon };
  }
  function close(v, a) { if (v) v.remove(); if (a) a.remove(); if (pill) pill.style.display = ''; }

  /* Shows the right help for this phone. opts: {name, icon} */
  function show(opts) {
    opts = opts || {}; var i = info(); var name = opts.name || i.name, icon = opts.icon || i.icon;
    addCss();
    if (deferred) {                                   // Android: real one-tap install
      var p = deferred; deferred = null;
      p.prompt(); if (p.userChoice) p.userChoice.then(function (c) { if (c && c.outcome === 'accepted') { hidePill(); } });
      return;
    }
    var steps, top = false, extra = '';
    if (IOS && INAPP) {
      steps = [T.app1];
      extra = '<button data-a2="copy">' + esc(T.copy) + '</button>';
    } else if (IOS && (IOS_CHROME || IOS_OTHER)) { steps = [T.c1, T.c3]; top = true; }
    else if (IOS) { steps = [T.i1, T.i2, T.i3, T.i4]; }
    else { steps = [T.a1, T.a2, T.a3]; top = true; }
    var v = el('<div class="a2-veil' + (top ? '' : ' a2-top') + '"><div class="a2-card" dir="' + (L === 'ar' ? 'rtl' : 'ltr') + '">' +
      '<div class="a2-h">' + (icon ? '<img src="' + esc(icon) + '" alt="">' : '') + '<div><b>' + esc(T.title.replace('{name}', name)) + '</b><span>' + esc(T.sub) + '</span></div></div>' +
      '<ol class="a2-s">' + steps.map(function (s, k) { return '<li><i>' + (k + 1) + '</i><span>' + esc(s) + '</span></li>'; }).join('') + '</ol>' +
      '<div class="a2-b">' + extra + '<button data-a2="ok"' + (extra ? ' class="g"' : '') + '>' + esc(T.ok) + '</button></div></div></div>');
    var a = null;
    if (!(IOS && INAPP)) {
      a = el('<div class="a2-arrow' + (top ? ' a2-up' : '') + '">' + (top ? '' : '<div>' + esc(T.here) + '</div>') + ARROW + (top ? '<div>' + esc(T.here) + '</div>' : '') + '</div>');
      if (top) { a.style.top = 'calc(env(safe-area-inset-top,0px) + 6px)'; a.style.right = '10px'; a.querySelector('svg').style.transform = 'rotate(180deg)'; }
      else { a.style.bottom = 'calc(env(safe-area-inset-bottom,0px) + 4px)'; a.style.left = '50%'; a.style.marginLeft = '-50px'; a.style.width = '100px'; }
    }
    v.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a2]');
      if (e.target === v || (b && b.getAttribute('data-a2') === 'ok')) { close(v, a); return; }
      if (b && b.getAttribute('data-a2') === 'copy') {
        var url = location.href.split('#')[0].replace(/[?&]a2hs=1/, '');
        (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast(T.copied); }, function () { toast(url); });
      }
    });
    if (pill) pill.style.display = 'none';
    document.body.appendChild(v); if (a) { document.body.appendChild(a); setTimeout(function () { if (a) a.remove(); }, 9000); }
  }

  var pill = null;
  function hidePill() { if (pill) { pill.remove(); pill = null; } }
  function showPill() {
    if (pill || standalone() || native() || !(IOS || ANDROID)) return;
    try { var until = +localStorage.getItem('a2-hide') || 0; if (Date.now() < until) return; } catch (e) {}
    addCss();
    pill = el('<button class="a2-pill" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg><span></span><span class="x" aria-label="' + esc(T.later) + '">\u00d7</span></button>');
    pill.querySelector('span').textContent = T.btn;
    pill.addEventListener('click', function (e) {
      if (e.target.classList.contains('x')) { try { localStorage.setItem('a2-hide', String(Date.now() + 7 * 864e5)); } catch (er) {} hidePill(); return; }
      show();
    });
    document.body.appendChild(pill);
  }

  window.AtharA2HS = { show: show, canInstall: function () { return !!deferred; }, ios: IOS, android: ANDROID, standalone: standalone };

  var me = document.currentScript;
  var auto = me && me.hasAttribute('data-auto');
  function start() {
    if (standalone() || native()) return;
    if (/[?&]a2hs=1/.test(location.search)) { setTimeout(function () { show(); }, 600); }
    if (auto) setTimeout(showPill, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
