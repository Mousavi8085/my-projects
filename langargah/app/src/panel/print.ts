// Printing for the warehouse panel: delivery receipts (80 mm or A5), manifests (A4) and piece labels.
import qrcode from "qrcode-generator"
import type { CargoItem } from "../api"

export const fa = (n: number | null | undefined) => (n == null ? "—" : Number(n).toLocaleString("fa-IR"))
export const dateFa = (d?: string | null, time = false) =>
  d ? new Date(d).toLocaleString("fa-IR", time ? { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" } : { year: "numeric", month: "long", day: "numeric" }) : "—"
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)
export const lookupUrl = (code: string) => `${location.origin}/?code=${encodeURIComponent(code)}`
export function qrSvg(text: string, cell = 3) {
  const q = qrcode(0, "M"); q.addData(text); q.make()
  return q.createSvgTag({ cellSize: cell, margin: 0, scalable: true })
}
export const METHOD: Record<string, string> = { cash: "نقد", card: "کارت‌به‌کارت", transfer: "حواله", other: "سایر" }

/** Print HTML in a hidden iframe (the browser's own print dialog picks the printer). */
export function printHtml(body: string, page: string, css = "") {
  const f = document.createElement("iframe")
  f.style.cssText = "position:fixed;width:0;height:0;border:0;left:-9999px"
  document.body.appendChild(f)
  const font = new URL("./fonts/vaz400.woff2", import.meta.url).href, bold = new URL("./fonts/vaz900.woff2", import.meta.url).href, lat = new URL("./fonts/vazl700.woff2", import.meta.url).href
  f.contentDocument!.open()
  f.contentDocument!.write(`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>
    @font-face{font-family:V;src:url(${font});font-weight:400}@font-face{font-family:V;src:url(${bold});font-weight:900}@font-face{font-family:L;src:url(${lat});font-weight:700}
    @page{${page}}*{box-sizing:border-box}body{margin:0;font-family:V,Tahoma,sans-serif;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .code{font-family:L,monospace;font-weight:700;direction:ltr;unicode-bidi:isolate}${css}</style></head><body>${body}</body></html>`)
  f.contentDocument!.close()
  const go = () => { f.contentWindow!.focus(); f.contentWindow!.print(); setTimeout(() => f.remove(), 60000) }
  ;(f.contentDocument as Document).fonts.ready.then(() => setTimeout(go, 150))
}

export type ReceiptData = {
  item: CargoItem; pieces: number; recipient: string; at: string; signature?: string | null; paidNow?: number | null; method?: string
  vessel?: string | null; captain?: string | null; by?: string | null
}
export function printReceipt(r: ReceiptData, size: "80mm" | "A5") {
  const it = r.item, done = it.delivered_pieces >= (it.pieces ?? 0)
  const row = (a: string, b: string, bold = false) => `<div class="r"><span>${a}</span>${bold ? `<b>${b}</b>` : `<span>${b}</span>`}</div>`
  const money = it.amount != null
    ? row("کرایه", `${fa(it.amount)} تومان`) + (r.paidNow ? row(`دریافت امروز (${METHOD[r.method ?? "cash"]})`, `${fa(r.paidNow)} تومان`) : "") +
      row("پرداخت‌شده تا امروز", `${fa(it.paid ?? 0)} تومان`) + row("مانده", it.balance ? `${fa(it.balance)} تومان` : "تسویه ✓", true)
    : ""
  const body = `<div class="rc">
    <h1>⚓ لنگرگاه · رسید تحویل بار</h1><div class="c">لنج ${esc(r.vessel ?? "")}${r.captain ? " · " + esc(r.captain) : ""}</div><hr>
    ${row("کد بار", `<span class="code">${esc(it.code)}</span>`, true)}${row("صاحب بار", esc(it.name), true)}
    ${row("تحویل‌گیرنده", esc(r.recipient || it.name))}${row("تعداد این تحویل", `${fa(r.pieces)} بسته`, true)}
    ${row("تحویل‌شده تا امروز", `${fa(it.delivered_pieces)} از ${fa(it.pieces)} بسته${done ? " (کامل)" : ""}`)}${row("تاریخ", dateFa(r.at, true))}
    ${money ? "<hr>" + money : ""}<hr>
    <div class="foot"><div class="sig">امضای تحویل‌گیرنده:<br>${r.signature ? `<img src="${r.signature}">` : "<div style='height:40px'></div>"}<br><small>ثبت: ${esc(r.by ?? "")}</small></div>
    <div class="qr">${qrSvg(lookupUrl(it.code))}</div></div>
    <div class="c small">استعلام بار با اسکن کد · لنگرگاه</div></div>`
  const css = `.rc{width:${size === "80mm" ? "72mm" : "128mm"};margin:0 auto;padding:${size === "80mm" ? "2mm 0" : "8mm 0"};font-size:${size === "80mm" ? "11px" : "14px"}}
    h1{font-size:${size === "80mm" ? "14px" : "20px"};text-align:center;margin:0 0 2px;font-weight:900}.c{text-align:center}.small{font-size:9px;margin-top:6px}
    hr{border:0;border-top:1px dashed #000;margin:6px 0}.r{display:flex;justify-content:space-between;gap:8px;margin:3px 0}
    .foot{display:flex;justify-content:space-between;align-items:flex-end}.sig img{height:40px;max-width:40mm}.qr svg{width:${size === "80mm" ? "22mm" : "30mm"};height:auto}`
  printHtml(body, size === "80mm" ? "size:80mm auto;margin:3mm" : "size:A5;margin:10mm", css)
}

export function printManifest(title: string, sub: string, items: CargoItem[], money = true) {
  const tot = items.reduce((a, i) => ({ p: a.p + (i.pieces ?? 0), d: a.d + i.delivered_pieces, f: a.f + (i.amount ?? 0), pd: a.pd + (i.paid ?? 0), b: a.b + (i.balance ?? 0) }), { p: 0, d: 0, f: 0, pd: 0, b: 0 })
  const rows = items.map((i) => `<tr><td class="code">${esc(i.code)}</td><td>${esc(i.name)}</td><td>${esc(i.phone ?? "")}</td><td>${esc(i.description ?? "")}</td>
    <td>${fa(i.pieces)}</td><td>${fa(i.delivered_pieces)}</td>${money ? `<td>${i.amount != null ? fa(i.amount) : esc(i.freight ?? "")}</td><td>${fa(i.paid ?? 0)}</td><td>${fa(i.balance ?? 0)}</td>` : ""}<td></td></tr>`).join("")
  printHtml(`<h1>${esc(title)}</h1><p>${esc(sub)} · چاپ: ${dateFa(new Date().toISOString(), true)}</p>
    <table><thead><tr><th>کد</th><th>صاحب بار</th><th>تلفن</th><th>شرح</th><th>بسته</th><th>تحویل</th>${money ? "<th>کرایه</th><th>پرداخت</th><th>مانده</th>" : ""}<th>امضا</th></tr></thead>
    <tbody>${rows}</tbody><tfoot><tr><td colspan="4">جمع (${fa(items.length)} محموله)</td><td>${fa(tot.p)}</td><td>${fa(tot.d)}</td>${money ? `<td>${fa(tot.f)}</td><td>${fa(tot.pd)}</td><td>${fa(tot.b)}</td>` : ""}<td></td></tr></tfoot></table>`,
  "size:A4 landscape;margin:12mm",
  `h1{font-size:20px;margin:0}p{margin:4px 0 12px;font-size:12px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #444;padding:5px 6px;text-align:right}th{background:#eee}tfoot td{font-weight:900;background:#f6f6f6}td:last-child{width:28mm}`)
}

/** One 50×30 mm label per piece: "27-04 · 3/8" with a QR. */
export function printLabels(items: CargoItem[], vessel: string) {
  const labels = items.flatMap((i) => Array.from({ length: Math.max(1, i.pieces ?? 1) }, (_, k) => `<div class="lb">
    <div class="t"><div class="code big">${esc(i.code)}</div><div>${esc(i.name)}</div><div class="n">بستهٔ ${fa(k + 1)} از ${fa(i.pieces ?? 1)}</div><div class="v">${esc(vessel)} · لنگرگاه</div></div>
    <div class="q">${qrSvg(lookupUrl(i.code), 2)}</div></div>`)).join("")
  printHtml(labels, "size:50mm 30mm;margin:0",
    `.lb{width:50mm;height:30mm;padding:2mm;display:flex;gap:2mm;align-items:center;page-break-after:always;overflow:hidden}.t{flex:1;font-size:8px;line-height:1.35}.big{font-size:18px}.n{font-weight:900}.v{font-size:7px}.q svg{width:20mm;height:20mm}`)
}

export function printStatement(name: string, phone: string | null, rows: { at: string; text: string; debit: number; credit: number; balance: number }[], vessel: string) {
  const tr = rows.map((r) => `<tr><td>${dateFa(r.at)}</td><td>${esc(r.text)}</td><td>${r.debit ? fa(r.debit) : ""}</td><td>${r.credit ? fa(r.credit) : ""}</td><td>${fa(r.balance)}</td></tr>`).join("")
  const last = rows.length ? rows[rows.length - 1].balance : 0
  printHtml(`<h1>صورت‌حساب ${esc(name)}</h1><p>${esc(phone ?? "")} · لنج ${esc(vessel)} · ${dateFa(new Date().toISOString())} · مبالغ به تومان</p>
    <table><thead><tr><th>تاریخ</th><th>شرح</th><th>بدهکار</th><th>بستانکار</th><th>مانده</th></tr></thead><tbody>${tr}</tbody></table>
    <h2>مانده: ${last > 0 ? fa(last) + " تومان بدهکار" : "تسویه"}</h2>`,
  "size:A4;margin:14mm", `h1{font-size:20px;margin:0}h2{font-size:16px;margin-top:14px}p{font-size:12px;margin:4px 0 12px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #444;padding:5px 6px;text-align:right}th{background:#eee}`)
}
