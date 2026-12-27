import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compile, fields, prompt, readSuggestion, sample, styles, validate, trackVenue, twoLines } from '../src/campaign/brief.ts'

test('moving indoors replaces the venue in four outputs without mutating the previous version', () => {
  const before = compile(sample,'亲切')
  for (const tone of styles) {
    const next = {...sample,where:'学生活动中心'}
    const after = compile(next,tone,[sample.where])
    for (const out of [after.notice,after.narration,after.poster.where,after.srt]) {
      assert.ok(out.includes(next.where))
      assert.ok(!out.includes(sample.where))
    }
    assert.ok(after.srt.includes('00:00:05,000 --> 00:00:10,000'))
    assert.ok(after.srt.includes('00:00:15,000'))
  }
  assert.equal(before.poster.where,sample.where)
})
test('rejects silent truncation, empty fields and control characters', () => {
  for (const [key,,max] of fields) {
    for (const value of ['  ','\nabc','字'.repeat(max+1)]) assert.throws(()=>compile({...sample,[key]:value},'亲切'))
    assert.equal(validate({...sample,[key]:'字'.repeat(max)}),'')
  }
})
test('a stale venue in a free-text field blocks export even with inserted whitespace', () => {
  assert.throws(()=>compile({...sample,where:'学生活动中心',action:'去凤栖苑 广场登记'},'活泼',[sample.where]),/旧地点/)
})
test('suggestions cannot override factual keys or add typical incentive claims', () => {
  for (const value of ['{}','null','{"hook":"欢迎","where":"另一栋"}','{"hook":"送学分"}','{"hook":"下午三点见"}','{"hook":"领１００元"}','随机文字']) assert.throws(()=>readSuggestion(value,sample,[]))
  assert.equal(readSuggestion('```json\n{"hook":"让旧物走进新的故事"}\n```',sample,[]),'让旧物走进新的故事')
  for (const fact of [sample.where,sample.when,sample.organizer]) assert.ok(!prompt(sample,'简洁').includes(fact))
})

test('indoor fallback remembers the most recent previous location after repeated moves',()=>{
  let history:string[]=[]
  for (let i=0;i<6;i++){
    history=trackVenue(history,sample.where,'学生活动中心')
    assert.equal(history.at(-1),sample.where)
    history=trackVenue(history,'学生活动中心',sample.where)
    assert.equal(history.at(-1),'学生活动中心')
  }
  assert.deepEqual(trackVenue(history,sample.where,sample.where),history)
})
test('poster breaks the action at its comma and preserves every character',()=>{
  assert.deepEqual(twoLines(sample.action),['带一件干净完好的闲置物品，','现场自由交换'])
  assert.equal(twoLines('宿舍交换📚计划').join(''),'宿舍交换📚计划')
})
