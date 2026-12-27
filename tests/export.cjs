const pw=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs')
const {PNG}=require('pngjs')
const W=900,H=480,secret=[243,12,184,255],normal=[25,137,84,255]
const data=new PNG({width:W,height:H})
for(let y=0;y<H;y++)for(let x=0;x<W;x++)data.data.set(x>=150&&x<750&&y>=80&&y<400?normal:secret,4*(W*y+x))
const file={name:'outside-private-name.png',mimeType:'image/png',buffer:PNG.sync.write(data)}
const pixelCount=(img,color)=>{
 let n=0
 for(let i=0;i<img.data.length;i+=4)if(color.every((c,k)=>img.data[i+k]===c)) n++
 return n
}
;(async()=>{
for(const key of process.argv.slice(2)){
 const b=await (pw[key]||pw.chromium).launch({headless:true,...(pw[key]?{}:{channel:key})})
 try{
 const p=await b.newPage({viewport:{width:1360,height:880},offline:key!=='webkit'})
 p.setDefaultTimeout(5500)
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await p.goto(pathToFileURL(path.resolve(__dirname,'..','Pinpoint.html')).href)
 const press=id=>p.locator('#'+id).click()
 const dl=async()=>{
    const wait=p.waitForEvent('download')
    await press('download')
    return fs.readFileSync(await (await wait).path())
 }
 // Do not touch the system clipboard. Simulate data being pasted by a user.
 await p.evaluate(base64=>{
  const bytes=Uint8Array.from(atob(base64),x=>x.charCodeAt(0))
  const f=new File([bytes],'outside-private-name.png',{type:'image/png'})
  const e=new Event('paste',{bubbles:true,cancelable:true})
  Object.defineProperty(e,'clipboardData',{value:{files:[f]}})
  window.dispatchEvent(e)
 },file.buffer.toString('base64'))
 await p.getByText('900 × 480 px',{exact:true}).waitFor()
 await press('scale')
 const pos=await p.locator('#board').boundingBox()
 const x=Math.round(pos.x+pos.width/2),y=Math.round(pos.y+pos.height/2)
 await p.mouse.move(x-300,y-160);await p.mouse.down()
 await p.mouse.move(x+300,y+160,{steps:4});await p.mouse.up()
 const note='Center label “Add” on the page. Test emojis 🌄, accents and 中文. <img src=x onerror=alert(1)>'
 await p.keyboard.insertText(note)
 await p.keyboard.press('Enter')
 await press('export')
 const main=PNG.sync.read(await dl())
 assert.ok(pixelCount(main,secret)>10000,'outside color missing in full')
 await press('cropOnly')
 const crops=PNG.sync.read(await dl())
 assert.ok(pixelCount(crops,secret)===0,'crop leaked a pixel')
 assert.ok(pixelCount(crops,normal)>10000,'crop did not include area')
 assert.ok(crops.height<main.height)
 await p.evaluate(()=>{
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
     write:async items=>{ const blob=await items[0].getType('image/png');window.bytes=blob.size;window.type=blob.type },
     writeText:async value=>window.copied=value
   }})
   if(typeof ClipboardItem==='undefined')window.ClipboardItem=class{constructor(obj){this.getType=k=>obj[k]}}
 })
 await press('copyImage')
 await p.waitForFunction(()=>window.bytes>100)
 assert.equal(await p.evaluate(()=>window.type),'image/png')
 await press('asText')
 const prompt=(await dl()).toString('utf-8')
 assert.ok(!prompt.includes('outside-private-name'))
 assert.ok(prompt.includes('600 × 320 px'))
 assert.ok(prompt.includes(note))
 assert.ok(prompt.includes('Do not commit'))
 const btn=p.locator('#copyText')
 const before=await btn.boundingBox()
 await btn.click()
 await p.waitForFunction(()=>window.copied)
 assert.equal(await p.evaluate(()=>window.copied),prompt)
 assert.deepEqual(await btn.boundingBox(),before)
 await p.keyboard.press('Escape')
 await press('copy')
 assert.ok((await p.evaluate(()=>window.copied)).includes('outside-private-name'))
 await p.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined});document.execCommand=()=>false})
 await press('copy')
 assert.ok(await p.locator('#prompt').isVisible())
 const selection=await p.locator('#prompt').evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd))
 assert.ok(selection.includes(note),'manual copy fallback')
 await p.keyboard.press('Escape')
 await press('export');await press('copyImage')
 assert.match(await p.locator('#exportMessage').textContent(),/Download PNG/)
 await p.keyboard.press('Escape')
 await press('paste');assert.match(await p.locator('#alert').textContent(),/paste/)
 assert.deepEqual(errors,[])
 console.log(key,'paste / PNG / crop isolation / text / stable buttons / blocked clipboard alternatives OK')
 }finally{await b.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})
