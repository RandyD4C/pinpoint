// A miniature landscape drawn on an integer grid for the example screenshots.
const {PNG}=require('pngjs'),fs=require('node:fs')
let img,seed=314159
function init(w,h){img=new PNG({width:w,height:h});img.data.fill(0)}
const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
const r=(m,n)=>Math.floor(m+rand()*(n+1-m))
const pick=a=>a[r(0,a.length-1)]
const {floor,ceil,round,sin,cos,max,min,sqrt,abs}=Math
const cache={}
function rgb(c){return cache[c]??(cache[c]=[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)))}
function px(x,y,c){
  x=round(x);y=round(y)
  if(x<0||x>=img.width||y<0||y>=img.height)return
  const k=4*(y*img.width+x),a=rgb(c)
  img.data[k]=a[0];img.data[k+1]=a[1];img.data[k+2]=a[2];img.data[k+3]=255
}
function box(x,y,w,h,c){for(let i=0;i<w;i++)for(let j=0;j<h;j++)px(x+i,y+j,c)}
function line(x,y,u,v,c){
  let n=max(1,abs(u-x),abs(v-y))
  for(let i=0;i<=n;i++)px(x+(u-x)*i/n,y+(v-y)*i/n,c)
}
function oval(x,y,w,h,c){
  for(let i=-h;i<=h;i++){
    const a=round(w*sqrt(1-i*i/((h+.15)*(h+.15))))
    line(x-a,y+i,x+a,y+i,c)
  }
}
function poly(points,c){
  const ys=points.map(p=>p[1])
  for(let y=ceil(min(...ys));y<=floor(max(...ys));y++){
    let hits=[]
    for(let i=0;i<points.length;i++){
      const [x1,y1]=points[i],[x2,y2]=points[(i+1)%points.length]
      if((y1>y)!=(y2>y))hits.push(x1+(y-y1)*(x2-x1)/(y2-y1))
    }
    hits.sort((a,b)=>a-b)
    for(let i=1;i<hits.length;i+=2)for(let x=round(hits[i-1]);x<=round(hits[i]);x++)px(x,y,c)
  }
}
function save(name){fs.writeFileSync(name,PNG.sync.write(img))}
init(400,188)
const W=400,H=188
// Sky and clouds
const sky=['62b4e2','6ebfe8','7dc9ed','8ed4ed','9ddced','aee3eb','bfe8e6','ceece5','e1f1dc','f8f4d8','fff5cb']
for(let y=0;y<100;y++)box(0,y,W,1,sky[min(sky.length-1,floor(y/8))])
const sunX=139,sunY=52
oval(sunX,sunY,26,26,'c6e7de')
oval(sunX,sunY,23,23,'e3efd3')
oval(sunX,sunY,20,20,'fff4c6')
oval(sunX,sunY,18,18,'fffcd6')
function cloud(x,y,rad){
  const nodes=[]
  for(let i=0;i<12;i++){
    const s=(i-6)/6,b=round(rad*(1-abs(s)*.72)*(.54+rand()*.5))
    nodes.push([x+round(s*rad*1.75),y-r(0,b*.95),r(b,b*1.7),b])
  }
  for(const [a,b,w,h] of nodes)oval(a,b,w,h,'fffae3')
  for(const [a,b,w,h] of nodes)oval(a-2,b+4,max(2,w-1),h,'fff3d9')
  for(const [a,b,w,h] of nodes)oval(a-3,b+7,max(2,w-2),max(2,h-1),'ffe7cb')
  box(x-rad*2,y,rad*4,4,'fff1d4')
  for(let i=0;i<26;i++)box(r(x-rad*3,x+rad*2),y+r(-1,8),r(3,rad+1),1,pick(['fff2d8','ffefd4','fff8e2']))
}
cloud(22,40,28);cloud(82,51,12);cloud(361,44,27);cloud(283,38,13)
cloud(230,55,12);cloud(209,29,6);cloud(106,24,6)
for(let i=0;i<22;i++)box(r(0,410),r(51,66),r(4,22),1,'fff6dc')
for(const [x,y,k] of [[190,42,4],[179,37,3],[201,33,2],[165,47,2],[215,45,2]]){
  line(x-k,y-1,x-2,y-1,'477795');line(x-1,y,x,y+1,'477795')
  line(x+1,y,x+k-1,y-2,'477795');px(x+k,y-2,'477795')
}
// Layered ridges
function ridge(points,colors,rough){
  let j=0,walk=0
  for(let x=0;x<W;x++){
    while(points[j+1][0]<x)j++
    let [l,a]=points[j],[r,b]=points[j+1],t=(x-l)/(r-l)
    walk=walk*.68+(rand()-.5)*rough
    const y=round(a+(b-a)*t+walk)
    box(x,y,1,115-y,colors[0])
    if(b>a&&colors[1])box(x,y,1,1+floor((1-t)*max(0,b-a)*1.45),colors[1])
  }
}
ridge([[0,57],[27,68],[52,51],[75,68],[94,60],[112,73],[132,67],[145,72],[160,65],[173,68],[193,49],[207,62],[224,53],[244,67],[266,55],[283,65],[303,50],[319,60],[347,48],[372,60],[400,44]],['85b5cc','a0c9d4'],2.6)
ridge([[0,70],[24,58],[59,78],[82,67],[122,83],[171,73],[189,78],[218,62],[266,79],[296,65],[331,74],[356,62],[400,74]],['639cba','77b4c6'],2.2)
ridge([[0,69],[29,74],[46,70],[80,81],[97,79],[135,88],[157,84],[183,88],[211,77],[262,84],[299,72],[364,78],[400,63]],['538e99','68a9ab'],1.9)
function pine(x,y,h,c){
  line(x,y-h,x,y,c)
  for(let i=1;i<h;i++){
    const w=floor(i*.25*(.6+rand()*.65))
    line(x-w,y+i-h,x+w,y+i-h,c)
  }
}
for(let x=-5;x<W;x+=r(1,5)){
  const v=round(92+sin(x*.07)*2-abs(x-155)*.043)
  pine(x,v,r(3,9),pick(['518989','477c82','5b9693']))
}
for(let x=0;x<W;x++){
  const y=round(87+5*sin(x*.032-2)+sin(x*.055+.6))
  box(x,y,1,34,'78b77b')
  box(x,y,1,3,'aed379')
}
for(let i=0;i<550;i++){
  const x=r(0,400),y=r(94,103)
  box(x,y,r(1,4),1,pick(['98c06d','bcdb71','86be6a']))
}
// Distant orchard
const leaf=['204f50','276a57','408553','70a949','a4c950','d6de67']
function hedge(x,y,w,h,pal=leaf){
  oval(x,y,w,h,pal[0])
  for(let i=0;i<w*1.7;i++){
    const dx=r(-w,w),dy=round(-h*sqrt(max(0,1-dx*dx/(w*w))))
    const s=r(1,max(2,w*.24))
    oval(x+dx,y+dy+r(0,h*.8),s,s,pal[1])
  }
  for(let i=0;i<w*2.6;i++){
    const dx=r(-w,w),dy=round(-h*sqrt(max(0,1-dx*dx/(w*w))))
    const s=r(1,max(1,floor(w*.18)))
    let z=clampIndex(3-floor((dx/w)*1.4)+r(-1,1),1,4)
    oval(x+dx,y+dy+r(0,ceil(h*.5)),s,s,pal[z])
    if(rand()>.43)box(x+dx-s,y+dy+r(0,s),r(1,3),1,pal[z+1])
  }
}
function clampIndex(v,a,b){return Math.min(b,Math.max(a,v))}
for(let x=-5;x<W;x+=r(3,10)){
  const y=round(97+sin(x*.067)*2-abs(x-162)*.041)
  if(x<122||x>164)hedge(x,y,r(3,8),r(2,6),['32736b','428667','58985d','68ab61','92c75f','bdda6b'])
}
// Golden strip fields
for(let x=0;x<W;x++){
  const h=round(99+sin(x*.039)*2)
  box(x,h,1,28,'e7bb4c');box(x,h,1,3,'f9da62')
  if(x%3===1)box(x,h+2,1,2,'fbe781')
}
for(let i=0;i<770;i++)box(r(0,400),r(103,115),r(1,4),1,pick(['f8da57','d9a446','ffc854']))
// The river curves from the distant field toward the foreground.
const river=(y)=>{let t=(y-94)/94;return 144+sin(t*9-1)*(.08+t)*64-105*t}
const half=y=>1+Math.pow((y-94)/94,1.65)*78
for(let y=94;y<H;y++){
  const x=round(river(y)),d=round(half(y))
  box(x-d-3,y,2*d+6,1,'fff6ba')
  box(x-d-1,y,2*d+2,1,y<108?'94ded8':y<126?'63cad0':y<146?'4db8c4':'388db7')
  for(let i=0;i<d/6;i++)box(r(x-d,x+d),y,r(1,7),1,pick(['8be6df','acecdf','fdf9c8','65d1d0']))
}
function hillTop(x){return round(108+13*sin(x*.013+.45)-6*sin(x*.023+.7)+3*cos(x*.035))}
for(let x=0;x<W;x++){
  for(let y=hillTop(x);y<H;y++){
    const right=x>river(y)+half(y),left=x<river(y)-half(y)
    if(right||left){
      let c=y<hillTop(x)+2?'d9e96c':y<hillTop(x)+6?'b3d953':y<134?'98c84b':y<156?'84ba49':'6aaa46'
      if(abs(x-river(y))-half(y)<3)c='509555'
      px(x,y,c)
    }
  }
}
for(let n=0;n<2900;n++){
  const x=r(0,W),y=r(hillTop(x),H),t=y-hillTop(x)
  if(abs(x-river(y))<half(y)+4)continue
  box(x,y,r(1,t>12?5:3),1,pick(t<9?['e4ec78','f6e06a','acd14a']:['a7d040','549c43','9fcb44','ceeb63','85b948']))
}
// Wheat on the right
for(let y=118;y<163;y++){
  const l=round(310-(y-118)*1.14)
  for(let x=l;x<W;x++){
    const v=((round((x-286)/(1+(y-118)*.014))%14)+14)%14
    px(x,y,v<3?'a16b32':v<6?'cf8d32':v<10?'e3a22f':'fcc044')
    if(v>4&&rand()>.55)box(x,y-r(1,3),r(1,2),2,pick(['ffdf60','f6b13c','ffe277']))
  }
}
// Winding cart path
function pathY(y){const t=y-106;return 284-t*1.24-27*sin(t*.085)}
for(let y=106;y<H;y++){
  const x=round(pathY(y)),w=round(3+Math.pow((y-106)/82,1.35)*32)
  box(x-w-2,y,w*2+3,1,'b2aa48');box(x-w,y,w*2,1,'f8cf72')
  for(let j=0;j<w/3;j++)box(r(x-w,x+w),y,r(1,4),1,pick(['ffd981','ffd67a','f3b756','ffec94']))
}
function poplar(x,y,h){
  box(x-1,y-h,3,h,'6b5430')
  for(let j=0;j<h*.8;j++){
    const w=round(sin(j/(h*.82)*Math.PI)*h*.112+rand())
    box(x-w,y-h+j,2*w+1,1,'285547')
    box(x-w,y-h+j,w+1,1,'50863f')
    if(j<h*.65)box(x-w-1,y-h+j,r(1,3),1,pick(['7faf40','b8ce49']))
  }
}
for(const p of [[207,102,24],[220,100,30],[265,102,22],[335,99,28],[346,103,40],[356,98,21],[370,95,38],[192,100,16]])poplar(...p)
for(let i=0;i<12;i++)hedge(r(202,360),r(100,107),r(5,10),r(3,7))
function windmill(x,y){
  const P=(a,b,c)=>px(x+a,y+b,c),B=(a,b,w,h,c)=>box(x+a,y+b,w,h,c)
  for(let j=0;j<33;j++){
    const w=6+floor(j/8)
    B(-w,-32+j,w*2,1,'5b4037')
    B(-w+1,-32+j,w*2-2,1,'ffedb0')
    B(3,-32+j,w-4,1,'da9259')
    if(rand()<.24)B(r(-5,1),-32+j,2,1,'efc479')
  }
  B(-2,-7,5,8,'604036');B(-1,-6,2,6,'9c5e39')
  B(-1,-17,2,4,'663f34')
  for(let j=0;j<9;j++){B(-j,-40+j,2*j+1,1,'6f4036');B(1-j,-40+j,j+1,1,'ec5730');B(1,-39+j,j,1,'ab3822')}
  const f=(j,k,a,c)=>P(round(cos(a)*j-sin(a)*k),round(sin(a)*j+cos(a)*k)-31,c)
  for(let b=0;b<4;b++){
    const a=-.5+b*Math.PI/2
    for(let j=1;j<25;j+=.32)for(let k=0;k<(j<8?1.3:4.75);k+=.45)f(j,k,a,k<.92||j>23.7||k>4?'5f3d31':j%4<.8?'c38955':'fff5cc')
  }
  oval(x,y-31,3,3,'643830');oval(x,y-31,1,1,'fbd967')
}
windmill(238,106)
function house(x,y){
  const B=(u,v,w,h,c)=>box(x+u,y+v,w,h,c)
  oval(x+8,y+1,41,4,'639040')
  B(-26,-23,67,24,'623e36');B(-24,-22,64,21,'ffde97')
  B(5,-21,35,20,'df8852');B(5,-21,35,6,'a64537');B(5,-15,35,2,'c56645')
  B(25,-43,6,27,'683937');B(26,-42,4,24,'c45238');B(24,-44,8,3,'7e4539')
  for(let j=0;j<24;j++){
    B(-10-j,-44+j,39+2*j,1,'693838')
    B(-9+j,-44+j,37,1,j<2?'ff8634':j%5===0?'cc3e20':pick(['eb5226','e84c24','e95423']))
    B(-9-j,-44+j,2*j,1,'ffd68a')
    B(-8-j,-44+j,2*j-2,1,'fff1ba')
    B(-10-j,-44+j,3,1,'ac3020')
    B(-9-j,-44+j,1,1,'fa6223')
    B(-10+j,-44+j,3,1,'a6321e')
    B(-8+j,-44+j,2,1,'ff8737')
    for(let i=0;i<5;i++)B(r(0,30)+j-5,-44+j,2,1,pick(['fa7228','fa8e34','c7371f']))
  }
  B(13,-21,39,3,'772d28');B(14,-22,37,1,'fd8139')
  B(-35,-21,5,2,'772d28')
  for(let j=0;j<12;j++)B(-24+r(0,25),-22-r(0,2),3,1,'ffd78a')
  B(-16,-30,9,9,'a75236');B(-15,-29,7,7,'493632');B(-12,-29,1,7,'ffd992');B(-15,-26,7,1,'ffd992')
  B(-22,-19,23,19,'d7552d');B(-20,-18,19,18,'713632');B(-19,-16,17,15,'994432')
  for(let i=-18;i<-2;i+=3)B(i,-16,1,15,'b54c32')
  for(let i=-19;i<-2;i+=9){
    line(x+i,y-15,x+i+7,y-2,'ffdd8f');line(x+i+7,y-15,x+i,y-2,'ffe29a')
  }
  B(-12,-16,2,16,'ffe19b');B(-22,-19,23,2,'fff2bf')
  for(let j=0;j<3;j++){
    B(8+j*11,-14,9,9,'efb766');B(9+j*11,-13,7,7,'683936');B(12+j*11,-13,1,7,'e89353');B(9+j*11,-10,7,1,'fbd483')
  }
  for(let i=0;i<6;i++)oval(x+27+round(i*1.9),y-48-i*2,r(1,3),r(1,2),'fff5d6')
}
house(294,110)
hedge(253,109,15,5);hedge(345,109,15,5)
function fence(path,h){
  for(let k=1;k<path.length;k++){
    const [x,y]=path[k-1],[u,v]=path[k]
    for(let j of [.31,.72])for(let z=0;z<4;z++)line(x,y-round(j*h)+z,u,v-round(j*h)+z,['744631','fff1ad','d69046','755434'][z])
  }
  for(const [x,y] of path){
    box(x-2,y-h,5,h+1,'604031');box(x-1,y-h,3,h,'da8d47')
    box(x-2,y-h+1,2,h-2,'ffe78f');box(x-2,y-h,4,2,'fff6cb');box(x+1,y-h+3,1,2,'b95733')
    box(x-3,y,6,2,'557b33')
  }
}
fence([[174,128],[188,125],[202,123],[216,121],[230,119]],10)
fence([[317,118],[333,119],[349,119],[365,120],[381,121]],10)
function sheep(x,y){
  oval(x,y+1,7,2,'639341')
  for(let i of [-4,2])box(x+i,y-3,2,4,'413732')
  oval(x,y-5,6,4,'ceb38a')
  for(let i=-3;i<=3;i+=3)oval(x+i,y-6,3,3,'ffefd5')
  box(x+3,y-6,5,5,'4d3831');box(x+2,y-7,7,2,'775143')
  px(x+6,y-5,'fff5df');box(x+4,y-8,3,2,'fff2c9')
}
sheep(173,140);sheep(191,146);sheep(63,114)
// Framing trees
function tree(x,y,h,scale){
  oval(x,y+2,round(h*.55),4,'387743')
  const branch=(a,b,u,v,w)=>{
    for(let i=-w;i<w;i++)line(x+a+i,y+b,x+u+i,y+v,i<-w*.6?'ae6932':i>w*.1?'473332':'79422c')
  }
  branch(0,2,2,-.72*h,round(.08*h))
  branch(0,-h*.21,-h*.24,-h*.49,round(.047*h))
  branch(0,-h*.29,h*.26,-h*.64,round(.036*h))
  branch(0,-h*.42,-h*.13,-h*.65,round(.033*h))
  const crown=(a,b,w,pal)=>{
    const R=round(h*w*scale),u=round(x+a*h*scale),v=round(y-b*h)
    oval(u,v,R,round(R*.8),pal[0])
    for(let j=0;j<18;j++){
      const k=j/18*Math.PI*2
      oval(u+round(cos(k)*R*.86),v+round(sin(k)*R*.65),r(3,ceil(R*.34)),r(3,ceil(R*.36)),pal[0])
    }
    for(let j=0;j<R*2;j++){
      const a=r(-R,R),z=sqrt(max(0,1-a*a/(R*R)))*R*.68
      const b=r(-z,z*.65)
      const xx=u+a,yy=v+b
      const rad=max(2,r(1,ceil(R*.29)))
      const level=clampIndex(floor(2.1-1.9*b/R+.5*a/R+rand()*.7),1,4)
      oval(xx,yy,rad,round(rad*.87),pal[level-1])
      oval(xx+1,yy-1,rad-1,round(rad*.72),pal[level])
      for(let i=0;i<3;i++)box(xx+r(-rad,rad),yy+r(-rad,1),r(1,3),r(1,2),pal[level+1])
    }
  }
  crown(-.31,.56,.22,leaf);crown(.28,.59,.24,leaf);crown(-.14,.74,.27,leaf);crown(.1,.85,.27,leaf)
  for(let j=0;j<h*.19;j++){
    const a=x+r(-.375*h,.375*h)*scale,b=y-r(.48*h,.83*h)
    if(abs(a-x)>h*.27&&b<y-h*.72)continue
    box(a,b,1,2,'493e25');oval(a,b+3,2,2,'983524');box(a-1,b+1,3,3,'f05221');px(a,b+1,'ffdd67')
  }
}
tree(33,136,99,.99);tree(396,137,88,.92)
fence([[-2,175],[22,169],[46,163],[70,157],[94,151]],20)
fence([[294,159],[318,163],[342,167],[366,171],[390,175]],20)
for(let x=-6;x<=W+8;x+=r(6,13)){
  if(x>130&&x<277)continue
  const y=round(165+28*sin(x*.0082)+7*sin(x*.08))
  hedge(x,y,r(9,16),r(6,12))
  box(x-6,y+3,17,27,leaf[0])
}
function bloom(x,y,size){
  const h=size+2
  line(x,y,x,y+h,'407736');line(x,y+h-1,x+2,y+h-3,'89b435')
  const c=pick(['ff7027','ffcc31','ffed9b','fff6d4','ff7920','fffbe6'])
  box(x-size,y-1,2*size+1,2,c);box(x-1,y-size,2,2*size+1,c);box(x-1,y-1,2,2,c==='ff7027'?'ffed67':'ed8b25')
}
for(let i=0;i<375;i++){
  const x=r(-5,401),y=r(134,195)
  if(abs(x-pathY(y))<42||x>143&&x<205||y<157&&x>282)continue
  if(i%3===0)bloom(x,y,y>162?r(1,2):1)
  else{line(x,y,x+2,y-4,pick(['cadd50','639335','86b438']));line(x,y,x-1,y-2,'4c993d')}
}
save('assets/valley.png')

