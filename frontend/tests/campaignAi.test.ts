import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sample, readSuggestion } from '../src/campaign/brief.ts'

const review=(hook:string)=>readSuggestion(JSON.stringify({hook}),sample,[])
test('时间：周六来操场不能成为已核实的宣传语',()=>{
  assert.throws(()=>review('周六来操场，给旧物找个新家'),/时间/)
  for (const hook of ['星期天一起逛','周 六见','明晚来交换','礼拜一一起换','周末等你来','本周见']) assert.throws(()=>review(hook),/时间/)
})
test('奖励：拒绝礼品、赠品和擅自加学分的承诺',()=>{
  for (const hook of ['现场可领礼品','现场可领礼 品','到场领好礼','赠送小礼物','参与加学分','免 费领券']) assert.throws(()=>review(hook),/奖励|收费/)
})
test('地点：单独的场地与联系方式也被拦截',()=>{
  for (const hook of ['来操场交换旧物','学生活动中心见','图书馆门口等你','凤栖苑 广场见']) assert.throws(()=>review(hook),/地点/)
  assert.throws(()=>review('扫码加群'),/联系/)
})
test('保留有画面感的正常文案，允许使用“一”作量词',()=>{
  for (const hook of ['带来一本旧书，换走一段新故事','带上闲置好物，来换一份惊喜','让好物遇到新主人']) assert.equal(review(hook),hook)
})
