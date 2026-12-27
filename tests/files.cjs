const pw=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs')
const {PNG}=require('pngjs')
function file(name,w=600,h=400,delta=false){
  const png=new PNG({width:w,height:h})
  png.data.fill(255)
  if(delta){
    // 42 fully blue pixels in the desired area, 1 px faint and 16 red outside.
    for(let x=301;x<307;x++)for(let y=201;y<208;y++)png.data.set([0,0,255,255],4*(y*w+x))
    for(let x=10;x<14;x++)for(let y=12;y<16;y++)png.data.set([255,0,0,255],4*(y*w+x))
    png.data.set([254,255,255,255],4*(290*w+500))
  }
  return {name:name+'.png',mimeType:'image/png',buffer:PNG.sync.write(png)}
}
;(async()=>{
for(const key of process.argv.slice(2)){
 const b=await (pw[key]||pw.chromium).launch({headless:true,...(pw[key]?{}:{channel:key})})
 try{
 const p=await b.newPage({viewport:{width:1280,height:800},offline:key!=='webkit',acceptDownloads:true})
 p.setDefaultTimeout(4500)
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 const set=(files)=>p.locator('#picker').setInputFiles(files)
 const t=async id=>await p.locator('#'+id).textContent()
 const btn=id=>p.locator('#'+id).click()
 await p.goto(pathToFileURL(path.resolve(__dirname,'..','Pinpoint.html')).href)
 await set(file('original'))
 await p.getByText('600 × 400 px',{exact:true}).waitFor()
 await btn('scale')
 const pos=await p.locator('#board').boundingBox()
 const x=Math.round(pos.x+pos.width/2),y=Math.round(pos.y+pos.height/2)
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+22,y+24,{steps:3});await p.mouse.up()
 await p.keyboard.insertText('Center the label <&> ☀️ 调整')
 await p.keyboard.press('Enter')
 await set(file('wrong',601,400))
 await p.locator('#incoming').waitFor()
 assert.equal(await p.locator('#addAfter').isEnabled(),false)
 await btn('newReview')
 await p.locator('#unsaved').waitFor()
 await p.keyboard.press('Escape')
 assert.equal(await t('title'),'original')
 await set(file('new',600,400,true))
 await btn('addAfter')
 assert.equal(await t('insideN'),'42 px')
 assert.equal(await t('outsideN'),'17 px')
 await btn('outside');assert.match(await t('regionInfo'),/16 changed px.*x 10, y 12.*4 × 4/)
 await btn('nextRegion');assert.match(await t('regionInfo'),/1 changed px.*x 500, y 290.*1 × 1/)
 await p.keyboard.press('Escape')
 await btn('tune')
 await p.locator('#threshold').focus();await p.keyboard.press('ArrowRight')
 assert.equal(await t('outsideN'),'16 px')
 const dl=p.waitForEvent('download');await btn('save')
 const save=await dl
 assert.equal(save.suggestedFilename(),'original.pinpoint')
 const review={name:save.suggestedFilename(),mimeType:'application/octet-stream',buffer:fs.readFileSync(await save.path())}
 await p.reload()
 await set(review)
 await p.getByText('600 × 400 px',{exact:true}).waitFor()
 assert.equal(await t('amount'),'1 / 255')
 assert.equal(await t('outsideN'),'16 px')
 assert.equal(await t('insideN'),'42 px')
 assert.equal(await p.locator('#notes textarea').inputValue(),'Center the label <&> ☀️ 调整')
 await btn('outside');await btn('markChange')
 assert.equal(await t('outsideN'),'0 px')
 assert.equal(await t('insideN'),'58 px')
 await btn('undo')
 assert.equal(await t('outsideN'),'16 px')
 await set({name:'invalid.pinpoint',mimeType:'application/octet-stream',buffer:Buffer.from('{"format":"Pinpoint","version":1}')})
 await p.locator('#alert').waitFor()
 assert.equal(await t('title'),'original')
 assert.deepEqual(errors,[])
 console.log(key,'mismatched dimensions / cancel / diff / threshold / crops / save / reopen / mark / undo / invalid file   OK')
 }finally{await b.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})
