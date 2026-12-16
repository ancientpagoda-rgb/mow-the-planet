const canvas = document.createElement("canvas");
canvas.id = "mow-2d-view";
canvas.setAttribute("aria-label", "Top-down view of the live mowing simulation");
canvas.hidden = true;
Object.assign(canvas.style, { position:"fixed", inset:"0", width:"100%", height:"100%", zIndex:"1", background:"#243c2c", touchAction:"none" });
document.body.append(canvas);
const ctx = canvas.getContext("2d");
const terrainCanvas = document.createElement("canvas");
terrainCanvas.width = 90; terrainCanvas.height = 45;
const terrainCtx = terrainCanvas.getContext("2d", { alpha:false });
let renderedMap = null;
const toggle = document.createElement("button");
toggle.id = "mow-2d-toggle"; toggle.type = "button"; toggle.textContent = "2D MAP";
Object.assign(toggle.style, { position:"fixed", zIndex:"20", right:"14px", bottom:"14px", padding:"10px 14px", border:"1px solid #91ad86", borderRadius:"10px", background:"#14251ee8", color:"#f0f1d8", font:"700 12px system-ui", cursor:"pointer" });
document.body.append(toggle);
let active = false, snapshot = null, lastRead = 0, zoom = 1, camera = {x:0,y:0}, drag = null, centered = false;
const W = 90, H = 45;
const colors = ["#5e914c","#397b8a","#315b3a","#8c8876","#a58a51","#897253"];
const palette = colors.map(hex => [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)]);
function resize(){const d=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(innerWidth*d);canvas.height=Math.round(innerHeight*d);ctx.setTransform(d,0,0,d,0,0)}
addEventListener("resize",resize); resize();
function worldToScreen(x,y,cellW,cellH,tileSize){return {x:(x-camera.x)/cellW*tileSize+innerWidth/2,y:(y-camera.y)/cellH*tileSize+innerHeight/2}}
function rebuildTerrain(map){
 if(!map||renderedMap===map)return;
 const pixels=terrainCtx.createImageData(W,H);
 for(let i=0;i<W*H;i++){
  const kind=map.terrain[i],cut=map.cut[i];
  const rgb=kind===0&&cut>0.45?[163,184,121]:(palette[kind]||palette[0]);
  const p=i*4;pixels.data[p]=rgb[0];pixels.data[p+1]=rgb[1];pixels.data[p+2]=rgb[2];pixels.data[p+3]=255;
 }
 terrainCtx.putImageData(pixels,0,0); renderedMap=map;
}
function render(now){
 if(!active){requestAnimationFrame(render);return}
 if(now-lastRead>300){
  try{snapshot=globalThis.__mowRuntimeFoundation?.world?.read?.()||snapshot;if(snapshot?.field&&!centered){camera.x=snapshot.field.width/2;camera.y=snapshot.field.height/2;centered=true}}catch(error){console.warn("[mow 2D] snapshot read failed",error)}
  lastRead=now;
 }
 ctx.fillStyle="#243c2c";ctx.fillRect(0,0,innerWidth,innerHeight);
 if(snapshot?.map&&snapshot?.field){
  const cellW=snapshot.field.width/W,cellH=snapshot.field.height/H;
  const tileSize=Math.max(2,Math.min(18,Math.min(innerWidth/W,innerHeight/H)*zoom));
  rebuildTerrain(snapshot.map);ctx.imageSmoothingEnabled=false;
  const left=innerWidth/2-camera.x/cellW*tileSize,top=innerHeight/2-camera.y/cellH*tileSize;
  ctx.drawImage(terrainCanvas,left,top,W*tileSize,H*tileSize);
  const dot=(e,color,r=5)=>{if(!e)return;const p=worldToScreen(e.x,e.y,cellW,cellH,tileSize);ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#17251b";ctx.lineWidth=1.5;ctx.stroke()};
  for(const e of snapshot.entities?.workers||[])dot(e,"#b8d8e9",4);
  for(const e of snapshot.entities?.dragons||[])dot(e,"#d77b58",6);
  for(const e of snapshot.entities?.rocs||[])dot(e,"#e0d3ad",6);
  for(const e of snapshot.entities?.castles||[])dot(e,"#e5c16a",8);
  dot(snapshot.mower,"#f4d44f",7);
  const hud=document.getElementById("mow-2d-hud");
  if(hud)hud.textContent="2D LIVE · "+(100*snapshot.progress.mowedFraction).toFixed(1)+"% harvested · "+snapshot.populations.workers+" crew · "+snapshot.resources.grainKg.toFixed(1)+" kg grain";
 }
 requestAnimationFrame(render);
}
const hud=document.createElement("div");hud.id="mow-2d-hud";Object.assign(hud.style,{position:"fixed",zIndex:"5",top:"12px",left:"12px",padding:"9px 12px",borderRadius:"9px",background:"#14251ee8",color:"#f0f1d8",font:"700 12px system-ui",pointerEvents:"none"});hud.hidden=true;document.body.append(hud);
function setActive(value){active=value;canvas.hidden=!active;hud.hidden=!active;document.querySelector("#sim")?.style.setProperty("visibility",active?"hidden":"visible");document.querySelectorAll(".hud,.points-hud,.status-strip,.colony-hud,.planet-tracker,.zoom-controls,.touch-controls,.power-controls,.hint").forEach(el=>el.style.visibility=active?"hidden":"");toggle.textContent=active?"3D VIEW":"2D MAP";if(active&&snapshot?.field&&!centered){camera.x=snapshot.field.width/2;camera.y=snapshot.field.height/2;centered=true}}
toggle.addEventListener("click",()=>setActive(!active));
addEventListener("keydown",e=>{if(e.key.toLowerCase()==="m"&&!e.repeat)setActive(!active)});
canvas.addEventListener("wheel",e=>{e.preventDefault();zoom=Math.max(.25,Math.min(8,zoom*(e.deltaY<0?1.15:.87)))},{passive:false});
canvas.addEventListener("pointerdown",e=>{drag={x:e.clientX,y:e.clientY,cx:camera.x,cy:camera.y};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener("pointermove",e=>{if(!drag||!snapshot?.field)return;const tileSize=Math.max(2,Math.min(18,Math.min(innerWidth/W,innerHeight/H)*zoom)),cellW=snapshot.field.width/W,cellH=snapshot.field.height/H;camera.x=drag.cx-(e.clientX-drag.x)*cellW/tileSize;camera.y=drag.cy-(e.clientY-drag.y)*cellH/tileSize});
canvas.addEventListener("pointerup",()=>drag=null);canvas.addEventListener("pointercancel",()=>drag=null);
requestAnimationFrame(render);setActive(true);
