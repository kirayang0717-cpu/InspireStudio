import {spawn} from 'node:child_process'
import {createHash,randomUUID} from 'node:crypto'
import {existsSync,createWriteStream} from 'node:fs'
import {mkdir,rename,unlink,statfs} from 'node:fs/promises'
import {createServer} from 'node:net'
import {join} from 'node:path'
import {createInterface} from 'node:readline/promises'
import {pipeline} from 'node:stream/promises'
import {Transform} from 'node:stream'
import {setTimeout as wait} from 'node:timers/promises'
import {engine,model,origin,serve,warmup} from './server.mjs'

const home=process.env.INSPIRE_AI_HOME||'D:\\InspireStudio-AI'
const bin=join(home,'runtime','ollama.exe')
const storage=join(home,'models')
const cpu=process.env.INSPIRE_DEVICE!=='auto'
const options={windowsHide:true,env:{...process.env,OLLAMA_HOST:engine,OLLAMA_MODELS:storage,OLLAMA_NO_CLOUD:'1',OLLAMA_NOPRUNE:'1',
  ...(cpu?{CUDA_VISIBLE_DEVICES:'-1',OLLAMA_VULKAN:'0'}:{})}}
const standard=join(process.env.LOCALAPPDATA||'','Programs','Ollama','ollama.exe')
let daemon,web
const clean=()=>{if(web)web.close();if(daemon&&!daemon.killed)daemon.kill()}
process.once('exit',clean)
process.once('SIGINT',()=>process.exit(0))
process.once('SIGTERM',()=>process.exit(0))
async function run(exe,args){
  await new Promise((resolve,reject)=>{
    const job=spawn(exe,args,{...options,stdio:'inherit'})
    job.on('error',reject)
    job.on('exit',code=>code===0?resolve():reject(Error('命令未完成，退出码 '+code)))
  })
}
async function freePort(port){
  const socket=createServer()
  await new Promise((resolve,reject)=>{
    socket.on('error',()=>reject(Error('端口 '+port+' 已被占用，请检查是否已启动宣传台。')))
    socket.listen(port,'127.0.0.1',()=>socket.close(resolve))
  })
}
async function ask(question){
  const input=createInterface({input:process.stdin,output:process.stdout})
  try{
    if((await input.question(question+' [Y/N] ')).trim().toUpperCase()!=='Y')throw Error('操作取消。可双击 HTML 使用手动模式。')
  }finally{input.close()}
}
async function release(){
  const res=await fetch('https://api.github.com/repos/ollama/ollama/releases/latest',{
    headers:{'User-Agent':'InspireStudio-Local-Setup'},signal:AbortSignal.timeout(18000)
  })
  if(!res.ok)throw Error('GitHub 官方发布页暂不可用。')
  const meta=await res.json()
  const asset=meta.assets.find(x=>x.name==='ollama-windows-amd64.zip')
  if(!asset || !asset.browser_download_url.startsWith('https://github.com/ollama/ollama/releases/download/') ||
     !/^sha256:[a-f0-9]{64}$/.test(asset.digest||'') || !Number.isSafeInteger(asset.size))throw Error('缺少适用安装包或校验值，已停止。')
  return asset
}
async function prepare(asset){
  const {bsize,bavail}=await statfs(home)
  if(bsize*bavail < asset.size*3+2e9)throw Error('可用磁盘空间不足。')
  await ask('从 Ollama 官方仓库下载便携版（约 '+(asset.size/1e9).toFixed(2)+' GB），解压到 '+home+'？')
  const file=join(home,randomUUID()+'.zip')
  const src=await fetch(asset.browser_download_url,{signal:AbortSignal.timeout(3600000)})
  if(!src.ok || !src.body || !src.url.startsWith('https://'))throw Error('下载失败，请检查网络。')
  let total=0,step=-1
  const hash=createHash('sha256')
  try{
    await pipeline(src.body,new Transform({transform(chunk,_enc,done){
      total+=chunk.length
      if(total>asset.size)return done(Error('包大小异常'))
      hash.update(chunk)
      if(Math.floor(total/asset.size*20)>step){step=Math.floor(total/asset.size*20);console.log('已下载 '+step*5+'%')}
      done(null,chunk)
    }}), createWriteStream(file,{flags:'wx'}))
    if(total!==asset.size||'sha256:'+hash.digest('hex')!==asset.digest)throw Error('安装包校验失败，未运行。')
    const temp=join(home,'unpack-'+randomUUID())
    await mkdir(temp)
    await run(join(process.env.SystemRoot,'System32','tar.exe'),['-xf',file,'-C',temp])
    if(!existsSync(join(temp,'ollama.exe')))throw Error('压缩包内没有 ollama.exe。')
    await rename(temp,join(home,'runtime'))
  }finally{await unlink(file).catch(()=>{})}
}
async function models(){
  const r=await fetch(engine+'/api/tags',{redirect:'error',signal:AbortSignal.timeout(2500)})
  if(!r.ok)throw Error('未能读取模型列表。')
  return (await r.json()).models
}
async function main(){
  if(Number(process.versions.node.split('.')[0])<24) throw Error('请使用 Node.js 24 或 26。')
  if(process.argv.includes('--test-page')){
    web=await serve()
    console.log('仅检查页面，未启动模型。'+origin+'/#/campaign')
    return
  }
  if(process.platform!=='win32'||process.arch!=='x64')throw Error('自动准备脚本适用于 Windows x64。')
  console.log('InspireStudio v3  ·  本机 Qwen2.5 1.5B  ·  '+(cpu?'CPU 演示模式':'自动选择设备')+'  ·  无需 API Key')
  console.log('运行目录：'+home+'。仅在首次准备时下载所需文件。')
  if(!existsSync(new URL('../frontend/dist/InspireStudio.html',import.meta.url)))throw Error('缺少构建页面。请完整解压体验包，或在 frontend 目录执行 npm run portable。')
  await freePort(17860);await freePort(11439)
  const exe=existsSync(bin)?bin:existsSync(standard)?standard:bin
  if(!existsSync(exe)){
    console.log('正在查询 Ollama 官方 Windows 便携版。')
    const asset=await release()
    await mkdir(home,{recursive:true})
    await prepare(asset)
  }
  await mkdir(storage,{recursive:true})
  daemon=spawn(exe,['serve'],{...options,stdio:['ignore','ignore','inherit']})
  daemon.on('error',e=>{console.error(e.message);process.exit(1)})
  let list
  for(let i=0;i<120;i++){
    if(daemon.exitCode!==null) throw Error('Ollama 启动失败。')
    try{list=await models();break}catch{await wait(500)}
  }
  if(!list)throw Error('无法连接本机 Ollama。')
  if(!list.some(x=>x.name===model)){
    await ask('下载 '+model+'（约 986 MB）到 '+storage+'？')
    await run(exe,['pull',model])
    if(!(await models()).some(x=>x.name===model))throw Error('模型尚未准备好。')
  }
  web=await serve()
  const url=origin+'/#/campaign'
  if(process.argv.includes('--verify')){
    const {verify}=await import('./verify.mjs')
    try{await warmup();await verify()}finally{clean()}
    return
  }
  console.log('活动宣传台已启动，正在预加载模型。可先编辑活动信息。请保留本窗口，结束时按 Ctrl+C。')
  void warmup().then(()=>console.log('模型预加载完成。点击 AI 协作 → 用本机模型生成。'))
    .catch(e=>console.warn('预加载未完成，点击生成时会再次尝试。',e.message))
  console.log(url)
  const open=spawn(join(process.env.SystemRoot,'System32','rundll32.exe'),['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore'})
  open.on('error',()=>console.log('请在浏览器中打开以上链接。'))
}
main().catch(e=>{
  console.error('未启动：'+e.message+' '+(e.cause?.code||''))
  console.error('网络不可用时，仍可打开离线 HTML。可从 https://ollama.com/download/windows 获取官方安装程序后重试。')
  process.exitCode=1;clean()
})
