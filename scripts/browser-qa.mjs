import { createRequire } from 'node:module';
const require = createRequire('/tmp/pw/package.json');
const { chromium } = require('playwright');
import fs from 'node:fs/promises';

const base = process.env.BASE_URL || 'http://127.0.0.1:4173/';
const browser = await chromium.launch({headless:true});
const results=[];
await fs.mkdir('artifacts',{recursive:true});
try {
  for (const viewport of [{name:'mobile',width:390,height:844},{name:'tablet',width:768,height:1024},{name:'desktop',width:1440,height:1000}]) {
    const page=await browser.newPage({viewport:{width:viewport.width,height:viewport.height},deviceScaleFactor:1});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const response=await page.goto(base,{waitUntil:'networkidle'});
    await page.evaluate(async()=>{ const step=Math.max(300,Math.floor(innerHeight*.7)); for(let y=0;y<document.documentElement.scrollHeight;y+=step){scrollTo(0,y);await new Promise(r=>setTimeout(r,180));} for(const el of document.querySelectorAll('.reveal,.stagger')){el.scrollIntoView({block:'center'});await new Promise(r=>setTimeout(r,140));} scrollTo(0,0); await new Promise(r=>setTimeout(r,2200)); });
    await page.screenshot({path:`artifacts/${viewport.name}.png`,fullPage:true});
    const metrics=await page.evaluate(()=>{
      const selectors=['html','body','.site-header','.wrap','.hero','.hero-copy','h1','.quick-grid','.quick-card','.topic-strip','.topic','.feature-grid','.feature-card','.portrait-stage','.portrait-frame','.hero-actions a'];
      const elements=selectors.flatMap(s=>[...document.querySelectorAll(s)].map(el=>({selector:s,rect:(()=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,top:r.top,bottom:r.bottom}})(),transform:getComputedStyle(el).transform,shadow:getComputedStyle(el).boxShadow,cssWidth:getComputedStyle(el).width,display:getComputedStyle(el).display,gridColumns:getComputedStyle(el).gridTemplateColumns,gridColumn:getComputedStyle(el).gridColumn,offsetWidth:el.offsetWidth})));
      const portrait=document.querySelector('.portrait-frame img'); const ps=portrait?getComputedStyle(portrait):null; const reveals=[...document.querySelectorAll('.reveal')]; const stagger=[...document.querySelectorAll('.stagger')]; const overflowing=[...document.querySelectorAll('body *')].map(el=>({tag:el.tagName,cls:typeof el.className==='string'?el.className:'',left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,width:el.getBoundingClientRect().width})).filter(x=>x.left < -1 || x.right > innerWidth+1).slice(0,20); const depthTargets=['.quick-card','.topic','.feature-card','.hero-actions a','.portrait-frame']; const threeD=depthTargets.map(s=>({selector:s,count:document.querySelectorAll(s).length,all3D:[...document.querySelectorAll(s)].every(el=>{const t=getComputedStyle(el).transform;return t!=='none'&&t.startsWith('matrix3d(')})})); return {viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,bodyScrollWidth:document.body.scrollWidth,overflowing,elements,threeD,portraitImage:[...document.images].map(i=>({src:i.currentSrc,loaded:i.complete&&i.naturalWidth>0,opacity:getComputedStyle(i).opacity,visibility:getComputedStyle(i).visibility,rect:(()=>{const r=i.getBoundingClientRect();return {width:r.width,height:r.height}})()})),revealHidden:reveals.filter(e=>getComputedStyle(e).opacity==='0').length,staggerHidden:stagger.filter(e=>!e.classList.contains('is-visible')).length};
    });
    const overflow=metrics.scrollWidth>viewport.width+1 || metrics.bodyScrollWidth>viewport.width+1;
    let hoverChanged=null;
    if(viewport.name==='desktop'){const card=page.locator('.quick-card').first();const before=await card.evaluate(el=>getComputedStyle(el).transform);const box=await card.boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.waitForTimeout(350);const after=await card.evaluate(el=>getComputedStyle(el).transform);hoverChanged=before!==after;}
    const brokenImages=metrics.portraitImage.filter(i=>!i.loaded || i.opacity==='0' || i.visibility==='hidden' || i.rect.width===0 || i.rect.height===0);
    results.push({viewport:viewport.name,status:response?.status(),horizontalOverflow:overflow,brokenImages,hiddenRevealElements:metrics.revealHidden,hiddenStaggerChildren:metrics.staggerHidden,threeD:metrics.threeD,hoverChanged,jsErrors:errors,metrics});
    await page.close();
  }
} finally {}
await fs.writeFile('artifacts/browser-report.json',JSON.stringify(results,null,2));
for(const r of results) console.log(`[${r.status===200&&!r.horizontalOverflow&&!r.brokenImages.length&&!r.jsErrors.length&&!r.hiddenRevealElements&&!r.hiddenStaggerChildren?'PASS':'FAIL'}] ${r.viewport}: overflow=${r.horizontalOverflow}, brokenImages=${r.brokenImages.length}, hiddenReveal=${r.hiddenRevealElements}, hiddenStagger=${r.hiddenStaggerChildren}, 3D=${r.threeD.every(x=>x.all3D)}, hover=${r.hoverChanged===null?'n/a':r.hoverChanged}, jsErrors=${r.jsErrors.length}`);
const reduced=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}); await reduced.goto(base,{waitUntil:'networkidle'}); const reduced3D=await reduced.evaluate(()=>['.quick-card','.topic','.feature-card','.hero-actions a','.portrait-frame'].map(s=>({selector:s,all3D:[...document.querySelectorAll(s)].every(el=>{const t=getComputedStyle(el).transform;return t!=='none'&&t.startsWith('matrix3d(')})}))); await reduced.close(); await fs.writeFile('artifacts/reduced-motion-3d.json',JSON.stringify(reduced3D,null,2)); console.log('[ '+(reduced3D.every(x=>x.all3D)?'PASS':'FAIL')+' ] reduced-motion preserves static 3D depth');
if(results.some(r=>r.status!==200||r.horizontalOverflow||r.brokenImages.length||r.jsErrors.length||r.hiddenRevealElements||r.hiddenStaggerChildren||r.threeD.some(x=>!x.count||!x.all3D)||(r.viewport==='desktop'&&!r.hoverChanged))||reduced3D.some(x=>!x.all3D)) process.exitCode=1;
await browser.close();
