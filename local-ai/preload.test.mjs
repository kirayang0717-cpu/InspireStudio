import test from 'node:test'
import assert from 'node:assert/strict'
import { warmup, model, engine, keepAlive, chatRequest } from './server.mjs'
import { sample, compile, readSuggestion } from '../frontend/src/campaign/brief.ts'

test('预加载不发送活动内容，后续推理保持相同的上下文和驻留时间',async()=>{
  const request=chatRequest({title:sample.title,action:sample.action,tone:'亲切'})
  await warmup(async(url,options)=>{
    assert.equal(url,engine+'/api/generate')
    assert.equal(options.redirect,'error')
    const item=JSON.parse(options.body)
    assert.deepEqual(item,{model,prompt:'',stream:false,keep_alive:keepAlive,options:{num_ctx:request.options.num_ctx}})
    assert.equal(item.keep_alive,request.keep_alive)
    return Response.json({model,done:true})
  })
})
test('未完成或模型错误时不能报告预加载成功',async()=>{
  for(const obj of [{model,done:false},{model:'unrelated',done:true}]){
    await assert.rejects(warmup(async()=>Response.json(obj)),/未确认/)
  }
  await assert.rejects(warmup(async()=>new Response(null,{status:503})),/503/)
})
test('本机实测建议采纳后同步更新，时间和地点保持不变',()=>{
  const hook=readSuggestion(JSON.stringify({hook:'换新生活，旧物有新用'}),sample,[])
  const out=compile({...sample,hook},'亲切')
  assert.deepEqual(out.poster,{...sample,hook})
  for(const value of [out.notice,out.narration,out.srt,out.scenes.flat().join(' ')]){
    for(const field of [hook,sample.when,sample.where,sample.title,sample.organizer,sample.action])assert.ok(value.includes(field))
    assert.ok(!value.includes(sample.hook))
  }
})
test('模型自带的句末标点只朗读一次',()=>{
  for(const hook of ['旧物换新意，共享好心情。','来换点新鲜感！','下一个主人会是你吗？']){
    const result=compile({...sample,hook},'亲切')
    assert.ok(result.narration.includes(hook+'活动时间'))
  }
})
