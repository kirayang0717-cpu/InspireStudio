import { useEffect, useRef, useState } from 'react'
import { compile, fields, prompt, readSuggestion, sample, styles, validate, trackVenue } from './brief'
import type { Key, Tone } from './brief'
import { draw, png, themes } from './art'
import { archive } from './archive'
import { recordFrames } from '../videoService'
import { useLeaveGuard } from '../useLeaveGuard'
import './campaign.css'

const tabs = ['群通知', '口播稿', '短视频', 'AI 协作'] as const
const storageKey='inspirestudio.campaign.v1'
const initial={brief:sample,tone:styles[0] as Tone,theme:themes[0],venues:[] as string[],correction:false}
function load(){
  try {
    const v=JSON.parse(localStorage.getItem(storageKey) || 'null')
    if(v && typeof v.correction==='boolean' && Array.isArray(v.venues) && v.venues.every((x:unknown)=>typeof x==='string') &&
      styles.includes(v.tone) && themes.includes(v.theme) && !validate(v.brief,v.venues)) return v as typeof initial
  } catch { /* Storage may be blocked by the browser. */ }
  return initial
}
function download(file:Blob,name:string) {
  const link=document.createElement('a')
  link.href=URL.createObjectURL(file);link.download=name;link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
const err=(e:unknown)=>e instanceof Error?e.message:'操作失败，请重试'
export default function Campaign(){
  const [saved,setSaved]=useState(load)
  const [state,setState]=useState(saved)
  const {brief:b,theme,tone,venues,correction}=state
  const [tab,setTab]=useState<typeof tabs[number]>('群通知')
  const [message,setMessage]=useState('')
  const [raw,setRaw]=useState('')
  const [suggestion,setSuggestion]=useState('')
  const [second,setSecond]=useState(0)
  const [playing,setPlaying]=useState(false)
  const [busy,setBusy]=useState(false)
  const [speaking,setSpeaking]=useState(false)
  const poster=useRef<HTMLCanvasElement>(null)
  const movie=useRef<HTMLCanvasElement>(null)
  const abort=useRef<AbortController|null>(null)
  const prior=useRef(b.where)
  const issue=validate(b,venues)
  const out=issue?null:compile(b,tone,venues)
  const dirty=JSON.stringify(state)!==JSON.stringify(saved)
  useLeaveGuard(dirty||busy)
  useEffect(()=>{
    if(poster.current && !validate(b,venues) && !busy) draw(poster.current,b,theme)
    if(movie.current && !busy && !validate(b,venues)) draw(movie.current,b,theme,{scenes:compile(b,tone,venues).scenes,seconds:second})
  },[b,theme,tone,venues,second,busy,tab])
  useEffect(()=>{
    if(!playing) return
    const start=performance.now()
    const timer=setInterval(()=>{
      const t=Math.min(15,(performance.now()-start)/1000)
      setSecond(t)
      if(t===15) setPlaying(false)
    },50)
    return ()=>clearInterval(timer)
  },[playing])
  useEffect(()=>()=>{abort.current?.abort();window.speechSynthesis?.cancel()},[])
  function stop(){
    setPlaying(false);setSecond(0);setSpeaking(false)
    window.speechSynthesis?.cancel();setMessage('')
  }
  function update(next: typeof initial){
    stop();setSuggestion('');setRaw('');setState(next)
  }
  function change(key:Key,value:string,noticeChange=correction){
    const history=key==='where'?trackVenue(venues,prior.current,value):venues
    update({...state,brief:{...b,[key]:value},venues:history,correction:noticeChange})
  }
  function save(){
    if(!out) return
    try {
      localStorage.setItem(storageKey,JSON.stringify(state));setSaved(state);prior.current=b.where
      setMessage('已保存到本机浏览器。下次打开将恢复这版活动。')
    } catch {setMessage('浏览器未允许存储，请下载材料包保存。')}
  }
  function move(){
    const venue=b.where==='学生活动中心'?(venues.at(-1)||sample.where):'学生活动中心'
    prior.current=b.where;change('where',venue,true);prior.current=venue
    setTab('群通知');setMessage('已更新四份预览。请重新导出并替换此前发布的文件。')
  }
  async function copy(value:string){
    try {await navigator.clipboard.writeText(value);setMessage('已复制到剪贴板')}
    catch {setMessage('浏览器未允许复制，请选中文本手动复制。')}
  }
  function speak(){
    if(speaking){stop();return}
    if(!out||!window.speechSynthesis){setMessage('当前浏览器没有可用的朗读功能。');return}
    const speech=new SpeechSynthesisUtterance(out.narration)
    speech.lang='zh-CN'; speech.onend=()=>setSpeaking(false)
    speech.onerror=e=>{setSpeaking(false);if(!['canceled','interrupted'].includes(e.error))setMessage('未找到可用声音，请检查系统中文语音包。')}
    setSpeaking(true);window.speechSynthesis.speak(speech)
  }
  async function publish(single=false){
    if(!out||!poster.current) return
    setBusy(true)
    try {
      const snapshot=document.createElement('canvas')
      draw(snapshot,out.poster,theme)
      const art=await png(snapshot)
      if(single) download(art,b.title+'-海报.png')
      else {
        const blob=await archive({'01-群通知.txt':correction?correctionText:out.notice,'02-海报.png':art,'03-口播稿.txt':out.narration,'04-字幕.srt':out.srt,
          '05-活动信息.json':JSON.stringify({brief:b,theme,tone,correction},null,2)})
        download(blob,b.title+'-宣传包.zip')
      }
      setMessage(single?'已请求下载海报':'已请求下载 5 份材料。视频请在短视频页单独导出。')
    }catch(e){setMessage(err(e))}finally{setBusy(false)}
  }
  async function record(){
    const canvas=movie.current
    if(!canvas||!out) return
    stop();setBusy(true);const controller=new AbortController();abort.current=controller
    try {
      const film=await recordFrames(canvas,15,t=>draw(canvas,b,theme,{scenes:out.scenes,seconds:t}),controller.signal,setSecond)
      download(film,b.title+'-竖屏.webm');setMessage('已请求下载无声竖屏视频。')
    }catch(e){setMessage(err(e))}finally{setBusy(false);abort.current=null}
  }
  const correctionText='【地点变更】'+b.title+'的举办地点已调整为「'+b.where+'」。请以本条通知为准，提醒室友及时查看。\n\n时间　'+b.when+'\n参与　'+b.action+'\n\n'+b.organizer
  const currentText=out?(tab==='群通知'?(correction?correctionText:out.notice):out.narration):''
  return <main className="campaign">
    <div className="cp-head"><div><p className="cp-eyebrow">CAMPUS STUDIO　/　公寓部</p>
      <h1>活动宣传台</h1><p>填写一次活动信息，通知、海报、口播和短视频同步更新。</p></div>
      <div className="cp-actions"><button disabled={busy||!out} onClick={save}>保存草稿{dirty?' •':''}</button>
      <button className="cp-primary" disabled={busy||!out} onClick={()=>publish()}>↓　下载宣传包</button></div>
    </div>
    <div className="cp-strip" data-invalid={!!issue} role="status">
      <strong>{issue?'请检查活动信息':'✓　四份预览同步'}</strong>
      <span>{issue||message||(saved===initial&&!dirty?'当前为虚构示例，可直接编辑或模拟临时换场地。':'请核对时间和地点，已下载文件需重新导出。')}</span>
      <button disabled={busy} onClick={move}>{b.where==='学生活动中心'?'恢复原地点':'模拟雨天换场地'} ↗</button>
    </div>
    <div className="cp-grid">
      <section className="cp-panel"><div className="cp-row"><h2>活动信息</h2>
        <button className="cp-link" disabled={busy} onClick={()=>{if(confirm('用示例替换当前编辑内容？已保存的草稿会保留到下次保存。')){prior.current=sample.where;update(initial)}}}>恢复示例</button></div>
        <fieldset disabled={busy}>
          {fields.map(([key,label,limit])=><label key={key}>{label}
            <input maxLength={limit} value={b[key]} onFocus={()=>{if(key==='where')prior.current=b.where}} onChange={e=>change(key,e.target.value)} /></label>)}
          <div className="cp-row"><span>通知语气</span><div className="cp-buttons">{styles.map(v=><button key={v} aria-pressed={tone===v} onClick={()=>update({...state,tone:v})}>{v}</button>)}</div></div>
        </fieldset>
      </section>
      <section className="cp-panel cp-art"><div className="cp-row"><h2>活动海报</h2><span>1080 × 1440</span></div>
        {out?<canvas ref={poster} aria-label={b.title+'，'+b.when+'，'+b.where}/>:<p>补全信息后显示海报</p>}
        <div className="cp-row"><div className="cp-buttons">{themes.map(v=><button key={v} disabled={busy} aria-pressed={theme===v} onClick={()=>update({...state,theme:v})}>{v}</button>)}</div>
        <button className="cp-link" disabled={!out||busy} onClick={()=>publish(true)}>↓ PNG</button></div>
      </section>
      <section className="cp-panel cp-content">
        <div className="cp-tabs">{tabs.map(v=><button key={v} disabled={busy} aria-pressed={tab===v} onClick={()=>{stop();setTab(v)}}>{v}</button>)}</div>
        {!out?<p>修改左侧信息后即可预览。</p>:tab==='群通知'||tab==='口播稿'?<>
          <div className="cp-row"><h2>{tab==='群通知'?'宿舍群发布稿':'现场广播稿'}</h2>{tab==='群通知'?<button className="cp-link" onClick={()=>{setState({...state,correction:!correction});setMessage('宣传包将使用当前显示的群通知。')}}>{correction?'切换为常规通知':'切换为变更通知'}</button>:<span>{currentText.length} 字</span>}</div>
          <pre>{currentText}</pre>
          <div className="cp-actions"><button className="cp-primary" onClick={()=>copy(currentText)}>复制{tab}</button>
          {tab==='口播稿'&&<button onClick={speak}>{speaking?'停止朗读':'▷ 本机试听'}</button>}</div>
          <p className="cp-hint">{tab==='群通知'?'宣传包内含群通知、海报、口播稿、字幕和活动信息。短视频单独导出。':'使用系统语音试听。宣传包保存文字稿，试听音频不会写入视频。'}</p>
        </>:tab==='短视频'?<>
          <canvas ref={movie} aria-label="竖屏宣传视频预览"/>
          <input type="range" aria-label="播放进度" min="0" max="15" step="0.1" disabled={busy} value={second} onChange={e=>{setPlaying(false);setSecond(+e.target.value)}}/>
          <div className="cp-row"><span>{second.toFixed(1)} / 15 秒</span><span>9∶16 · 无声</span></div>
          <div className="cp-actions">{busy?<button onClick={()=>abort.current?.abort()}>取消录制</button>:<>
            <button onClick={()=>{if(!playing)setSecond(0);setPlaying(!playing)}}>{playing?'停止':'▷ 播放'}</button>
            <button className="cp-primary" onClick={record}>导出 WebM</button></>}</div><p>录制时请保持页面在前台。</p>
        </>:<>
          <h2>只润色宣传语</h2><p>将下方指令发给你选用的 AI，再粘贴答复。应用不会自动上传资料。只允许修改宣传语，采纳前请人工核实。</p>
          <textarea readOnly aria-label="润色指令" value={prompt(b,tone)} />
          <button onClick={()=>copy(prompt(b,tone))}>复制指令</button>
          <textarea aria-label="模型回复" placeholder={'粘贴回复，例如 {"hook":"旧物有了新故事"}'} value={raw} onChange={e=>{setRaw(e.target.value);setSuggestion('');setMessage('')}} />
          <button onClick={()=>{try {setSuggestion(readSuggestion(raw,b,venues));setMessage('已通过格式和常见风险词检查，请核实语义。')} catch(e){setMessage(err(e))}}}>检查建议</button>
          {suggestion&&<div><p>原文　{b.hook}</p><p>建议　{suggestion}</p><button className="cp-primary" onClick={()=>change('hook',suggestion)}>采纳建议</button></div>}
        </>}
      </section>
    </div>
  </main>
}
