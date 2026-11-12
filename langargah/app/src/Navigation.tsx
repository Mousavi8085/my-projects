import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import { leafletLayer } from "protomaps-leaflet"
import { deleteRegion, downloadRegion, fetchManifest, openRegion, savedRegions, type Region } from "./offlineMaps"

type L3 = "fa" | "en" | "ar"
const MT = {
  fa: { title: "نقشه‌های آفلاین", note: "نقشه داخل گوشی ذخیره می‌شود و بدون اینترنت کار می‌کند. داده‌ها از OpenStreetMap — فقط برای راهنمایی، جایگزین چارت رسمی دریایی نیست.", get: "دانلود", del: "حذف", saved: "ذخیره شده", update: "به‌روزرسانی", err: "دانلود نشد. اینترنت را بررسی کنید و دوباره بزنید؛ از همان‌جا ادامه می‌دهد.", load: "در حال دریافت فهرست…", noList: "فهرست نقشه‌ها در دسترس نیست. بعداً دوباره امتحان کنید.", close: "بستن", mb: "مگابایت" },
  en: { title: "Offline maps", note: "Maps are stored on your phone and work without internet. Data © OpenStreetMap — for guidance only, not a substitute for official nautical charts.", get: "Download", del: "Delete", saved: "Saved", update: "Update", err: "Download failed. Check your connection and tap again — it resumes where it stopped.", load: "Loading list…", noList: "Map list unavailable. Try again later.", close: "Close", mb: "MB" },
  ar: { title: "الخرائط دون اتصال", note: "تُحفظ الخرائط على هاتفك وتعمل دون إنترنت. البيانات من OpenStreetMap — للإرشاد فقط وليست بديلاً عن الخرائط الملاحية الرسمية.", get: "تنزيل", del: "حذف", saved: "محفوظة", update: "تحديث", err: "فشل التنزيل. تحقق من الاتصال واضغط مجدداً — سيكمل من حيث توقف.", load: "جارٍ تحميل القائمة…", noList: "قائمة الخرائط غير متاحة. حاول لاحقاً.", close: "إغلاق", mb: "ميغابايت" },
}

export type NavText = Record<
  "start" | "stop" | "follow" | "speed" | "heading" | "accuracy" | "download" | "downloaded" | "offline" | "online" | "denied" | "waiting",
  string
>

const OSM = "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
const SEAMARK = "https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png"
const GEBCO = "https://wms.gebco.net/mapserv?"


