// Paste as the `expression` of preview_evaluate on a Studio hub_engagement page whose retention chart has loaded
// (drop the waiting loop if the page is already loaded). Returns the curve as [[second, % still watching], ...], read
// in screen coordinates (getScreenCTM + the axis labels) so it matches Studio's own "still watching at 0:30" within ~2 points.
(async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(let k=0;k<30;k++){if([...document.querySelectorAll('svg')].some(s=>/%$/.test([...s.querySelectorAll('text')].map(t=>t.textContent.trim()).join('|'))&&s.querySelector('path.line-series')))break;await sleep(500)}await sleep(1500);
const svg=[...document.querySelectorAll('svg')].find(s=>s.querySelector('path.line-series')&&[...s.querySelectorAll('text')].some(t=>/%$/.test(t.textContent.trim())));
if(!svg)return 'no retention chart';
const path=svg.querySelector('path.line-series');const d=path.getAttribute('d');
const P=[...d.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map(m=>[+m[1],+m[2]]);
const ctm=path.getScreenCTM();const S=P.map(([x,y])=>[ctm.a*x+ctm.c*y+ctm.e, ctm.b*x+ctm.d*y+ctm.f]);
const T=[...svg.querySelectorAll('text')].map(t=>{const r=t.getBoundingClientRect();return [t.textContent.trim(),r.left+r.width/2,r.top+r.height/2]}).filter(a=>a[0]);
const xs=T.filter(a=>/^\d+:\d\d$/.test(a[0])).map(a=>[+a[0].split(':')[0]*60+ +a[0].split(':')[1],a[1]]).sort((p,q)=>p[0]-q[0]);
const ys=T.filter(a=>/%$/.test(a[0])).map(a=>[parseFloat(a[0].replace(',','.')),a[2]]).sort((p,q)=>p[0]-q[0]);
const [s0,x0]=xs[0],[s1,x1]=xs[xs.length-1];const [p0,y0]=ys[0],[p1,y1]=ys[ys.length-1];
const sec=x=>s0+(x-x0)*(s1-s0)/(x1-x0);const pct=y=>p0+(y-y0)*(p1-p0)/(y1-y0);
const ser=S.map(([x,y])=>[sec(x),pct(y)]);
const out=[];const end=Math.floor(ser[ser.length-1][0]);
for(let t=0;t<=end;t++){let best=ser[0];for(const q of ser){if(Math.abs(q[0]-t)<Math.abs(best[0]-t))best=q}out.push([t,Math.round(best[1]*10)/10])}
const txt=(document.querySelector('#main')||document.body).innerText;const m=txt.match(/Intro\n([\d,]+ %)\nLecture en cours à ([\d:]+)/);
return JSON.stringify({labels:xs.map(a=>a[0]).join(',')+' / '+ys.map(a=>a[0]).join(','),intro:m?m[1]+' @'+m[2]:null,curve:out})})()
