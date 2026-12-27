const {spawnSync}=require('node:child_process')
const path=require('node:path')

const browsers=process.argv.slice(2)
if(!browsers.length)browsers.push('chromium')

for(const suite of ['basic','actions','precision','guides','magnifier','files','export','layout','volume']){
  const result=spawnSync(process.execPath,[path.join(__dirname,suite+'.cjs'),...browsers],{stdio:'inherit'})
  if(result.error)throw result.error
  if(result.status!==0)process.exit(result.status??1)
}
