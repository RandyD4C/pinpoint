const pw=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path')
const {PNG}=require('pngjs')
function doc(w,h){
 const img=new PNG({width:w,height:h})
 img.data.fill(255)
 const pair=[]
 for(let i=0;i<2;i++){
  if(i){
    for(let y=0;y<h;y++)img.data[4*(y*w+213)]=0
    img.data[img.data.length-2]=0
  }
  pair.push({name:'page'+i+'.png',mimeType:'image/png',buffer:PNG.sync.write(img,{deflateLevel:2,filterType:0})})
 }
 return pair
}
;(async()=>{
const samples=[[3840,2160],[1220,15200]].map(([w,h])=>[w,h,doc(w,h)])
for(const key of process.argv.slice(2)){
 const b=await (pw[key]||pw.chromium).launch({headless:true,...(pw[key]?{}:{channel:key})})
 try{
 const p=await b.newPage({viewport:{width:1280,height:800},offline:key!=='webkit'})
 p.setDefaultTimeout(12000)
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 const btn=id=>p.locator('#'+id).click()
 for(const [W,H,pair] of samples){
  await p.goto(pathToFileURL(path.resolve(__dirname,'..','Pinpoint.html')).href)
  const t=Date.now()
  await p.locator('#picker').setInputFiles(pair)
  await p.getByText(W+' × '+H+' px',{exact:true}).waitFor()
  assert.equal(await p.locator('#outsideN').innerText(),(H+1).toLocaleString('en-US')+' px')
  const open=Date.now()-t
  await p.keyboard.press('d')
  await btn('outside')
  await p.getByText(/changed px.*x 213, y 0/).waitFor()
  await btn('nextRegion')
  assert.ok((await p.locator('#regionInfo').textContent()).includes('x '+(W-1)+', y '+(H-1)))
  await btn('locate')
  const after=Date.now()-t
  await btn('export')
  const wait=p.waitForEvent('download')
  await btn('download')
  await (await wait).path()
  console.log(key,W+' × '+H,'matched, checked last pixel and exported. Open took',open,'ms; through inspection',after,'ms')
  await p.keyboard.press('Escape')
  await p.reload()
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})
