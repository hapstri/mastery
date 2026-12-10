// Pick one surface per page load so resizing or answering a question keeps it steady.
const wireShape=['torus','globe','hourglass','ripple'][Math.floor(Math.random()*4)];
function wireGraphic(shape){
 const tau=2*Math.PI,cols=36,rows=18,faces=[];
 function project(i,j){
  const u=i*tau/cols,t=j/rows,v=t*tau;
  let r,z;
  if(shape==='globe'){r=1.16*Math.sin(t*Math.PI);z=1.16*Math.cos(t*Math.PI)}
  else if(shape==='hourglass'){z=2*t-1;r=.49+.62*z*z}
  else if(shape==='ripple'){r=.18+t;z=.32*Math.cos(2*v)+.18*Math.cos(3*u)*t}
  else{r=1+.4*Math.cos(v);z=.4*Math.sin(v)}
  const x=r*Math.cos(u),y=r*Math.sin(u),vertical=.57*y-.82*z;
  return {x:160+83*(.90*x-.43*vertical),y:112+83*(.43*x+.90*vertical),depth:.82*y+.57*z}
 }
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
  const points=[project(i,j),project(i+1,j),project(i+1,j+1),project(i,j+1)];
  faces.push({depth:points.reduce((sum,p)=>sum+p.depth,0),path:'M'+points.map(p=>p.x.toFixed(2)+' '+p.y.toFixed(2)).join('L')+'Z'})
 }
 return faces.sort((a,b)=>a.depth-b.depth).map(f=>'<path d="'+f.path+'"/>').join('')
}
const wirePaths=wireGraphic(wireShape);
function paint(){
 document.querySelectorAll('svg[data-art]:empty').forEach(svg=>{svg.innerHTML=wirePaths})
}
