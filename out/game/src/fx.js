// Small visual effects for Letterfall Chain: a floating "+points" popup when a
// word scores, and a brief flash on the word box. Plain DOM, no assets; the
// animation lives in style.css (.float-points, #currentWord.flash).
/** Float `text` (e.g. "+24") up from `anchor` and remove it when it fades. */
export function floatPoints(text, anchor) {
  if (!anchor || !anchor.parentElement) return;
  const el = document.createElement('span');
  el.className = 'float-points';
  el.textContent = text;
  anchor.parentElement.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
  window.setTimeout(() => el.remove(), 1200);
}

/** Flash `anchor` briefly (a gold glow on the word box). */
export function flashWord(anchor) {
  if (!anchor) return;
  anchor.classList.remove('flash');
  void anchor.offsetWidth;
  anchor.classList.add('flash');
  window.setTimeout(() => anchor.classList.remove('flash'), 350);
}
