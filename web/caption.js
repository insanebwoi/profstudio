/* The words that go with a shared picture, and sharing itself. Used by the home page and the studio.
   A DP or wallpaper caption carries a link that opens the same design (index.html sends #dp-ring and friends to the studio). */
window.Caption = (() => {
  const SITE = 'https://msmprofstudio.vercel.app/', WHEN = '30th Profcon · 8, 9, 10 January 2027 · Mankada';
  const dp = (id) => `I’ve changed my DP for Profcon 💛💚\nUpdate yours now: ${SITE}#${id}\n\n${WHEN}`;
  const wall = (id) => `My lock screen is ready for Profcon 💛💚\nUpdate yours now: ${SITE}#${id}\n\n${WHEN}`;
  const poster = (lines) => `${lines}\n\n${WHEN}\nRegister now: https://profcon.msmkerala.in/register`;
  /** Call it straight from the tap. */
  async function copy(s, box = document.body) {
    try { await navigator.clipboard.writeText(s); return true; } catch (_) { /* older browsers */ }
    const a = document.createElement('textarea'); a.value = s; a.style.cssText = 'position:fixed;top:0;opacity:0'; a.readOnly = true;
    box.append(a); a.select(); a.setSelectionRange(0, s.length);
    const ok = document.execCommand('copy'); a.remove(); return ok;
  }
  /** WhatsApp takes the text with the picture; Instagram drops it, so it is copied too.
      make: a promise of the file. Says 'shared', 'closed' or 'none' (no share sheet here: save it instead), and whether the text was copied. */
  async function share(make, text, box, onCopy) {
    const copied = copy(text, box), f = await make, ok = await copied, data = { files: [f], text };
    if (!(navigator.canShare && navigator.canShare(data))) return { how: 'none', ok, file: f };
    if (ok && onCopy) onCopy();
    try { await navigator.share(data); return { how: 'shared', ok, file: f }; } catch (_) { return { how: 'closed', ok, file: f }; }
  }
  return { dp, wall, poster, copy, share };
})();
