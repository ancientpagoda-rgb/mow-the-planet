const canvas = document.createElement("canvas");
canvas.id = "mow-2d-view";
canvas.setAttribute("aria-label", "Top-down view of the live mowing simulation");
canvas.hidden = true;
Object.assign(canvas.style, { position:"fixed", inset:"0", width:"100%", height:"100%", zIndex:"1", background:"#243c2c", touchAction:"none" });
document.body.append(canvas);
const ctx = canvas.getContext("2d");
const toggle = document.createElement("button");
toggle.id = "mow-2d-toggle";
toggle.type = "button";
toggle.textContent = "2D MAP";
Object.assign(toggle.style, { position:"fixed", zIndex:"20", right:"14px", bottom:"14px", padding:"10px 14px", border:"1px solid #91ad86", borderRadius:"10px", background:"#14251ee8", color:"#f0f1d8", font:"700 12px system-ui", cursor:"pointer" });
document.body.append(toggle);
let active = false, snapshot = null, lastRead = 0, zoom = 1, camera = {x:0,y:0}, drag = null, centered = false;
const W = 180, H = 90;
const colors = ["#5e914c","#397b8a","#315b3a","#8c8876","#a58a51","#897253"];
function resize(){const d=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(innerWidth*d);canvas.height=Math.round(innerHeight*d);ctx.setTransform(d,0,0,d,0,0)}
addEventListener("resize",resize); resize();
function worldToScreen(x,y,s){return {x:(x-camera.x)*s+innerWidth/2,y:(y-camera.y)*s+innerHeight/2}}
function render(now){
 if(!active){requestAnimationFrame(render);return}
 if(now-lastRead>300){try{snapshot=globalThis.__mowRuntimeFoundation?.world?.read?.()||snapshot;if(snapshot?.mower&&!centered){camera.x=snapshot.mower.x;camera.y=snapshot.mower.y;centered=true}}catch(error){console.warn("[mow 2D] snapshot read failed",error)}lastRead=now}
 const tileSize=Math.max(2,Math.min(18,Math.min(innerWidth/W,innerHeight/H)*zoom));
 ctx.fillStyle="#243c2c";ctx.fillRect(0,0,innerWidth,innerHeight);
 if(snapshot?.map){
  const map=snapshot.map,cellW=snapshot.field.width/W,cellH=snapshot.field.height/H,s=tileSize/cellW;
  const x0=Math.max(0,Math.floor(camera.x/cellW-innerWidth/(2*tileSize))-2),y0=Math.max(0,Math.floor(camera.y/cellH-innerHeight/(2*tileSize))-2);
  const cols=Math.ceil(innerWidth/tileSize)+4,rows=Math.ceil(innerHeight/tileSize)+4;
  for(let y=Math.max(0,y0);y<Math.min(H,y0+rows);y++)for(let x=Math.max(0,x0);x<Math.min(W,x0+cols);x++){
   const i=y*W+x,kind=map.terrain[i],cut=map.cut[i],p=worldToScreen((x+.5)*cellW,(y+.5)*cellH,s);
   ctx.fillStyle=kind===0?(cut>0.45?"#a3b879":colors[0]):colors[kind]||colors[0];
   ctx.fillRect(p.x-s*cellW/2,p.y-s*cellH/2,s*cellW+1,s*cellH+1);
  }
  const dot=(e,color,r=5)=>{if(!e)return;const p=worldToScreen(e.x,e.y,s);ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#17251b";ctx.lineWidth=1.5;ctx.stroke()};
  for(const e of snapshot.entities?.workers||[])dot(e,"#b8d8e9",4);
  for(const e of snapshot.entities?.dragons||[])dot(e,"#d77b58",6);
  for(const e of snapshot.entities?.rocs||[])dot(e,"#e0d3ad",6);
  for(const e of snapshot.entities?.castles||[])dot(e,"#e5c16a",8);
  dot(snapshot.mower,"#f4d44f",7);
  const hud=document.getElementById("mow-2d-hud");
  if(hud)hud.textContent=`2D LIVE · ${(100*snapshot.progress.mowedFraction).toFixed(1)}% harvested · ${snapshot.populations.workers} crew · ${snapshot.resources.grainKg.toFixed(1)} kg grain`;
 }
 requestAnimationFrame(render);
}
const hud=document.createElement("div");hud.id="mow-2d-hud";Object.assign(hud.style,{position:"fixed",zIndex:"5",top:"12px",left:"12px",padding:"9px 12px",borderRadius:"9px",background:"#14251ee8",color:"#f0f1d8",font:"700 12px system-ui",pointerEvents:"none"});hud.hidden=true;document.body.append(hud);
function setActive(value){active=value;canvas.hidden=!active;hud.hidden=!active;document.querySelector("#sim")?.style.setProperty("visibility",active?"hidden":"visible");document.querySelectorAll(".hud,.points-hud,.status-strip,.colony-hud,.planet-tracker,.zoom-controls,.touch-controls,.power-controls,.hint").forEach(el=>el.style.visibility=active?"hidden":"");toggle.textContent=active?"3D VIEW":"2D MAP";if(active&&snapshot?.mower){camera.x=snapshot.mower.x;camera.y=snapshot.mower.y}}
toggle.addEventListener("click",()=>setActive(!active));
addEventListener("keydown",e=>{if(e.key.toLowerCase()==="m"&&!e.repeat)setActive(!active)});
canvas.addEventListener("wheel",e=>{e.preventDefault();zoom=Math.max(.25,Math.min(8,zoom*(e.deltaY<0?1.15:.87)))},{passive:false});
canvas.addEventListener("pointerdown",e=>{drag={x:e.clientX,y:e.clientY,cx:camera.x,cy:camera.y};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener("pointermove",e=>{if(!drag||!snapshot)return;const tileSize=Math.max(2,Math.min(18,Math.min(innerWidth/W,innerHeight/H)*zoom)),cellW=snapshot.field.width/W,cellH=snapshot.field.height/H,s=tileSize/cellW;camera.x=drag.cx-(e.clientX-drag.x)/s;camera.y=drag.cy-(e.clientY-drag.y)/(tileSize/cellH)});
canvas.addEventListener("pointerup",()=>drag=null);
requestAnimationFrame(render);
\nsetActive(true);\n