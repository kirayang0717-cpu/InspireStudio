import { useEffect, useRef, useState } from 'react'
import { prompt, readSuggestion, type Brief, type Tone } from './brief'

import { recommend } from './recommend'

const messages:Record<string,string>={
  timeout:'本次等待已超过 3 分钟，原文未修改。请查看启动窗口，或选用本地文案库。',
  busy:'本机模型正在处理另一条请求，请稍后再试。',
  missing:'没有找到 Qwen2.5 1.5B，请重新运行 Start-Local-AI.cmd 准备模型。',
  engine:'本机模型暂不可用。请检查启动窗口，或使用手动模式。',
  format:'模型未完整返回一句宣传语，请重试。',
  input:'请核对活动名称、语气和参与方式。'
}
type Props={brief:Brief,tone:Tone,venues:string[],accept:(text:string)=>void,copy:(text:string)=>void}
export default function LocalAssistant({brief,tone,venues,accept,copy}:Props){
  const hosted=location.origin==='http://127.0.0.1:17860'
  const [raw,setRaw]=useState('')
  const [candidate,setCandidate]=useState('')
  const [origin,setOrigin]=useState('')
  const [problem,setProblem]=useState('')
  const [running,setRunning]=useState(false)
  const [elapsed,setElapsed]=useState(0)
  useEffect(()=>{
    if(!running)return
    const started=performance.now()
    const id=window.setInterval(()=>setElapsed(Math.floor((performance.now()-started)/1000)),1000)
    return ()=>window.clearInterval(id)
  },[running])
  const pending=useRef<AbortController|null>(null)
  useEffect(()=>()=>{pending.current?.abort();pending.current=null},[])
  function review(text:string,source:string){
    setOrigin(source);setCandidate('');setProblem('')
    try {setCandidate(readSuggestion(text,brief,venues))}
    catch(error){setProblem(error instanceof Error?error.message:'无法读取建议，请重试。')}
  }
  function offline(){
    const item=recommend(brief,tone,venues)
    setRaw('')
    if(!item){
      setCandidate('');setOrigin('');setProblem('本地文案库未找到适合这项活动的句子。可以手动填写，或切换到本机模型。')
      return
    }
    review(JSON.stringify({hook:item.hook}),'本地文案库 · '+item.topic+' / '+item.tone+'　关联主题：'+item.matches.join('、'))
  }
  function cancel(){
    pending.current?.abort();pending.current=null;setRunning(false)
    setProblem('已取消请求，原文保持不变。')
  }
  async function generate(){
    if(!hosted||pending.current) return
    const task=new AbortController()
    pending.current=task
    setElapsed(0);setRunning(true);setOrigin('');setCandidate('');setProblem('');setRaw('')
    try{
      const r=await fetch('/api/campaign/suggest',{
        method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({title:brief.title,action:brief.action,tone}),
        signal:AbortSignal.any([task.signal,AbortSignal.timeout(190000)])
      })
      const data=await r.json()
      if(task!==pending.current) return
      if(!r.ok){setProblem(messages[data.error]||messages.engine);return}
      if(data.model!=='qwen2.5:1.5b'||typeof data.raw!=='string'||!Number.isFinite(data.elapsedMs)){
        setProblem(messages.format);return
      }
      setRaw(data.raw)
      review(data.raw,'本机 Qwen2.5 1.5B · '+(data.elapsedMs/1000).toFixed(1)+' 秒')
    }catch(e){
      if(task===pending.current)setProblem(e instanceof Error&&e.name==='TimeoutError'?messages.timeout:messages.engine)
    }finally{
      if(task===pending.current){pending.current=null;setRunning(false)}
    }
  }
  return <div className="cp-ai">
    <div className="cp-row"><h2>宣传语助手</h2><span>{hosted?'本机生成':'手动模式'}</span></div>
    <div className="cp-ai-box">
      <strong>当前宣传语</strong>
      <p>{brief.hook}</p>
      <span>只编辑宣传语，时间和地点保持不变。</span>
    </div>
    {hosted?<><p>生成时仅将活动名称、参与方式和语气交给本机 Qwen2.5 1.5B。首次加载可能稍慢。</p>
      {running?<div className="cp-row"><span role="status">正在本机生成… <span aria-live="off">{elapsed} 秒</span>{elapsed>=30&&<small style={{display:'block'}}>首次加载可能较慢，最多等待 3 分钟。取消后保留原文。</small>}</span><button onClick={cancel}>取消</button></div>:
        <button className="cp-primary" onClick={generate}>{origin.startsWith('本机 Qwen')?'再生成一条':'用本机模型生成'}</button>}</>:
      <p>需要本机生成时，请运行解压目录中的 Start-Local-AI.cmd。也可在下面粘贴模型回复。</p>}
    <button disabled={running} className={hosted?'':'cp-primary'} onClick={offline}>从本地文案库推荐</button>
    {problem&&<div className="cp-ai-warning" role="alert">{origin&&<small>{origin}</small>}{problem}
      {raw&&<p>未采纳的回复　{raw.slice(0,160)}</p>}</div>}
    {candidate&&<div className="cp-ai-box" role="status">
      <strong>{origin}</strong><p>{candidate}</p><span>格式及常见风险词检查通过，仍请核实语义。</span>
      <div className="cp-actions"><button className="cp-primary" onClick={()=>accept(candidate)}>采纳建议</button>
        <button onClick={()=>{setCandidate('');setOrigin('');setRaw('')}}>保留原文</button></div>
    </div>}
    <details>
      <summary>查看指令与手动检查</summary>
      <textarea readOnly aria-label="润色指令" value={prompt(brief,tone)} />
      <button onClick={()=>copy(prompt(brief,tone))}>复制指令</button>
      <textarea aria-label="模型回复" maxLength={1000} disabled={running} placeholder={'粘贴回复，例如 {"hook":"旧物有了新故事"}'} value={raw} onChange={e=>{setRaw(e.target.value);setCandidate('');setProblem('');setOrigin('')}} />
      <button disabled={running||!raw.trim()} onClick={()=>review(raw,'手动检查')}>检查建议</button>
    </details>
  </div>
}
