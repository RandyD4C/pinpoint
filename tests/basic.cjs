const pw=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path')
const {PNG}=require('pngjs')
const png=new PNG({width:800,height:500})
for(let i=0;i<png.data.length;i+=4){png.data[i]=20;png.data[i+1]=56;png.data[i+2]=72;png.data[i+3]=255}
const file={name:'Example.png',mimeType:'image/png',buffer:PNG.sync.write(png)}
;(async()=>{
for(const key of process.argv.slice(2)){
 const b=await (pw[key]||pw.chromium).launch({headless:true,...(pw[key]?{}:{channel:key})})
 try{
 const p=await b.newPage({viewport:{width:1280,height:800},offline:key!=='webkit'})
 await p.route(/^https?:/,r=>r.abort())
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await p.goto(pathToFileURL(path.resolve(__dirname,'..','Pinpoint.html')).href)
 await p.locator('#picker').setInputFiles(file)
 await p.getByText('800 × 500 px',{exact:true}).waitFor({timeout:3000})
 await p.getByRole('button',{name:'Actual size'}).click()
 const pos=await p.locator('#board').boundingBox()
 const x=pos.x+pos.width/2,y=pos.y+pos.height/2
 await p.mouse.move(x,y)
 await p.mouse.down()
 await p.mouse.move(x+121,y+73,{steps:5})
 await p.mouse.up()
 await p.keyboard.type('Center this label.')
 await p.keyboard.press('Enter')
 assert.equal(await p.locator('#notes textarea').inputValue(),'Center this label.')
 assert.match(await p.locator('#notes').innerText(),/121 × 73 px/)
 await p.locator('#notes button[aria-label^="Delete"]').click()
 assert.equal(await p.locator('#notes textarea').count(),0)
 await p.keyboard.press('Control+z')
 assert.equal(await p.locator('#notes textarea').inputValue(),'Center this label.')
 await p.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>window.clip=value}})})
 await p.locator('#copy').click()
 assert.match(await p.evaluate(()=>window.clip),/Center this label\..*121 × 73 px/)
 assert.deepEqual(errors,[])
 console.log(key,b.version(),'open / exact area / note / delete & undo / prompt   OK')
 }finally{await b.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})
