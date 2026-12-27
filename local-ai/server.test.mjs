import test from 'node:test'
import assert from 'node:assert/strict'
import {chatRequest,generate,engine,model,application,origin} from './server.mjs'
import {sample,readSuggestion} from '../frontend/src/campaign/brief.ts'
const data={title:sample.title,action:sample.action,tone:'亲切'}
const good={model,done:true,message:{content:'{"hook":"旧物换新友，故事接着走"}'}}
test('仅传递活动名称、参与方式和语气，拒绝额外字段及模型选择',()=>{
  for (const bad of [sample,{},null,{...data,title:' '},{...data,action:'x'.repeat(33)},{...data,tone:'???'},{...data,model:'cloud'},{...data,where:'操场'}])assert.throws(()=>chatRequest(bad))
  const request=chatRequest(data)
  for(const val of [sample.where,sample.when,sample.organizer,sample.hook]) assert.ok(!JSON.stringify(request).includes(val))
  assert.equal(request.model,model)
  assert.deepEqual(request.format.required,['hook'])
})
test('模拟本机回复，校验请求与返回值，不能替代模型实测',async()=>{
  const request=chatRequest(data)
  const result=await generate(request,AbortSignal.timeout(1000),async (url,options)=>{
    assert.equal(url,engine+'/api/chat')
    assert.equal(options.redirect,'error')
    assert.deepEqual(JSON.parse(options.body),request)
    return Response.json(good)
  })
  assert.equal(readSuggestion(result.raw,sample,[]),'旧物换新友，故事接着走')
})
test('缺失模型、错误模型及截断响应不能作为候选',async()=>{
  for(const bad of [{...good,model:'unknown'},{...good,done:false},{...good,done_reason:'length'},{}])
    await assert.rejects(generate(chatRequest(data),undefined,async()=>Response.json(bad)),/format/)
  await assert.rejects(generate(chatRequest(data),undefined,async()=>new Response('',{status:404})),/missing/)
})
test('本机服务只允许本源请求且拒绝无关数据',async(t)=>{
  const app=application('test page',async()=>Response.json(good))
  t.after(()=>app.close())
  await new Promise((resolve,reject)=>{app.once('error',reject);app.listen(0,'127.0.0.1',resolve)})
  const url='http://127.0.0.1:'+app.address().port+'/api/campaign/suggest'
  const {request}=await import('node:http')
  function post(source,body){return new Promise((resolve,reject)=>{
    const r=request(url,{method:'POST',headers:{Host:new URL(origin).host,Origin:source,'Content-Type':'application/json'}},res=>{
      const parts=[]
      res.on('data',x=>parts.push(x))
      res.on('end',()=>resolve([res.statusCode,JSON.parse(Buffer.concat(parts).toString())]))
    })
    r.setTimeout(2500,()=>r.destroy(Error('loopback timeout')))
    r.on('error',reject);r.end(JSON.stringify(body))
  })}
  assert.equal((await post('https://other.example',data))[0],403)
  assert.equal((await post(origin,sample))[0],400)
  assert.equal((await post(origin,{...data,title:'a'.repeat(2100)}))[0],413)
  const [status,result]=await post(origin,data)
  assert.equal(status,200)
  assert.equal(result.raw,good.message.content)
})
