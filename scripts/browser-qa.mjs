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
    await page.screenshot({path:`artifacts/${viewport.name}.png`,fullPage:true});
    const metrics=await page.evaluate(()=>{
      const selectors=['.quick-card','.feature-card','.topic','.portrait-frame','.hero-actions a'];
      const elements=selectors.flatMap(s=>[...document.querySelectorAll(s)].map(el=>({selector:s,rect:(()=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,top:r.top,bottom:r.bottom}})(),transform:getComputedStyle(el).transform,shadow:getComputedStyle(el).boxShadow})));
      return {viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,bodyScrollWidth:document.body.scrollWidth,elements,portraitImage:[...document.images].map(i=>({src:i.currentSrc,loaded:i.complete&&i.naturalWidth>0}))};
    });
    const overflow=metrics.scrollWidth>viewport.width+1 || metrics.bodyScrollWidth>viewport.width+1;
    const brokenImages=metrics.portraitImage.filter(i=>!i.loaded);
    results.push({viewport:viewport.name,status:response?.status(),horizontalOverflow:overflow,brokenImages,jsErrors:errors,metrics});
    await page.close();
  }
} finally { await browser.close(); }
await fs.writeFile('artifacts/browser-report.json',JSON.stringify(results,null,2));
for(const r of results) console.log(`[${r.status===200&&!r.horizontalOverflow&&!r.brokenImages.length&&!r.jsErrors.length?'PASS':'FAIL'}] ${r.viewport}: overflow=${r.horizontalOverflow}, brokenImages=${r.brokenImages.length}, jsErrors=${r.jsErrors.length}`);
if(results.some(r=>r.status!==200||r.horizontalOverflow||r.brokenImages.length||r.jsErrors.length)) process.exitCode=1;
