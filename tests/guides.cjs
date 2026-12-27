// Exercise the rendered crosshair with a neutral screenshot. The source has no black/white pixels.
const pw=require('playwright'),{PNG}=require('pngjs'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs')
const fixture=new PNG({width:512,height:320})
for(let i=0;i<fixture.data.length;i+=4)fixture.data.set([65,141,188,255],i)
const file={name:'guides.png',mimeType:'image/png',buffer:PNG.sync.write(fixture)}
const target=pathToFileURL(path.resolve(__dirname,'..','Pinpoint.html')).href
const color=(png,x,y)=>png.data.readUInt32BE(4*(png.width*y+x))>>>8
const source=0x418dbc
function checkLine(points,tag){
 const blacks=points.filter(c=>c===0).length,whites=points.filter(c=>c===0xffffff).length
 assert.ok(blacks>points.length*.43&&whites>points.length*.43,tag+' lacks contrast: '+[blacks,whites,points.length])
 assert.ok(blacks+whites>=points.length-2,tag+' interrupted')
}
function cross(p,x,y,l,t,r,b){
 const row=[],col=[]
 for(let i=l;i<r;i++)row.push(color(p,i,y))
 for(let j=t;j<b;j++)col.push(color(p,x,j))
 checkLine(row,'horizontal guide');checkLine(col,'vertical guide')
 for(const n of [-1,1]){
   assert.equal(color(p,x+n,y+20),source,'one-pixel vertical guide')
   assert.equal(color(p,x+20,y+n),source,'one-pixel horizontal guide')
 }
}
;(async()=>{
for(const key of process.argv.slice(2)){
 const b=await(pw[key]||pw.chromium).launch({headless:true,...(pw[key]?{}:{channel:key})})
 try{
  const page=await b.newPage({viewport:{width:1280,height:800},offline:key!=='webkit'})
  page.setDefaultTimeout(4200)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(target)
  await page.locator('#picker').setInputFiles(file)
  await page.getByText('512 × 320 px',{exact:true}).waitFor()
  await page.locator('#scale').click()
  const stage=page.locator('#stage')
  const pos=await stage.boundingBox()
  const shot=async()=>PNG.sync.read(await stage.screenshot({animations:'disabled'}))
  const move=(x,y)=>page.mouse.move(pos.x+x,pos.y+y)
  const keypress=s=>page.keyboard.press(s)
  const x=Math.round(pos.width/2)-47,y=Math.round(pos.height/2)-25
  const left=Math.round((pos.width-512)/2),top=Math.round((pos.height-320)/2)
  const plain=await shot()
  await move(x,y)
  const active=await shot()
  cross(active,x,y,left,top,left+512,top+320)
  // Verify both edges of both axes and every pixel of all four margins.
  for(let i=0;i<pos.width;i++)if(i<left||i>=left+512)assert.equal(color(active,i,y),color(plain,i,y),'horizontal spill')
  for(let j=0;j<pos.height;j++)if(j<top||j>=top+320)assert.equal(color(active,x,j),color(plain,x,j),'vertical spill')
  assert.equal(await page.locator('#hex').innerText(),'#418DBC')
  assert.equal(await page.locator('#coordX').innerText(),String(x-left))
  assert.equal(await page.locator('#coordY').innerText(),String(y-top))
  const noCross=async why=>{
   const p=await shot()
   assert.equal(color(p,x,y+12),source,why)
   assert.equal(color(p,x+12,y),source,why)
  }
  await move(12,y);await noCross('gray margin')
  await move(x,y);await move(x,-10);await noCross('pointer exit')
  await move(x,y);await keypress('h');await noCross('pan mode')
  await keypress('r');cross(await shot(),x,y,left,top,left+512,top+320)
  await page.locator('#board').focus()
  await page.keyboard.down('Space');await noCross('temporary pan')
  await page.keyboard.up('Space')
  cross(await shot(),x,y,left,top,left+512,top+320)
  await page.mouse.down({button:'middle'});await noCross('middle mouse pan')
  await page.mouse.up({button:'middle'})
  await page.mouse.down()
  await move(x+95,y+68)
  let p=await shot()
  checkLine(Array.from({length:80},(_,i)=>color(p,x+95,top+i)),'ruler drag')
  checkLine(Array.from({length:80},(_,i)=>color(p,left+i,y+68)),'ruler drag')
  await keypress('Escape');await page.mouse.up()
  await keypress('m');await move(x,y)
  await keypress('=');await keypress('=');await keypress('=')
  assert.equal(await page.locator('#scale').innerText(),'200%')
  cross(await shot(),x,y,4,4,pos.width-4,pos.height-4)
  await page.mouse.down();await move(x+98,y+56)
  p=await shot()
  checkLine(Array.from({length:80},(_,i)=>color(p,x+98,5+i)),'mark drag')
  checkLine(Array.from({length:80},(_,i)=>color(p,5+i,y+56)),'mark drag')
  await page.mouse.up()
  await page.keyboard.type('Align the baseline')
  await keypress('Enter')
  assert.match(await page.locator('#notes').innerText(),/49 × 28 px/)
  await move(x+160,y+90)
  await keypress('0')
  p=await shot()
  checkLine(Array.from({length:70},(_,i)=>color(p,x+160,y-80+i)),'fit on stationary pointer')
  const dl=page.waitForEvent('download')
  await keypress('Control+s')
  const project=JSON.parse(fs.readFileSync(await(await dl).path(),'utf8'))
  const saved=PNG.sync.read(Buffer.from(project.before.split(',')[1],'base64'))
  assert.equal(saved.data.equals(fixture.data),true,'guides must not alter the saved screenshot')
  await page.locator('#export').click()
  const exported=page.waitForEvent('download')
  await page.locator('#download').click()
  const image=PNG.sync.read(fs.readFileSync(await(await exported).path()))
  // Top left part of overview lies outside the note. No guide ink may be baked into it.
  const first=image.data.indexOf(Buffer.from([65,141,188,255]))/4
  const xx=first%image.width,yy=Math.floor(first/image.width)
  for(let j=yy+18;j<yy+600;j++)assert.equal(color(image,xx+70,j),source)
  for(let i=xx+20;i<xx+1020;i++)assert.equal(color(image,i,yy+50),source)
  assert.deepEqual(errors,[])
  console.log(key,'both axes, clipping, sampling, pan, drag, zoom, review and clean image export OK')
 }finally{await b.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})
