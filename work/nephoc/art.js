// A wireframe torus projected onto the orange panel. All rendering works offline.
function drawIllustration(canvas){
 const box=canvas.getBoundingClientRect();
 if(!box.width||!box.height)return;
 const ratio=Math.min(devicePixelRatio||1,3);
 canvas.width=Math.round(box.width*ratio);canvas.height=Math.round(box.height*ratio);
 const ctx=canvas.getContext('2d');
 ctx.scale(ratio,ratio);
 const w=box.width,h=box.height;
 ctx.strokeStyle='rgba(33,21,11,.17)';ctx.lineWidth=.7;
 const spacing=24;
 for(let x=w/2%spacing;x<w;x+=spacing){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}
 for(let y=h/2%spacing;y<h;y+=spacing){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
 const radius=Math.min(w*.32,h*.41); const tau=Math.PI*2;
 function project(u,v){
  const radial=1+.4*Math.cos(v),x=radial*Math.cos(u),y=radial*Math.sin(u),z=.4*Math.sin(v);
  const depth=y*.82+z*.57,vertical=y*.57-z*.82;
  return [(x*.90-vertical*.43)*radius+w*.5,(x*.43+vertical*.90)*radius+h*.50,depth]
 }
 const faces=[];
 for(let i=0;i<40;i++)for(let j=0;j<18;j++){
  const u=i*tau/40,v=j*tau/18;
  const pts=[project(u,v),project(u+tau/40,v),project(u+tau/40,v+tau/18),project(u,v+tau/18)];
  faces.push({pts,z:pts.reduce((a,p)=>a+p[2],0)/4})
 }
 faces.sort((a,b)=>a.z-b.z);
 for(const {pts} of faces){
  ctx.beginPath();pts.forEach(([x,y],n)=>n?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
  ctx.fillStyle='#ff681f';ctx.fill();ctx.lineWidth=.95;ctx.strokeStyle='#201810';ctx.stroke()
 }
 for(const [x,y] of [[12,12],[w-12,12],[12,h-12],[w-12,h-12]]){
  ctx.strokeStyle='#5a371e';ctx.beginPath();ctx.moveTo(x-3,y);ctx.lineTo(x+3,y);ctx.moveTo(x,y-3);ctx.lineTo(x,y+3);ctx.stroke()
 }
}
const artResize=new ResizeObserver(entries=>entries.forEach(e=>drawIllustration(e.target)));
function paint(){artResize.disconnect();document.querySelectorAll('canvas[data-art]').forEach(c=>{drawIllustration(c);artResize.observe(c)})}
