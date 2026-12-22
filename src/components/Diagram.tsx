import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

// Mermaid is large, so it loads the first time an answer has a diagram.
let engine: Promise<typeof import('mermaid').default> | null = null
function loadEngine() {
  engine ??= import('mermaid').then(
    (m) => m.default,
    (err) => {
      engine = null // offline just now: allow another try
      throw err
    },
  )
  return engine
}

let count = 0

const HAND = "Kalam, 'Comic Sans MS', 'Chalkboard SE', cursive"

async function draw(code: string, dark: boolean): Promise<string> {
  const mermaid = await loadEngine()
  // Box sizes are measured with the font, so wait (briefly) for the handwriting font.
  await Promise.race([document.fonts.load('16px Kalam').catch(() => {}), new Promise((r) => setTimeout(r, 1500))])
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict', // labels come from a model: no scripts, links or raw HTML
    suppressErrorRendering: true,
    theme: dark ? 'dark' : 'neutral',
    // Hand-drawn, Excalidraw-style boxes and lines, the same on every redraw.
    look: 'handDrawn',
    handDrawnSeed: 7,
    fontFamily: HAND,
    htmlLabels: false, // plain SVG text scales cleanly in Safari
  })
  return (await mermaid.render(`diagram-${++count}`, code)).svg
}

/** A Mermaid diagram, drawn once its code has finished streaming. */
export function Diagram({ code, ready }: { code: string; ready: boolean }) {
  const [svg, setSvg] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [full, setFull] = useState(false)
  const [dark, setDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)

  useEffect(() => {
    const m = matchMedia('(prefers-color-scheme: dark)')
    const on = () => setDark(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])

  useEffect(() => {
    if (!ready) return
    let stale = false
    draw(code, dark).then(
      (s) => {
        if (stale) return
        setSvg(s)
        setFailed(false)
      },
      () => {
        if (!stale) setFailed(true)
      },
    )
    return () => {
      stale = true
    }
  }, [code, ready, dark])

  if (failed) {
    return (
      <div className="codeblock">
        <div className="code-head">
          <span>This diagram couldn't be drawn. Ask to redraw it.</span>
        </div>
        <pre>
          <code>{code}</code>
        </pre>
      </div>
    )
  }
  if (!svg) return <div className="diagram drawing">Drawing diagram…</div>
  return (
    <>
      <button className="diagram" onClick={() => setFull(true)} aria-label="Open diagram full screen" dangerouslySetInnerHTML={{ __html: svg }} />
      {/* At the top of the page: iPhone Safari clips fixed elements inside a scrolling area. */}
      {full && createPortal(<FullScreen svg={svg} onClose={() => setFull(false)} />, document.body)}
    </>
  )
}

function FullScreen({ svg, onClose }: { svg: string; onClose: () => void }) {
  const area = useRef<HTMLDivElement>(null)
  const size = useRef({ w: 1, h: 1 })
  const [zoom, setZoom] = useState<number | null>(null)
  const zoomRef = useRef(1)
  zoomRef.current = zoom ?? 1

  // Between "all of it on screen" and 2.5 times that.
  const fit = useRef(1)
  const zoomTo = (z: number) => setZoom(Math.min(fit.current * 2.5, Math.max(fit.current, z)))

  useLayoutEffect(() => {
    const el = area.current!
    const box = el.querySelector('svg')!.viewBox.baseVal
    size.current = { w: box.width || 1, h: box.height || 1 }
    // Start with the whole diagram on screen.
    fit.current = Math.min((el.clientWidth - 24) / size.current.w, (el.clientHeight - 24) / size.current.h, 1.2)
    zoomTo(fit.current)

    // Pinch (iPhone Safari's own gesture events).
    let from = 1
    const start = (e: Event) => {
      e.preventDefault()
      from = zoomRef.current
    }
    const change = (e: Event) => {
      e.preventDefault()
      zoomTo(from * (e as Event & { scale: number }).scale)
    }
    el.addEventListener('gesturestart', start)
    el.addEventListener('gesturechange', change)
    return () => {
      el.removeEventListener('gesturestart', start)
      el.removeEventListener('gesturechange', change)
    }
  }, [])

  // Zoom around the middle of what's on screen.
  const last = useRef<number | null>(null)
  useLayoutEffect(() => {
    const el = area.current!
    if (last.current && zoom) {
      const r = zoom / last.current
      el.scrollLeft = (el.scrollLeft + el.clientWidth / 2) * r - el.clientWidth / 2
      el.scrollTop = (el.scrollTop + el.clientHeight / 2) * r - el.clientHeight / 2
    }
    last.current = zoom
  }, [zoom])

  return (
    <div className="diagram-full" role="dialog" aria-modal="true" aria-label="Diagram">
      <div className="diagram-bar">
        <button onClick={() => zoomTo(zoomRef.current / 1.4)} aria-label="Zoom out">−</button>
        <button onClick={() => zoomTo(zoomRef.current * 1.4)} aria-label="Zoom in">+</button>
        <button className="done" onClick={onClose}>Done</button>
      </div>
      <div className="diagram-area" ref={area}>
        <div
          className="diagram-canvas"
          style={{ width: size.current.w * (zoom ?? 1), height: size.current.h * (zoom ?? 1) }}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </div>
    </div>
  )
}
