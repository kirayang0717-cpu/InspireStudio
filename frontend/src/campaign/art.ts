import type { Brief } from './brief.ts'
type Pen = CanvasRenderingContext2D
const palettes = {
  松林: ['#164537','#fbf4d9','#fb7046','#c1e577','#83bb9b'],
  靛蓝: ['#232e6a','#fff4d6','#f65b48','#ffcc54','#8baee4'],
  梅子: ['#5a233f','#fff3e2','#ec5774','#ffc778','#cf9eca']
}
export type Palette = keyof typeof palettes
export const themes = Object.keys(palettes) as Palette[]
function label(c: Pen, value:string, x:number,y:number,size:number,width:number,ink:string, weight=600){
  c.fillStyle=ink
  c.font=weight+' '+size+'px "Microsoft YaHei", "PingFang SC", sans-serif'
  c.fillText(value,x,y,width)
}
function scene(c:Pen, palette: string[], phase:number) {
  const [ink,paper,accent,lime,mint]=palette
  function path(d:string,color:string) {c.fillStyle=color; c.fill(new Path2D(d))}
  function rect(x:number,y:number,w:number,h:number,r:number,color:string) {
    c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle=color; c.fill()
  }
  function disc(x:number,y:number,r:number,color:string) {
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
  }
  function spark(x:number,y:number,s:number,color:string){
    c.save(); c.translate(x,y); c.scale(s,s)
    path('M0 -48 Q4 -4 42 0 Q4 4 0 48 Q-4 4 -42 0 Q-4 -4 0 -48',color)
    c.restore()
  }
  c.save()
  c.translate(0, 9*Math.sin(phase))
  c.beginPath(); c.ellipse(535,802,454,56,0,0,Math.PI*2); c.fillStyle=mint;c.fill()
  // Books, a small plant and a flower mug on the same shelf.
  rect(162,716,466,89,42,ink); rect(195,733,438,54,27,paper)
  rect(230,756,342,4,2,mint); rect(230,768,366,3,1,mint)
  path('M454 733 h51 v93 l-25 -20 -26 20 Z',accent)
  c.save();c.translate(192,630);c.rotate(-.065)
  rect(0,0,386,101,15,accent);rect(21,15,12,71,5,paper);rect(46,15,4,71,2,paper)
  label(c,'GOOD THINGS',79,65,34,263,ink,800);c.restore()
  path('M308 577 C178 500 235 413 264 412 C327 405 342 519 308 577 M310 577 C326 423 451 422 446 467 C445 518 406 540 310 577',ink)
  path('M305 580 Q152 557 164 485 Q224 451 305 580 M314 580 Q408 488 454 538 Q447 595 314 580',mint)
  path('M222 553 H399 L379 636 H241Z',lime);rect(214,539,194,25,8,lime)
  disc(308,588,14,ink)
  c.save();c.translate(706,660);c.rotate(.12+Math.sin(phase)*.04)
  c.strokeStyle=accent;c.lineWidth=42;c.beginPath();c.arc(123,-28,79,0,Math.PI*2);c.stroke()
  path('M-146 -144 H134 V38 Q134 122 51 122 H-59 Q-146 122 -146 38Z',accent)
  c.beginPath();c.ellipse(-6,-144,140,27,0,0,Math.PI*2);c.fillStyle=ink;c.fill()
  for(let k=0;k<7;k++) disc(-7+45*Math.sin(k*2*Math.PI/7),-10+45*Math.cos(k*2*Math.PI/7),27,paper)
  disc(-7,-10,27,lime);c.restore()
  spark(539,494,1.1,accent);spark(872,435,.67,ink);spark(943,741,.68,lime);spark(118,613,.6,ink)
  path('M602 456 Q689 366 803 449 L800 402 L862 492 L748 496 L786 471 Q686 404 602 456',ink)
  c.restore()
}
export function draw(canvas: HTMLCanvasElement,b:Brief, theme:Palette, film?:{scenes:string[][], seconds:number}) {
  const h=film?1920:1440
  if(canvas.width!==1080) canvas.width=1080
  if(canvas.height!==h) canvas.height=h
  const c=canvas.getContext('2d')
  if(!c) throw Error('当前浏览器不支持画布')
  const palette=palettes[theme], [ink,paper,accent,lime]=palette
  c.fillStyle=paper;c.fillRect(0,0,1080,h)
  c.textAlign='left'
  label(c,b.organizer,68,96,36,620,ink)
  c.textAlign='right';label(c,'CAMPUS   /   EVENT',1012,94,29,290,ink,800)
  c.fillStyle=ink;c.fillRect(68,126,944,3)
  c.textAlign='center'
  if(film) {
    const t=film.seconds, index=Math.min(2,Math.floor(t/5))
    c.save();c.translate(0,120);scene(c,palette,t*2.4);c.restore()
    label(c,b.title,540,367,102,960,ink,900)
    c.fillStyle=ink;c.fillRect(0,1080,1080,840)
    label(c,['01   /   活动预告','02   /   时间地点','03   /   如何参与'][index],540,1214,40,916,lime)
    const [a,d]=film.scenes[index]
    const lines=Array.from(a)
    if(lines.length>16) {
      const mid=Math.ceil(lines.length/2)
      label(c,lines.slice(0,mid).join(''),540,1380,64,960,paper)
      label(c,lines.slice(mid).join(''),540,1480,64,960,paper)
    } else label(c,a,540,1440,84,960,paper)
    label(c,d,540,1630,56,960,paper)
    c.fillStyle=accent;c.fillRect(0,1898,1080*t/15,22)
    return
  }
  label(c,b.title,540,275,116,954,ink,900)
  label(c,b.hook,540,362,46,940,ink,500)
  scene(c,palette,0)
  c.fillStyle=ink;c.beginPath();c.roundRect(53,887,974,498,42);c.fill()
  c.textAlign='left'
  for (const [i,key] of (['when','where','action'] as const).entries()) {
    const y=1000+135*i
    label(c,['时间','地点','参与'][i],110,y,36,98,lime)
    if(key==='action' && Array.from(b.action).length>17) {
      label(c,Array.from(b.action).slice(0,17).join(''),249,y-18,42,716,paper)
      label(c,Array.from(b.action).slice(17).join(''),249,y+45,42,716,paper)
    } else label(c,b[key],249,y,50,716,paper)
    if(i<2) {c.fillStyle=paper+'44';c.fillRect(108,y+48,855,2)}
  }
}
export function png(canvas:HTMLCanvasElement) {
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('无法生成 PNG')),'image/png'))
}
