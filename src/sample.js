// The example is made from local pixel sprites, so the sample is both inspectable and small.
async function example(){
  const sprites=await Promise.all([/*sprites*/].map(src=>new Promise((ok,bad)=>{
    const img=new Image();
    img.onload=()=>ok(img);img.onerror=bad;img.src=src;
  })));
  await document.fonts.load('600 28px Geist');
  const [farm,coin,sun,basket]=sprites;
  function screenExample(after){
    const c=canvas(1200,768),g=c.getContext('2d',{willReadFrequently:true});
    g.imageSmoothingEnabled=false;
    g.fillStyle='#fffdf3';g.fillRect(0,0,1200,768);
    g.drawImage(farm,0,0,1200,564);
    const shape=(x,y,w,h,r,fill)=>{
      g.fillStyle=fill;
      g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
    };
    const text=(label,x,y,weight,size,color,spacing=0)=>{
      g.fillStyle=color;
      g.font=weight+' '+size+'px Geist, sans-serif';
      g.letterSpacing=spacing+'px';
      g.fillText(label,x,y);
    };
    function stat(x,width,label,sprite){
      shape(x,39,width,62,32,'#283e582e');
      shape(x,34,width,62,32,'#fffdf1');
      g.drawImage(sprite,x+18,47,36,36);
      text(label,x+63,75,700,27,'#253627',-.7);
    }
    stat(36,168,'Day 12',sun);
    stat(1007,157,after?'1,230':'1,280',coin);
    g.drawImage(basket,46,606,120,120);
    text('Harvest complete',194,660,720,48,'#203d30',-2);
    text('24 crops collected  ·  +180 XP',196,705,510,27,'#64715e',-.5);
    shape(886,623,260,86,17,'#214d39');
    g.strokeStyle='#fffef6';g.lineWidth=3.3;g.lineJoin='round';g.lineCap='round';
    if(after){
      g.beginPath();g.moveTo(951,667);g.lineTo(960,676);g.lineTo(978,657);g.stroke();
      text('Copied',994,676,600,29,'#fffef6',-.6);
    }else{
      g.beginPath();g.roundRect(930,667,19,20,3);g.stroke();
      g.beginPath();g.moveTo(940,661);g.lineTo(940,660);g.quadraticCurveTo(940,657,943,657);
      g.lineTo(955,657);g.quadraticCurveTo(959,657,959,661);g.lineTo(959,674);
      g.quadraticCurveTo(959,677,956,677);g.lineTo(955,677);g.stroke();
      text('Copy result',973,676,600,29,'#fffef6',-.6);
    }
    return c;
  }
  return {name:'Harvest recap',a:screenExample(false),b:screenExample(true),sample:true,
    notes:[{x:863,y:600,u:1169,v:732,type:'area',text:'Align the icon with the label. Show a checkmark and “Copied” inside the button for two seconds without shifting the layout.'}]};
}
