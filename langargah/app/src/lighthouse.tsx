// Login scene: the app photo at night. Pull the anchor down: the lighthouse lamp turns on and its beam lands on the password field.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"

type Lang = "en" | "fa" | "ar"
const T = {
  fa: { hint: "لنگر را پایین بکش", skip: "ورود مستقیم", tag: "بازار بار و لنج خلیج فارس" },
  en: { hint: "Pull the anchor down", skip: "Skip", tag: "Cargo and dhow market of the Gulf" },
  ar: { hint: "اسحب المرساة للأسفل", skip: "دخول مباشر", tag: "سوق الشحن والسفن في الخليج" },
}
const SRC = 0.3 // light source height as a share of the screen

export function Lighthouse({ lang, brand, langSwitch, forceLit, children }: {
  lang: Lang; brand: string; langSwitch: ReactNode; forceLit?: boolean; children: ReactNode
}) {
  const t = T[lang]
  const reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches
  const [lit, setLit] = useState(reduce)
  const [pull, setPull] = useState(0)
  const [drag, setDrag] = useState(false)
  const [ang, setAng] = useState(32)
  const y0 = useRef<number | null>(null)
  const form = useRef<HTMLDivElement>(null)
  const on = lit || !!forceLit
  useEffect(() => { if (forceLit) setLit(true) }, [forceLit])
  // aim the beam at the password field
  useLayoutEffect(() => {
    const aim = () => {
      const pw = form.current?.querySelector<HTMLInputElement>("input[type=password],input[autocomplete=current-password]")
      const r = (pw ?? form.current)?.getBoundingClientRect()
      if (!r) return
      const sx = -10, sy = window.innerHeight * SRC
      const tx = r.left + r.width / 2, ty = r.top + r.height / 2
      setAng((Math.atan2(ty - sy, tx - sx) * 180) / Math.PI)
    }
    aim()
    const x = on ? setTimeout(aim, 2500) : undefined // the form settles after it fades in
    window.addEventListener("resize", aim)
    return () => { window.removeEventListener("resize", aim); clearTimeout(x) }
  }, [on])
  const h = () => window.innerHeight || 800
  const release = (d: number) => {
    y0.current = null
    setDrag(false)
    setPull(0)
    if (d > h() * 0.07 && !lit) {
      try { navigator.vibrate?.(30) } catch { /* not supported */ }
      setLit(true)
    }
  }
  return (
    <div className={`lh ${on ? "lit" : ""}`} style={{ ["--ang" as string]: `${ang}deg`, ["--src" as string]: `${SRC * 100}svh` }}>
      <div className="lh-photo" />
      <div className="lh-vig" />
      <div className="lh-pool" />
      <div className="lh-beam" />
      <div className="lh-beam core" />
      <div className="lh-src" />
      <div className="lh-grain" />
      <div className="lh-top">{langSwitch}</div>
      <div className="lh-brand"><h1>{brand}</h1><p>{t.tag}</p></div>
      <div
        className={`lh-anchor ${drag ? "" : "spring"}`}
        style={{ ["--pull" as string]: `${pull}px` }}
        role="button"
        tabIndex={0}
        aria-label={t.hint}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setLit(true)}
        onPointerDown={(e) => { y0.current = e.clientY; setDrag(true); e.currentTarget.setPointerCapture(e.pointerId) }}
        onPointerMove={(e) => { if (y0.current != null) setPull(Math.max(0, Math.min(h() * 0.14, e.clientY - y0.current))) }}
        onPointerUp={(e) => y0.current != null && release(e.clientY - y0.current)}
        onPointerCancel={() => release(0)}
      >
        <svg className="lh-chain" viewBox="0 0 56 600" preserveAspectRatio="xMidYMax slice" aria-hidden>
          <defs>
            <linearGradient id="lhSteel" x1="0" x2="1"><stop offset="0" stopColor="#5b6168" /><stop offset=".35" stopColor="#d9dee2" /><stop offset=".55" stopColor="#8b9299" /><stop offset="1" stopColor="#3a3f45" /></linearGradient>
          </defs>
          <g fill="none" strokeWidth="5">
            {Array.from({ length: 10 }, (_, i) => <rect key={i} x="18" y={600 - 30 - i * 60} width="20" height="40" rx="10" stroke="url(#lhSteel)" />)}
            {Array.from({ length: 10 }, (_, i) => <line key={i} x1="28" x2="28" y1={600 - 38 - i * 60} y2={600 - 2 - i * 60} stroke="#7d848b" />)}
          </g>
        </svg>
        <svg className="lh-anc" viewBox="0 0 70 80" aria-hidden>
          <defs>
            <linearGradient id="lhBrass" x1="0" x2="1"><stop offset="0" stopColor="#6e5524" /><stop offset=".35" stopColor="#f3dc9a" /><stop offset=".55" stopColor="#b48a3c" /><stop offset="1" stopColor="#4f3c18" /></linearGradient>
          </defs>
          <g fill="url(#lhBrass)" stroke="#2a2010" strokeWidth=".8">
            <path d="M35 2a7 7 0 1 1 0 14a7 7 0 1 1 0-14zm0 4a3 3 0 1 0 0 6a3 3 0 1 0 0-6z" />
            <rect x="31.5" y="15" width="7" height="58" rx="2" /><rect x="20" y="24" width="30" height="6" rx="3" />
            <path d="M6 46 L2 56 L10 53 C14 66 24 74 35 75 C46 74 56 66 60 53 L68 56 L64 46 L56 52 C52 62 44 67 35 68 C26 67 18 62 14 52 Z" />
          </g>
        </svg>
      </div>
      {!on && (
        <>
          <div className="lh-hint"><b>↓</b>{t.hint}</div>
          <button type="button" className="lh-skip" onClick={() => setLit(true)}>{t.skip}</button>
        </>
      )}
      <div className="lh-form" ref={form} aria-hidden={!on}>{children}</div>
    </div>
  )
}
