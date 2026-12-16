// Paste as the `expression` of preview_evaluate on a YouTube Studio video analytics page:
//   https://studio.youtube.com/video/<ID>/analytics/hub_overview | hub_engagement | hub_reach
// Returns the page's key-metric text plus every line chart sampled at fixed ages (hours since posting).
// Calibrates each chart from its own axis labels (French Studio UI: "30 nov. 2026, 09:41", "1,2 k", "0:50").
(async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(let k=0;k<24&&!document.querySelector('path.line-series');k++)await sleep(500);await sleep(2500);
const M={'janv.':0,'févr.':1,'mars':2,'avr.':3,'mai':4,'juin':5,'juil.':6,'août':7,'sept.':8,'oct.':9,'nov.':10,'déc.':11};
const pt=s=>{const m=s.match(/(\d+)\s+(\S+)\s+(\d{4}),\s+(\d+):(\d+)/);return m?new Date(+m[3],M[m[2]],+m[1],+m[4],+m[5]).getTime():null};
const num=s=>{s=s.replace(/\s/g,'').replace(',','.');let k=1;if(/k$/.test(s)){k=1000;s=s.slice(0,-1)}return parseFloat(s)*k};
const main=document.querySelector('#main')||document.body;let text=(main.innerText||'').replace(/\n{2,}/g,'\n');
const i=text.indexOf('Métriques clés');text=text.slice(i>=0?i:0);
const charts=[...document.querySelectorAll('svg')].filter(s=>s.querySelector('path.line-series')).map(s=>{
 const d=s.querySelector('path.line-series').getAttribute('d');const P=[...d.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map(m=>[+m[1],+m[2]]);
 const T=[...s.querySelectorAll('text')].map(t=>{const m=t.getCTM();return [t.textContent.trim(),m?m.e:0,m?m.f:0]}).filter(a=>a[0]);
 const dates=T.filter(a=>pt(a[0])!==null);const ys=T.filter(a=>pt(a[0])===null&&/^[\d\s,.]+k?$|^\d+:\d\d$/.test(a[0]));
 if(dates.length<2||ys.length<2)return {n:P.length,raw:T.map(a=>a[0]).join('|')};
 const t0=pt(dates[0][0]),t1=pt(dates[dates.length-1][0]);const x0=P[0][0],x1=P[P.length-1][0];
 const v=a=>a.includes(':')?(+a.split(':')[0]*60+ +a.split(':')[1]):num(a);
 const zs=ys.map(a=>[v(a[0]),a[2]-10]).sort((p,q)=>p[0]-q[0]);const [va,ya]=zs[0],[vb,yb]=zs[1];const sc=(vb-va)/(ya-yb);
 const val=y=>va+(ya-y)*sc;const tAt=x=>t0+(x-x0)/(x1-x0)*(t1-t0);
 const ser=P.map(p=>[tAt(p[0]),val(p[1])]);
 const at=h=>{const tt=t0+h*3600e3;if(tt>t1+60e3)return null;let b=ser[0][1];for(const [a,c] of ser){if(a<=tt)b=c;else break}return Math.round(b)};
 const ages=[1,2,3,4,5,6,8,10,12,15,17,20,24,27,30,36,48].map(h=>[h,at(h)]).filter(a=>a[1]!==null);
 return {n:P.length,start:dates[0][0],end:dates[dates.length-1][0],final:Math.round(ser[ser.length-1][1]),ages:ages.map(a=>a.join(':')).join(' ')}});
return {url:location.href.replace('https://studio.youtube.com/video/',''),text:text.slice(0,2000),charts}})()
