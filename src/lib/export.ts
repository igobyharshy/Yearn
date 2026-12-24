export interface Entry { when?: string | null; title?: string | null; text?: string | null; lines?: (readonly [string, string | null | undefined])[]; media?: string; mediaKind?: string | null }
export interface Section { title: string; entries: Entry[] }

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00` : iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })

function entry(e: Entry): string {
  const lines = (e.lines ?? []).filter((l): l is [string, string] => !!l[1])
  return `<article>${e.title ? `<h3>${escape(e.title)}</h3>` : ''}${e.when ? `<p class="when">${escape(day(e.when))}</p>` : ''}`
    + `${e.text ? `<p>${escape(e.text)}</p>` : ''}${lines.map(([k, v]) => `<p><b>${escape(k)}</b><br>${escape(v)}</p>`).join('')}`
    + `${e.media ? (e.mediaKind === 'voice' ? `<audio controls src="${e.media}"></audio>` : `<img alt="" src="${e.media}">`) : ''}</article>`
}

/** A page that opens in any browser, now or in twenty years, with nothing loaded from anywhere else. */
export function buildExport(name: string, sections: Section[]): string {
  const filled = sections.filter((s) => s.entries.length)
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>What I wrote in Yearn</title>
<style>body{font:17px/1.55 system-ui,sans-serif;max-width:680px;margin:0 auto;padding:48px 24px;color:#1b1b20;background:#fbf8fe}h1{font-size:34px;line-height:1.15}h2{margin-top:56px;font-size:24px}article{margin:28px 0}h3{margin:0;font-size:18px}p{margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere}.when{color:#454651;font-size:15px}img{max-width:100%;border-radius:20px;margin-top:8px}</style></head>
<body><h1>What ${escape(name)} wrote in Yearn</h1><p class="when">Saved ${escape(day(new Date().toISOString()))}. Only your own words are in here.</p>
${filled.map((s) => `<h2>${escape(s.title)}</h2>${s.entries.map(entry).join('')}`).join('\n') || '<p>There is nothing here yet.</p>'}</body></html>`
}
