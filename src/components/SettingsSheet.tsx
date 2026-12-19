import type { Settings } from '../settings'

export function SettingsSheet({
  settings: s,
  onChange,
  onClose,
  listening,
}: {
  settings: Settings
  onChange: (s: Settings) => void
  onClose: () => void
  listening: boolean
}) {
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Keys">
      <div className="sheet-head">
        <h2>Keys</h2>
        <button className="done" onClick={onClose} disabled={!s.apiKey}>
          Done
        </button>
      </div>
      <div className="sheet-body">
        <label>
          Anthropic API key
          <input
            type="text"
            className="secret"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={s.apiKey}
            placeholder="sk-ant-…"
            onChange={(e) => onChange({ ...s, apiKey: e.target.value.trim() })}
          />
          <small>From console.anthropic.com</small>
        </label>
        <label>
          Deepgram API key (optional)
          <input
            type="text"
            className="secret"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={s.deepgramKey}
            disabled={listening}
            onChange={(e) => onChange({ ...s, deepgramKey: e.target.value.trim() })}
          />
          <small>{listening ? 'Stop listening to change this.' : 'Better listening, and tells your voice from theirs.'}</small>
        </label>
        <p className="fine">Keys stay in this browser. Let people on the call know if you're transcribing it.</p>
      </div>
    </div>
  )
}
