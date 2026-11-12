// Camera QR / barcode scanner for the delivery desk (phones of warehouse staff, or a laptop webcam).
import { useEffect, useRef, useState } from "react"

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> }

export default function Scanner({ onCode, onClose }: { onCode: (text: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [err, setErr] = useState("")
  const [torch, setTorch] = useState<MediaStreamTrack | null>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    let stream: MediaStream | null = null, stop = false, raf = 0
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true })!
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      } catch {
        setErr("دوربین باز نشد. اجازهٔ دوربین را بدهید (تنظیمات گوشی ← برنامه‌ها ← لنگرگاه ← مجوزها) یا کد را تایپ کنید.")
        return
      }
      if (stop) { stream.getTracks().forEach((t) => t.stop()); return }
      const track = stream.getVideoTracks()[0]
      try { if ((track.getCapabilities?.() as { torch?: boolean })?.torch) setTorch(track) } catch { /* no torch */ }
      const v = video.current!
      v.srcObject = stream; v.setAttribute("playsinline", "true"); await v.play().catch(() => {})
      const W = window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }
      let det: Detector | null = null
      try { if (W.BarcodeDetector) det = new W.BarcodeDetector({ formats: ["qr_code", "code_128", "code_39", "ean_13"] }) } catch { det = null }
      const jsQR = det ? null : (await import("jsqr")).default
      let busy = false
      const tick = async () => {
        if (stop) return
        if (!busy && v.readyState >= 2) {
          busy = true
          try {
            let text: string | null = null
            if (det) text = (await det.detect(v))[0]?.rawValue ?? null
            else if (jsQR) {
              const s = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight))
              canvas.width = Math.round(v.videoWidth * s); canvas.height = Math.round(v.videoHeight * s)
              ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
              const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
              text = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })?.data ?? null
            }
            if (text && !stop) { stop = true; try { navigator.vibrate?.(60) } catch { /* */ } onCode(text); return }
          } catch { /* keep trying */ }
          busy = false
        }
        raf = requestAnimationFrame(tick)
      }
      tick()
    })()
    return () => { stop = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()) }
  }, [onCode])
  return (
    <div className="pn-scan" role="dialog" aria-label="اسکن کد">
      <video ref={video} muted playsInline />
      <div className="pn-scan-frame"><i /><i /><i /><i /></div>
      <p>{err || "QR روی رسید یا برچسب بار را جلوی دوربین بگیرید"}</p>
      <div className="pn-scan-bar">
        {torch && <button type="button" className="pn-btn gh" onClick={async () => { try { await torch.applyConstraints({ advanced: [{ torch: !on } as MediaTrackConstraintSet] }); setOn(!on) } catch { /* */ } }}>🔦 {on ? "خاموش" : "چراغ"}</button>}
        <button type="button" className="pn-btn gold" onClick={onClose}>بستن</button>
      </div>
    </div>
  )
}
