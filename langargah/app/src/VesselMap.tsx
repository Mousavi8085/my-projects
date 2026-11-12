import { useEffect, useRef } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"

/** In-app map: the captain's approximate live position (about 1 km), without leaving the application. */
export function VesselMapModal({ lat, lon, title, sub, close, onClose }: { lat: number; lon: number; title: string; sub: string; close: string; onClose: () => void }) {
  return (
    <div className="vmap-modal" role="dialog" aria-modal="true">
      <div className="vmap-head">
        <div>
          <strong>{title}</strong>
          <small>{sub}</small>
        </div>
        <button type="button" onClick={onClose}>{close}</button>
      </div>
      <MapBox lat={lat} lon={lon} />
    </div>
  )
}

/** Small inline map (inside a cargo card). */
export function MiniMap({ lat, lon }: { lat: number; lon: number }) {
  return <MapBox lat={lat} lon={lon} className="vmap-mini" zoom={9} />
}

function MapBox({ lat, lon, className = "vmap-box", zoom = 11 }: { lat: number; lon: number; className?: string; zoom?: number }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const m = L.map(box.current!, { center: [lat, lon], zoom, minZoom: 3 })
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "© OpenStreetMap" }).addTo(m)
    L.tileLayer("https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "© OpenSeaMap" }).addTo(m)
    L.circle([lat, lon], { radius: 1000, color: "#d9b86c", weight: 2, fillOpacity: 0.15 }).addTo(m)
    L.marker([lat, lon], {
      icon: L.divIcon({ className: "boat-pin", html: "<div>🚢</div>", iconSize: [30, 30], iconAnchor: [15, 15] }),
    }).addTo(m)
    setTimeout(() => m.invalidateSize(), 80)
    return () => {
      m.remove()
    }
  }, [lat, lon, zoom])
  return <div ref={box} className={className} />
}

/** Admin: every vessel that shares its position. */
export function FleetMap({ vessels }: { vessels: { name: string; lat: number; lon: number; urgent?: boolean; sub?: string }[] }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const m = L.map(box.current!, { center: [26.2, 54.8], zoom: 6, minZoom: 3, zoomControl: false, attributionControl: false })
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18 }).addTo(m)
    const pts: [number, number][] = []
    for (const v of vessels) {
      pts.push([v.lat, v.lon])
      L.circleMarker([v.lat, v.lon], { radius: 7, color: "#06191d", weight: 2, fillColor: v.urgent ? "#ffd77a" : "#43dcb2", fillOpacity: 1 })
        .bindTooltip(`<b>${v.name}</b>${v.sub ? `<br>${v.sub}` : ""}`, { direction: "top" }).addTo(m)
    }
    if (pts.length > 1) m.fitBounds(pts, { padding: [30, 30], maxZoom: 8 })
    else if (pts.length === 1) m.setView(pts[0], 8)
    return () => { m.remove() }
  }, [vessels])
  return <div ref={box} className="fleet-map" />
}
