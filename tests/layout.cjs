const pw=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path'),assert=require('node:assert/strict')
const views=[[320,700],[375,812],[414,896],[428,700],[540,720],[566,640],[639,740],[640,720],[700,700],[720,680],[761,639],[768,900],[800,540],[830,510],[880,690],[900,640],[930,714],[1024,768],[1150,700],[1161,734],[1280,720],[1366,768],[1536,864],[1920,1080],[2560,1440]]
;(async()=>{
for(const key of process.argv.slice(2)){
 const b=await (pw[key]||pw.chromium).launch({headless:true,...(pw[key]?{}:{channel:key})})
 try{
 const p=await b.newPage({offline:key!=='webkit'})
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await p.goto(pathToFileURL(path.resolve(__dirname,'..','Pinpoint.html')).href)
 await p.waitForFunction(()=>!document.querySelector('#demo').hidden,{}, {timeout:3500})
 await p.evaluate(()=>document.fonts.ready)
 for(const [width,height] of views){
  await p.setViewportSize({width,height})
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const issues=await p.evaluate(()=>{
   const out=[],get=q=>document.querySelector(q)
   if(document.documentElement.scrollWidth>innerWidth||document.body.scrollWidth>innerWidth)out.push('body overflows')
   const buttons=Array.from(document.querySelectorAll('button')).filter(n=>n.clientWidth)
   for(let i=0;i<buttons.length;i++){
     const a=buttons[i],rect=a.getBoundingClientRect(),n=a.id||a.innerText||a.title
     if(rect.right>innerWidth+1||rect.left< -1)out.push(n+' offscreen')
     if(a.scrollWidth>a.clientWidth+2&&n!=='title')out.push(n+' clipped '+[a.scrollWidth,a.clientWidth].join('/'))
     for(let j=i+1;j<buttons.length;j++){
       const b=buttons[j],r=b.getBoundingClientRect()
       const w=Math.min(rect.right,r.right)-Math.max(rect.left,r.left),h=Math.min(rect.bottom,r.bottom)-Math.max(rect.top,r.top)
       if(w>2&&h>2)out.push(n+' overlaps '+(b.id||b.title||b.innerText))
     }
   }
   for(const el of document.querySelectorAll('h1,.sectionhead h2'))if(el.clientHeight>29)out.push(el.textContent+' wraps')
   if(get('#notes').clientHeight<82)out.push('notes '+get('#notes').clientHeight)
   if(get('#board').clientHeight<190)out.push('short work area')
   return out
  })
  if(issues.length)errors.push([width,height,issues])
 }
 if(key==='chrome'||key==='chromium'){
  await p.setViewportSize({width:1366,height:768})
  await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
  for(const id of ['initial','outside','export','help']){
    if(id!=='initial')await p.locator('#'+id).click()
    const violations=await p.evaluate(async()=>{const res=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice']}});return res.violations.map(v=>[v.id,...v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary.slice(0,150)])])})
    if(violations.length)errors.push(['accessibility',id,violations])
    if(id!=='initial')await p.keyboard.press('Escape')
  }
 }
 console.log(key,'through',views.length,'viewports. Layout issues',JSON.stringify(errors))
 if(errors.length)process.exitCode=1
 }finally{await b.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})
