import {engine,model,origin} from './server.mjs'
import {sample,styles,readSuggestion,compile} from '../frontend/src/campaign/brief.ts'
export async function verify(){
  const page=await fetch(origin)
  if(!page.ok || !(await page.text()).includes('正在本机生成'))throw Error('宣传台页面未正常加载。')
  let passed=0
  for(const tone of styles){
    const {title,action}=sample
    const reply=await fetch(origin+'/api/campaign/suggest',{method:'POST',redirect:'error',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({title,action,tone}),signal:AbortSignal.timeout(190000)})
    const data=await reply.json()
    if(!reply.ok || data.model!==model) throw Error('生成请求失败 '+(data.error||reply.status))
    let hook
    try {hook=readSuggestion(data.raw,sample,[])}catch(e){console.log(tone,'建议已被审核拦截',e.message);continue}
    const out=compile({...sample,hook},tone)
    if([out.notice,out.narration,out.srt,out.scenes.flat().join(' ')].some(text=>[hook,sample.when,sample.where,sample.action,sample.organizer,title].some(v=>!text.includes(v)))||out.poster.hook!==hook)throw Error('内容未同步')
    console.log(tone,hook,data.elapsedMs+' ms','核对通过')
    passed++
  }
  const ps=await (await fetch(engine+'/api/ps')).json()
  const loaded=ps.models.find(x=>x.name===model)
  if(!loaded || !passed)throw Error('未获得通过审核的模型输出或未找到已加载模型')
  console.log('模型',model,'显存字节',loaded.size_vram,'可用建议',passed+'/3')
}
