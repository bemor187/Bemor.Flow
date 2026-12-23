// Bemor.Flow sponsor slot: one uShip link, labeled Sponsored, on every extension page.
//
// It stays hidden until LINK below holds your own uShip affiliate link (the https link Impact gives you
// once uShip approves you as an affiliate). The link lives here, not in a settings box, so every copy of
// the extension shows it, not just yours.
//
// Chrome Web Store rules this follows (checked 2026-12-22):
// - ads are labeled and name their source (uShip), and nothing happens until the person clicks;
// - the person can hide the ad in the panel (ads must be removable in settings);
// - no AdSense, no remote images or scripts, no ads on the Flow page itself;
// - the affiliate link must also be disclosed on the Web Store listing (see README, "Sponsored link").
(function (root) {
  'use strict';

  const LINK = '';   // paste your uShip affiliate link between the quotes, e.g. 'https://uship.pxf.io/abc123'
  const HIDE_KEY = 'bf-hideSponsor';

  // uShip's own site, or one of Impact's tracking domains. Anything else is refused so a typo
  // or a stray link can't send people somewhere unexpected.
  const HOSTS = [/(^|\.)uship\.com$/, /(^|\.)(pxf\.io|sjv\.io|7eer\.net|ojrq\.net|evyy\.net)$/];
  function validLink(s) {
    if (typeof s !== 'string' || !s.trim()) return false;
    let u;
    try { u = new URL(s.trim()); } catch (e) { return false; }
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return false;
    return HOSTS.some((re) => re.test(u.hostname.toLowerCase()));
  }

  function store(win) { try { return win.localStorage; } catch (e) { return null; } }
  function isHidden(win) { const s = store(win); try { return !!s && s.getItem(HIDE_KEY) === '1'; } catch (e) { return false; } }
  function setHidden(win, on) { const s = store(win); try { if (s) s.setItem(HIDE_KEY, on ? '1' : '0'); } catch (e) { /* storage off */ } }
  const tr = (key, fallback) => (root.BFi18n ? root.BFi18n.t(key) : fallback);

  // Fills every .sponsor-slot (the ad) and .sponsor-setting (the show/hide box) on the page.
  // Both stay empty and hidden when there is no valid link.
  function mount(doc, link) {
    const win = doc.defaultView || root;
    const url = link === undefined ? LINK : link;
    const ok = validLink(url);
    const slots = [...doc.querySelectorAll('.sponsor-slot')];
    const settings = [...doc.querySelectorAll('.sponsor-setting')];
    const paint = () => {
      const show = ok && !isHidden(win);
      for (const s of slots) s.hidden = !show;
      for (const s of settings) {
        s.hidden = !ok;
        const box = s.querySelector('input'); if (box) box.checked = show;
      }
    };
    for (const s of [...slots, ...settings]) s.replaceChildren();
    if (ok) {
      for (const s of slots) {
        const tag = doc.createElement('span'); tag.className = 'sp-tag';
        tag.dataset.i18n = 'spTag'; tag.textContent = tr('spTag', 'Sponsored · uShip');
        const a = doc.createElement('a'); a.className = 'sp-link';
        a.href = url.trim(); a.target = '_blank'; a.rel = 'sponsored noopener noreferrer';
        a.dataset.i18n = 'spText'; a.textContent = tr('spText', 'Shipping something big? Compare quotes on uShip');
        const x = doc.createElement('button'); x.type = 'button'; x.className = 'sp-hide';
        x.dataset.i18n = 'spHide'; x.textContent = tr('spHide', 'Hide');
        x.addEventListener('click', () => { setHidden(win, true); paint(); });
        s.append(tag, a, x);
      }
      for (const s of settings) {
        const lab = doc.createElement('label'); lab.className = 'check';
        const box = doc.createElement('input'); box.type = 'checkbox';
        box.addEventListener('change', () => { setHidden(win, !box.checked); paint(); });
        const txt = doc.createElement('span'); txt.dataset.i18n = 'spShow';
        txt.textContent = tr('spShow', 'Show the sponsored link');
        lab.append(box, ' ', txt);
        s.append(lab);
      }
    }
    paint();
    return ok;
  }

  const api = { LINK, HIDE_KEY, validLink, mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.BFSponsor = api;
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mount(document));
      else mount(document);
    }
  }
})(typeof self !== 'undefined' ? self : this);
