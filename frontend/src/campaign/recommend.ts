import {readSuggestion, styles, type Brief, type Tone} from './brief.ts'

// Original copy library. Bigram retrieval is intentionally separate from LLM inference.
const library=[
  ['闲置交换','旧物交换 闲置物品 以物换物 跳蚤市场 二手集市 交换日 交换市集 物品置换 循环利用','带一件闲置，续一段故事','让闲置重回日常','你的闲置，或许正是我的心愿'],
  ['图书漂流','旧书 图书 漂流 书籍 阅读 读书 分享好书 书香 换书 书友','把读过的故事，送到下一双手里','让好书在你我之间流动','翻开别人珍藏的那一页'],
  ['卫生整理','清洁 打扫 卫生 内务 整理 收纳 大扫除 清扫 环境美化 断舍离','一起收拾出舒心的小天地','物归原位，心有余地','叫上室友，给房间换个心情'],
  ['安全用电','消防 安全 防火 用电 违规电器 插排 隐患 排查 断电 检查电器','多一份留心，多一份安心','留意用电细节，守护共同的家','一起找找藏在细节里的隐患'],
  ['文明寝室','文明寝室 寝室评比 文明宿舍 宿舍评选 优秀寝室 星级宿舍 最美寝室 集体荣誉','好室友，一起把小家照顾好','共建整洁有序的生活空间','晒出室友们的默契'],
  ['寝室设计','装饰 设计 宿舍文化节 寝室文化节 创意 布置 美化 改造 作品展示 门牌 摄影','把共同的回忆，布置进小家','用设计记录共同生活','把室友的脑洞搬进房间'],
  ['环保回收','回收 纸箱 塑料瓶 环保 分类 废品 垃圾 光盘 节约 低碳 节能','小小的举动，让资源再出发','少一点浪费，多一份珍惜','一起为绿色生活添点新意'],
  ['安静休息','静音 安静 休息 就寝 作息 熄灯 降噪 睡眠 早睡 夜间 轻声','轻一点，给室友留个好梦','轻声慢行，彼此安睡','把音量调小，把体贴调大'],
  ['社团招新','招新 招募 纳新 报名 加入 新成员 新干事 面试','期待和你一起，把想法变成行动','来做有用又有趣的事','把你的拿手好戏带来吧'],
  ['志愿互助','志愿 服务 互助 公益 帮扶 捐赠 爱心 迎新 搬运','搭一把手，给彼此一点温暖','让善意落在行动里','一起把热心变成行动'],
  ['运动挑战','运动 跑步 健身 比赛 跳绳 趣味运动会 体育 锻炼 竞赛 拔河','和室友一起，享受运动的快乐','一起动起来','喊上室友，组队开练'],
  ['手作体验','手作 手工 制作 编织 绘画 艺术 剪纸 手绘 拼贴 手工艺','用双手留下共同的回忆','动手做出自己的作品','带上好奇心，来玩点创意']
] as const
function pairs(text:string){
  return text.normalize('NFKC').split(/[\s\p{P}]+/u).flatMap(part=>{
    const letters=Array.from(part)
    return letters.slice(1).map((c,i)=>letters[i]+c)
  })
}
const phrases=library.map(row=>row[1].split(' '))
const sets=library.map(row=>new Set(pairs(row[1])))
const terms=new Set(sets.flatMap(s=>Array.from(s)))
const weights=new Map(Array.from(terms,key=>[key,Math.log((1+library.length)/(1+sets.filter(s=>s.has(key)).length))+1]))
export function recommend(b:Brief,tone:Tone,previous:string[]){
  const title=new Set(pairs(b.title)),action=new Set(pairs(b.action))
  const scores=sets.map((tokens,i)=>{
    let score=0
    const matches=phrases[i].filter(term=>b.title.includes(term)||b.action.includes(term))
    for(const key of tokens){
      if(!title.has(key)&&!action.has(key))continue
      score+=(weights.get(key)??1)*(title.has(key)?2:1)

    }
    return {i,score,matches:matches.length?matches:[library[i][0]]}
  }).sort((a,b)=>b.score-a.score)
  const best=scores[0]
  if(!best.score)return null
  const row=library[best.i]
  const start=styles.indexOf(tone)
  for(let j=0;j<3;j++){
    const pos=(start+j)%3
    const hook=row[pos+2]
    if(hook===b.hook)continue
    try{
      return {topic:row[0],matches:best.matches.slice(0,3),tone:styles[pos],hook:readSuggestion(JSON.stringify({hook}),b,previous)}
    }catch{ /* Skip a phrase if it overlaps a current or former venue. */ }
  }
  return null
}