export default function NavigationPanel({ t, lang = "fa" }: { t: NavText; lang?: L3 }) {
  const mt = MT[lang] ?? MT.fa
  const vector = useRef(new Map<string, L.Layer>())
  const [sheet, setSheet] = useState(false)
  const [regions, setRegions] = useState<Region[] | null>(null)
  const [listErr, setListErr] = useState(false)
  const [have, setHave] = useState<Region[]>([])
  const [busy, setBusy] = useState<Record<string, number>>({})
  const [failed, setFailed] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const boat = useRef<L.Marker | null>(null)
  const track = useRef<L.Polyline | null>(null)
  const last = useRef<[number, number] | null>(null)
  const follow = useRef(true)
  const [fix, setFix] = useState<{ lat: number; lon: number; kn: number | null; hdg: number | null; acc: number } | null>(null)
  const [msg, setMsg] = useState(t.waiting)
  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => {
    const m = L.map(box.current!, { zoomControl: false, center: [26, 54], zoom: 6, minZoom: 3 })
    const osm = L.tileLayer(OSM, { maxZoom: 18, attribution: "© OpenStreetMap", zIndex: 1 }).addTo(m)
    const sea = L.tileLayer(SEAMARK, { maxZoom: 18, attribution: "© OpenSeaMap", zIndex: 5 }).addTo(m)
    const depth = L.tileLayer.wms(GEBCO, {
      layers: "GEBCO_LATEST", format: "image/png", transparent: true, opacity: 0.55, attribution: "GEBCO",
    } as L.WMSOptions)
    L.control.layers({ Map: osm }, { "Sea marks": sea, Depth: depth }, { position: "bottomright" }).addTo(m)
    m.on("dragstart", () => (follow.current = false))
    track.current = L.polyline([], { color: "#d9b86c", weight: 3 }).addTo(m)
    map.current = m
    savedRegions().then((rs) => { setHave(rs); rs.forEach(addVector) })

    // GPS starts automatically
    let watchId: number | null = null
    if (!navigator.geolocation) setMsg(t.denied)
    else
      watchId = navigator.geolocation.watchPosition(
        (p) => {
          setMsg("")
          const { latitude: lat, longitude: lon, speed, heading, accuracy } = p.coords
          setFix({ lat, lon, kn: speed == null ? null : speed * 1.94384, hdg: heading, acc: accuracy })
          last.current = [lat, lon]
          const icon = L.divIcon({
            className: "boat-pin",
            html: `<div style="transform:rotate(${heading ?? 0}deg)">▲</div>`,
            iconSize: [30, 30],
          })
          if (!boat.current) boat.current = L.marker([lat, lon], { icon }).addTo(m)
          else boat.current.setLatLng([lat, lon]).setIcon(icon)
          track.current!.addLatLng([lat, lon])
          if (follow.current) m.setView([lat, lon], Math.max(m.getZoom(), 12))
        },
        () => setMsg(t.denied),
        { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
      )

    const recenter = () => {
      follow.current = true
      if (last.current) m.setView(last.current, Math.max(m.getZoom(), 12))
    }
    const up = () => setOnline(true), down = () => setOnline(false)
    window.addEventListener("anchorage-recenter", recenter)
    window.addEventListener("online", up)
    window.addEventListener("offline", down)
    return () => {
      window.removeEventListener("anchorage-recenter", recenter)
      window.removeEventListener("online", up)
      window.removeEventListener("offline", down)
      if (watchId != null) navigator.geolocation.clearWatch(watchId)
      m.remove()
    }
  }, [])

  function addVector(r: Region) {
    const m = map.current
    if (!m || vector.current.has(r.id)) return
    const [w, so, e, n] = r.bbox
    const layer = leafletLayer({ url: openRegion(r), flavor: "dark", lang, bounds: L.latLngBounds([so, w], [n, e]), zIndex: 2, maxDataZoom: 13 } as never) as unknown as L.Layer
    layer.addTo(m)
    vector.current.set(r.id, layer)
  }
  function removeVector(id: string) {
    const l = vector.current.get(id)
    if (l && map.current) map.current.removeLayer(l)
    vector.current.delete(id)
  }
  async function openSheet() {
    setSheet(true)
    setListErr(false)
    try {
      setRegions((await fetchManifest()).regions)
    } catch {
      setListErr(true)
    }
  }
  async function get(r: Region) {
    setFailed(null)
    setBusy((b) => ({ ...b, [r.id]: 0 }))
    try {
      await downloadRegion(r, (d, tot) => setBusy((b) => ({ ...b, [r.id]: Math.round((d / tot) * 100) })))
      const old = have.find((x) => x.id === r.id)
      if (old && old.version !== r.version) await deleteRegion(old).catch(() => {})
      const rs = await savedRegions()
      setHave(rs)
      removeVector(r.id)
      addVector(r)
    } catch (e) {
      console.error(e)
      setFailed(r.id)
    } finally {
      setBusy((b) => {
        const c = { ...b }
        delete c[r.id]
        return c
      })
    }
  }
  async function remove(r: Region) {
    await deleteRegion(r)
    removeVector(r.id)
    setHave(await savedRegions())
  }
  const saved = have.length > 0

  return (
    <div className="nav-full">
      <div className="nav-map-full" ref={box} />
      <div className="nav-hud">
        <div className="nav-stats">
          <span><small>{t.speed}</small><strong>{fix?.kn != null ? fix.kn.toFixed(1) : "—"}<em> kn</em></strong></span>
          <span><small>{t.heading}</small><strong>{fix?.hdg != null && !Number.isNaN(fix.hdg) ? Math.round(fix.hdg) + "°" : "—"}</strong></span>
          <span><small>{t.accuracy}</small><strong>{fix ? Math.round(fix.acc) : "—"}<em> m</em></strong></span>
        </div>
        <div className="nav-status">
          <span className={`net-chip ${online ? "on" : "off"}`}>{online ? t.online : t.offline}</span>
          {fix && <span className="nav-coords" dir="ltr">{fix.lat.toFixed(4)}°N {fix.lon.toFixed(4)}°E</span>}
          {msg && <span className="nav-msg">{msg}</span>}
        </div>
      </div>
      <button type="button" className="nav-download" onClick={openSheet} title={mt.title} aria-label={mt.title}>
        {Object.keys(busy).length ? `${Object.values(busy)[0]}%` : saved ? "✓" : "⬇"}
      </button>
      {sheet && createPortal(
        <div className="maps-sheet" role="dialog" aria-modal="true">
          <div className="maps-card">
            <div className="maps-head">
              <strong>{mt.title}</strong>
              <button type="button" onClick={() => setSheet(false)}>{mt.close}</button>
            </div>
            <p className="maps-note">{mt.note}</p>
            {!regions && !listErr && <p className="maps-note">{mt.load}</p>}
            {listErr && <p className="maps-err">{mt.noList}</p>}
            {regions?.map((r) => {
              const mine = have.find((x) => x.id === r.id)
              const pct = busy[r.id]
              const current = mine && mine.version === r.version
              return (
                <div key={r.id} className="maps-row">
                  <div>
                    <strong>{r.name[lang] ?? r.name.en}</strong>
                    <small>{Math.round(r.bytes / 1048576)} {mt.mb}{current ? ` · ${mt.saved}` : ""}</small>
                    {pct != null && <i className="maps-bar"><b style={{ width: `${pct}%` }} /></i>}
                    {failed === r.id && <small className="maps-err">{mt.err}</small>}
                  </div>
                  {pct != null ? (
                    <span className="maps-pct">{pct}%</span>
                  ) : current ? (
                    <button type="button" className="maps-del" onClick={() => remove(mine!)}>{mt.del}</button>
                  ) : (
                    <button type="button" onClick={() => get(r)}>{mine ? mt.update : mt.get}</button>
                  )}
                </div>
              )
            })}
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}