// Inventory sprites
init(18,18)
oval(8,8,8,8,'562f1b');oval(8,8,7,7,'c86911');oval(8,7,7,6,'ffc12a')
oval(8,7,5,5,'ffed70');oval(8,8,5,4,'ce6b0e');oval(8,8,4,4,'ee9420')
box(7,5,3,6,'ffde49');box(7,5,1,6,'fff276');box(10,5,1,6,'b35b12')
box(3,3,3,1,'fff9bc');box(2,4,2,3,'fff9bc');box(12,12,2,1,'ffdf3b')
save('assets/coin.png')
init(18,18)
for(let i=0;i<8;i++){
  const a=Math.PI*i/4
  line(8+round(7*cos(a)),8+round(7*sin(a)),8+round(8*cos(a)),8+round(8*sin(a)),'b95618')
}
oval(8,8,5,5,'b3530d');oval(8,8,4,4,'f59905');oval(8,7,4,3,'ffca0a');box(6,5,3,1,'fff4a0');box(5,6,1,2,'fff4a0')
save('assets/sun.png')
init(40,40)
const ink='412d25',wood='a45425',ivory='ffe78e'
oval(20,36,18,2,'e7d9af')
for(let i=0;i<3;i++){
  const x=9+i*9,y=19-i%2*4
  for(let j=-1;j<=1;j++){
    const X=x+j*4+i-1,Y=y-10+(j!=0?3:0)
    line(x,y,X,Y,'40672c')
    oval(X,Y,2,4,'275139');oval(X,Y-1,1,3,'6eab2e');px(X-1,Y-3,'b8db43')
  }
  if(i===1){oval(x,y+2,6,6,ink);oval(x,y+2,5,5,'e0431b');box(x-3,y-1,2,2,'ffd060');box(x-2,y-4,4,2,'55861c')}
  else{
    for(let j=0;j<14;j++){
      const w=5-floor(j/3),a=x+Math.sign(15-x)*floor(j/3)
      box(a-w,y-3+j,2*w+1,1,ink)
      if(j>0){box(a-w+1,y-3+j,2*w-1,1,'e45514');box(a-w+1,y-3+j,w,1,'ff8f13')}
      if(j%4===2)box(a-w+1,y-3+j,2,1,'ffe656')
    }
  }
}
box(3,22,35,6,ink)
box(5,27,31,7,ink);box(6,33,29,3,ink)
box(5,23,31,3,wood);box(5,23,31,1,'eaa941');box(6,23,18,1,ivory)
box(7,28,27,5,'6f381b')
for(let i=0;i<4;i++) {
  box(7+i*7,28,6,5,wood);box(8+i*7,28,4,5,'dc8531');box(8+i*7,29,1,3,'f8c660')
}
box(8,34,25,1,'cc762e');box(30,24,2,1,ink);box(8,24,2,1,ink)
save('assets/bushel.png')
