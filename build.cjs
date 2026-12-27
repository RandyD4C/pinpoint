// Run from the repository root. The exported app is self-contained.
const fs = require('node:fs')
const path = require('node:path')
const icons = require('lucide')
const read = name => fs.readFileSync(name, 'utf8').replace(/\r\n/g, '\n')
const data = name => fs.readFileSync(name).toString('base64')
const fontRoot = 'node_modules/@fontsource-variable/'
const font = (id, name) => "@font-face{font-family:'"+name+"';font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,"+data(fontRoot+id+'/files/'+id+'-latin-wght-normal.woff2')+") format('woff2')}"
const fonts = [font('geist','Geist'),font('geist-mono','Geist Mono')].join('\n')
const licenses = [read(path.resolve(path.dirname(require.resolve('lucide')),'../../LICENSE')), read(fontRoot+'geist/LICENSE')].join('\n\n')
function symbol(name) {
  if(!Array.isArray(icons[name])) throw Error('Unknown icon '+name)
  const body = icons[name].map(([tag, props]) => '<'+tag+' '+Object.entries(props).map(([k,v])=> k+'="'+v+'"').join(' ')+'/>').join('')
  return '<symbol id="i-'+name+'" viewBox="0 0 24 24">'+body+'</symbol>'
}
const html = read('src/index.html').replace('<!--dialogs-->',()=>read('src/dialogs.html'))
const code = ['base','sample','inspect','canvas','gesture','review','compare','files','export','app'].map(id=>read('src/'+id+'.js')).join('\n')
  .replace('/*sprites*/',()=>['valley','coin','sun','bushel'].map(n=>"'data:image/png;base64,"+data('assets/'+n+'.png')+"'").join(','))
const iconNames = new Set([...html.matchAll(/\{\{(\w+)\}\}/g)].map(m=>m[1]))
for(const m of code.matchAll(/icon\('(\w+)'\)/g)) iconNames.add(m[1])
const sprite = '<svg xmlns="http://www.w3.org/2000/svg" class="sprite" aria-hidden="true">'+[...iconNames].map(symbol).join('')+'</svg>'
const output = html.replace('<!--icons-->',()=>sprite)
  .replace(/\{\{(\w+)\}\}/g,(_,name)=>'<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>')
  .replace('/*css*/',()=>[read('src/tokens.css'),read('src/ui.css'),read('src/responsive.css'),fonts].join('\n'))
  .replace('/*app*/',()=>code)
  .replace('<!--licenses-->',()=> '<!--\n'+licenses.replaceAll('--','—')+'\n-->')
fs.writeFileSync('Pinpoint.html',output)
console.log('Pinpoint.html  '+Math.round(Buffer.byteLength(output)/1024)+' KiB  ·  '+iconNames.size+' symbols')
