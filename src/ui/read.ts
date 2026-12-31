/** Reads the page aloud with the device's own voice. Tapping again stops it. Nothing is sent anywhere. */
export const canRead = () => 'speechSynthesis' in window
export function readPage(root: HTMLElement | null = document.getElementById('main')) {
  if (!canRead()) return false
  const on = speechSynthesis.speaking
  speechSynthesis.cancel()
  if (on || !root) return false
  // Only what a listener needs: no steps along the top, no program editor, no small print of the controls
  const bits = [...root.querySelectorAll<HTMLElement>('h1, h2, h3, p, .opt, li, .field')].filter((e) => !e.closest('nav, .path, .code-card, .palette, [aria-hidden="true"]') && !e.parentElement?.closest('li, .opt') && e.offsetParent)
  const u = new SpeechSynthesisUtterance(bits.map((e) => e.innerText.trim()).filter(Boolean).join('. ').replace(/([.?!:])\. /g, '$1 ').slice(0, 4000))
  u.lang = 'en-IE'
  speechSynthesis.speak(u)
  return true
}
