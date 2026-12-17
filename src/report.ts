import {Chalk} from 'chalk'
import {Report} from './core.js'
export function render(r:Report,format:string,verbose=false,color=false){
 if(format==='json')return JSON.stringify(r,null,2)
 const title='DevReady · '+r.projects.join(' / ')
 const meta=r.files+' text files · '+r.timestamp+' · v'+r.version
 const score=(n:number|null)=>n===null?'—':n+'/100'
 const ordered=[...r.checks].sort((a,b)=>b.impact-a.impact)
 const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 if(format==='html'){
 const groups=[['Critical findings',ordered.filter(c=>c.impact===30)],['Warnings',ordered.filter(c=>c.impact&&c.impact<30)],...['info','passed','skipped'].map(s=>[s.toUpperCase(),ordered.filter(c=>c.status===s)] as const)] as const
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${esc(title)}</title>
 <style>body{background:#101819;color:#e1eeee;font:16px/1.55 system-ui;max-width:960px;margin:auto;padding:4vw}header,strong{color:#74ebba}header{font-size:3rem;font-weight:800}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px}article,div{background:#192729;padding:16px;border-radius:10px;margin-bottom:6px}small{color:#adc4c4}h2{margin-top:2em}p{margin:.4em 0}b{color:#ffc590}</style>
 <h1>${esc(title)}</h1><small>${meta}</small><header>${score(r.score)}</header><section>${r.scores.map(c=>`<div>${c.category}<br><strong>${score(c.score)}</strong></div>`).join('')}</section>
 ${groups.map(([label,list])=>`<h2>${label} · ${list.length}</h2>${list.map(c=>`<article><small>${esc(c.id)} · ${c.category} · ${c.severity} · −${c.impact}</small><br>${esc(c.description)}<p>${esc(c.explanation)}</p>${c.impact?'<b>'+esc(c.fix)+'</b>':''}</article>`).join('')}`).join('')}</html>`
 }
 const ink=new Chalk({level:color?1:0})
 return [ink.green.bold(title+'   '+score(r.score)),meta,'',...r.scores.map(c=>'  '+c.category.padEnd(18)+score(c.score)),'',...ordered.filter(c=>verbose||c.impact||c.id==='coverage'||c.id==='online'&&c.explanation.includes('lookups. ')&&!c.explanation.endsWith(' 0 failed.')).map(c=>[
 (c.impact?ink.yellow:ink.green)(c.status.padEnd(8))+ ' '+c.severity.padEnd(9)+c.description,
 ...(verbose||c.impact||c.id==='coverage'||c.id==='online'?['  '+c.explanation]:[]),...(c.impact?['  → '+c.fix]:[])].join('\n')),ordered.filter(c=>c.impact).length+' findings · '+ordered.filter(c=>c.status==='skipped').length+' skipped'].join('\n')
}
