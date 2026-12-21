/** Shortcuts sent as they are. The user's initial prompt says what each one means. */
export const SHORTCUTS = ['rv', 'sum', 'pr', 'tst', 'tc', 'xp', 'skel', 'code', 'hl']

/** What a tap sends: the shortcut, plus anything typed as its details ("pr handle duplicates"). */
export const shortcutMessage = (shortcut: string, typed: string) => `${shortcut} ${typed.trim()}`.trim()
