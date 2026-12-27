import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
const dir='dist'
const read=path=>readFileSync(join(dir,path),'utf8')
let html=read('index.html')
const js=html.match(/<script [^>]*src="\/(assets\/[^"]+\.js)"><\/script>/)
const css=html.match(/<link [^>]*href="\/(assets\/[^"]+\.css)">/)
if(!js || !css) throw Error('Inspect Vite output before packing')
const code=read(js[1])
if(/\bimport\s*\(/.test(code) || /<\/script/i.test(code)) throw Error('Unsupported external chunk or embedded script end')
html=html.replace(js[0],()=>'<script type="module">if(!location.hash) location.hash="/campaign";\n'+code+'</script>')
  .replace(css[0],()=>'<style>'+read(css[1])+'</style>').replace(/<link rel="icon"[^>]+>/,'')
writeFileSync(join(dir,'InspireStudio.html'),html)
