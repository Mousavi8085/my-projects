import { useEffect, useRef, useState } from "react"

// Intro plays by itself, no skip. Browsers only allow automatic playback with sound after a user gesture,
// so if sound is blocked it keeps playing muted and a small button turns the sound on.
export default function Intro({ onDone }: { skip?: string; onDone: () => void }) {
  const v = useRef<HTMLVideoElement>(null)
  const [fade, setFade] = useState(false)
  const [muted, setMuted] = useState(false)
  const done = useRef(false)
  const finish = () => {
    if (done.current) return
    done.current = true
    setFade(true)
    setTimeout(onDone, 450)
  }
  useEffect(() => {
    const el = v.current
    if (!el) return
    el.muted = false
    el.play().catch(() => {
      el.muted = true
      setMuted(true)
      el.play().catch(() => finish())
    })
    // the first touch anywhere turns the sound on
    const unmute = () => {
      if (!v.current || !v.current.muted) return
      v.current.muted = false
      setMuted(false)
      v.current.play().catch(() => {})
    }
    window.addEventListener("pointerdown", unmute, { once: true })
    const hard = setTimeout(finish, 20000)
    return () => {
      window.removeEventListener("pointerdown", unmute)
      clearTimeout(hard)
    }
  }, [])
  return (
    <div className={`app-intro ${fade ? "out" : ""}`}>
      <div className="app-intro-bg" />
      <video
        ref={v}
        className="app-intro-video"
        src="/intro.mp4"
        poster="/intro-poster.jpg"
        autoPlay
        playsInline
        preload="auto"
        onTimeUpdate={(e) => {
          const el = e.currentTarget
          if (el.duration && el.currentTime >= el.duration - 0.2) finish()
        }}
        onEnded={finish}
        onError={finish}
      />
      {muted && (
        <button type="button" className="app-intro-sound" aria-label="Sound">🔇</button>
      )}
    </div>
  )
}
