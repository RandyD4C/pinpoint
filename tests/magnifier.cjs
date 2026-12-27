// Verify browser pixels against known PNGs, including adjacent, non-interpolated colors.
const pw=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
const {pathToFileURL}=require('node:url'),{PNG}=require('pngjs')
const W=512,H=320
const rgb=(x,y,after=false)=>[(x*37+y*11)%256,(x*13+y*59)%256,after?226:55]
function file(after){
  const png=new PNG({width:W,height:H})
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)png.data.set([...rgb(x,y,after),255],4*(y*W+x))
  return {name:after?'after.png':'before.png',mimeType:'image/png',buffer:PNG.sync.write(png)}
}
const files=[file(false),file(true)]
const target=pathToFileURL(path.resolve(__dirname,'..','Pinpoint.html')).href
;(async()=>{
for(const key of process.argv.slice(2)){
 const b=await(pw[key]||pw.chromium).launch({headless:true,...(pw[key]?{}:{channel:key})})
 try{
  const p=await b.newPage({viewport:{width:1280,height:800},deviceScaleFactor:+process.env.DPR||1,offline:key!=='webkit'})
  p.setDefaultTimeout(5000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await p.goto(target)
  await p.locator('#picker').setInputFiles(files)
  await p.getByText('512 × 320 px',{exact:true}).waitFor()
  await p.locator('#scale').click()
  const keys=s=>p.keyboard.press(s),board=p.locator('#board'),glass=p.locator('#magnifier')
  await board.focus()
  let area=await board.boundingBox()
  const l=area.x+Math.round((area.width-W)/2),t=area.y+Math.round((area.height-H)/2)
  const move=(x,y)=>p.mouse.move(l+x,t+y)
  async function check(x,y,after=false){
    const box=await glass.boundingBox()
    assert.ok(box,'missing magnifier at '+[x,y])
    assert.ok(box.x>=area.x&&box.y>=area.y&&box.x+box.width<=area.x+area.width&&box.y+box.height<=area.y+area.height,'lens must stay visible')
    const png=PNG.sync.read(await p.screenshot({clip:box}))
    const pixel=(u,v)=>{
     const i=4*(Math.floor(u)+Math.floor(v)*png.width)
     return Array.from(png.data.subarray(i,i+3))
    }
    const cx=png.width/2,cy=png.height/2
    assert.deepEqual(pixel(cx,cy),rgb(x,y,after),'incorrect center at '+[x,y,after])
    for(const [a,b] of [[0,1],[0,-1],[-1,0],[1,0]]){
      if(x+a>=0&&x+a<W&&y+b>=0&&y+b<H)
        assert.deepEqual(pixel(cx+a*png.width/11,cy+b*png.height/11),rgb(x+a,y+b,after),'neighbor at '+[x+a,y+b])
    }
    return box
  }
  async function hidden(){
   assert.equal(await glass.isVisible(),false)
   assert.equal(await p.locator('#guides').isVisible(),false)
  }
  await hidden()
  for(const [x,y] of [[0,0],[W-1,0],[0,H-1],[W-1,H-1],[201,134]]){
    await move(x,y)
    const box=await check(x,y)
    assert.ok(x===W-1?box.x+box.width<l+x:box.x>l+x,'flip horizontally at right edge')
    assert.ok(y===H-1?box.y+box.height<t+y:box.y>t+y,'flip vertically at bottom edge')
    assert.ok(box.x>=l&&box.x+box.width<=l+W&&box.y>=t&&box.y+box.height<=t+H,'fit inside screenshot')
  }
  await keys('l');await move(203,135);await check(203,135)
  assert.equal(await p.locator('#coordX').textContent(),'201','frozen side inspector')
  await keys('l')
  await keys('b');await check(203,135,true)
  await keys('s');await check(203,135)
  await move(300,131);await check(300,131,true)
  await keys('d');await check(300,131)
  await keys('b');await keys('b')
  await move(-4,100);await hidden()
  await move(148,94);await keys('h');await hidden()
  await keys('r');await check(148,94)
  await p.keyboard.down('Space');await hidden()
  await p.keyboard.up('Space');await check(148,94)
  await p.mouse.down({button:'middle'});await hidden()
  await p.mouse.up({button:'middle'});await check(148,94)
  for(const tool of ['r','m']){
    await keys(tool);await move(101,101);await p.mouse.down()
    await move(221,194);await check(221,194)
    await move(W+3,H-20);await hidden()
    await move(149,147);await check(149,147)
    await keys('Escape');await p.mouse.up()
  }
  await move(201,121)
  for(let i=0;i<3;i++)await keys('=')
  assert.equal(await p.locator('#scale').innerText(),'200%')
  await check(228,140)
  await move(202,122);await check(229,141)
  await keys('0')
  const x=Number(await p.locator('#coordX').innerText()),y=Number(await p.locator('#coordY').innerText())
  await check(x,y)
  await p.mouse.move(22,15);await hidden()
  for(const [width,height] of [[760,720],[375,812]]){
    await p.setViewportSize({width,height})
    await p.locator('#fit').click();await p.locator('#scale').click()
    area=await board.boundingBox()
    // Some engines truncate fractional pointer inputs. Aim inside each adjacent pixel.
    const cx=Math.ceil(area.x)+Math.round(area.width/2),cy=Math.ceil(area.y)+Math.round(area.height/2)
    await p.mouse.move(cx,cy-1)
    await check(W/2,H/2-1)
    await p.mouse.move(cx,cy)
    const box=await check(W/2,H/2)
    assert.ok(box.x>cx&&box.y>cy,'compact view must leave the crosshair clear')
  }
  assert.deepEqual(errors,[])
  console.log(key,process.env.DPR||1,'DPR: correct center, neighbors, placement, comparison, lock, pan, drag, zoom OK')
 }finally{await b.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})
