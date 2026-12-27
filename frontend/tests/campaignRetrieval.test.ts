import test from 'node:test'
import assert from 'node:assert/strict'
import {sample,styles} from '../src/campaign/brief.ts'
import {recommend} from '../src/campaign/recommend.ts'

test('离线推荐按话题、语气选句，保留来源和命中词',()=>{
  const found=styles.map(tone=>recommend(sample,tone,[]))
  for(const result of found){
    assert.equal(result?.topic,'闲置交换')
    assert.ok(result.matches.includes('旧物交换'))
    assert.ok(!result.matches.includes('物交'))
  }
  assert.equal(new Set(found.map(r=>r?.hook)).size,3)
})
test('宿舍常用场景均可推荐，未知主题不冒充模型生成',()=>{
  for(const [title,topic] of Object.entries({'消防用电排查':'安全用电','静音就寝':'安静休息','寝室大扫除':'卫生整理','社团招新':'社团招新','图书漂流':'图书漂流','最美寝室评选':'文明寝室','创意门牌设计':'寝室设计','环保纸箱回收':'环保回收','迎新志愿互助':'志愿互助','趣味运动会':'运动挑战','手工编织':'手作体验'})){
    for(const tone of styles)assert.equal(recommend({...sample,title,action:'参加'},tone,[])?.topic,topic)
  }
  assert.equal(recommend({...sample,title:'天文观星',action:'带望远镜'},'亲切',[]),null)
})
test('不重复当前宣传语，也不使用含旧地点的候选',()=>{
  const item=recommend(sample,'亲切',[])!
  assert.notEqual(recommend({...sample,hook:item.hook},'亲切',[])?.hook,item.hook)
  assert.notEqual(recommend(sample,'亲切',['故事'])?.hook,item.hook)
})
