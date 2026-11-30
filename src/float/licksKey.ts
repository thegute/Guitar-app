// The key the floating Licks card is in (owner 2026-11-29: "fix the floating licks window to stay in key but have a drop
// down menu button to change keys"). A link that asks for licks in a key (openLicksInKey) sets it; the card's key menu
// changes it; "Follow the song" (null) goes back to the key of whatever is playing. Kept in kg:floatLicksKey.
export interface LicksKey { root: string; minor: boolean }
const KEY = 'kg:floatLicksKey'
export const LICKS_KEY_EVENT = 'kg-licks-key'

export function getLicksKey(): LicksKey | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as LicksKey | null
    return v && typeof v.root === 'string' && /^[A-G][#b]?$/.test(v.root) ? { root: v.root, minor: !!v.minor } : null
  } catch { return null }
}

export function setLicksKey(k: LicksKey | null) {
  try { if (k) localStorage.setItem(KEY, JSON.stringify(k)); else localStorage.removeItem(KEY) } catch { /* storage off */ }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new CustomEvent(LICKS_KEY_EVENT))
}

/** the twelve roots as guitarists name them */
export const KEY_ROOTS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const
