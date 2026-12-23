import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {PATH,GATES,CHECK,TOKENS,FINISH,center,section,gateX,fresh,respawn,advance} from './physics.js';
const el=id=>document.getElementById(id), scene=new T.Scene();
let renderer=null, fallback=null;
try{if(!document.createElement('canvas').getContext('webgl2'))throw Error('WebGL2 unavailable');renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;el('canvas').appendChild(renderer.domElement)}catch(e){fallback=document.createElement('canvas');el('canvas').appendChild(fallback);console.info('Canvas compatibility renderer active');}
const sprites={};function loadSprites(){return Promise.all(['mouse','mouse-front','wheel','fir','bar','token'].map(n=>new Promise((resolve,reject)=>{let im=new Image();im.onload=()=>{sprites[n]=im;resolve()};im.onerror=reject;im.src='./assets/'+n+'.png'})));}
scene.background=new T.Color('#9ac6c1');scene.fog=new T.FogExp2('#a2c7c0',.009);
const cam=new T.PerspectiveCamera(63,innerWidth/innerHeight,.1,260);
scene.add(new T.HemisphereLight(0xfcf2d8,0x345e59,2.5));
const sun=new T.DirectionalLight(0xffeac7,3.2);sun.position.set(-14,26,12);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-14;sun.shadow.camera.right=14;sun.shadow.camera.top=16;sun.shadow.camera.bottom=-16;sun.shadow.camera.near=1;sun.shadow.camera.far=65;sun.shadow.bias=-.0004;scene.add(sun,sun.target);
const rim=new T.DirectionalLight(0xc4f7ff,1.25);rim.position.set(15,5,-10);scene.add(rim);
const loader=new GLTFLoader(), names=['mouse','wheel','deck','fir','bar','token'], models={};
const player=new T.Group(), wheel=new T.Group(), rider=new T.Group();player.add(wheel,rider);scene.add(player);
const statics=new T.Group();scene.add(statics);const moving=[],coins=[],flags=[];
const M=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.77,...o});
const grass=M('#647e46'),stone=M('#50675c'),deep=M('#38544b'),metal=M('#d8ab49',{metalness:.3}),red=M('#bc4c3d'),cream=M('#ffe6a1'),furrow=M('#9b7446');
const v=(x,y,z)=>new T.Vector3(x,y,z);const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
let seed=983;function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}
function box(w,h,d,mat,x,y,z,parent=statics){let obj=new T.Mesh(new T.BoxGeometry(w,h,d),mat);obj.position.set(x,y,z);obj.castShadow=obj.receiveShadow=true;parent.add(obj);return obj;}
function mesh(geom,mat,x,y,z,parent=statics){let obj=new T.Mesh(geom,mat);obj.position.set(x,y,z);obj.castShadow=obj.receiveShadow=true;parent.add(obj);return obj;}
function clone(name,x=0,y=0,z=0,parent=scene){let o=models[name].clone(true);o.position.set(x,y,z);o.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true});parent.add(o);return o}
function textSign(lines,x,y,z,width=4,background='#203e36',foreground='#fce4a1'){
 let c=document.createElement('canvas');c.width=640;c.height=220;let ctx=c.getContext('2d');ctx.fillStyle=background;ctx.fillRect(0,0,640,220);ctx.strokeStyle='#d2b77a';ctx.lineWidth=7;ctx.strokeRect(10,10,620,200);ctx.fillStyle=foreground;ctx.textAlign='center';ctx.font='bold 48px sans-serif';lines.forEach((l,i)=>ctx.fillText(l,320,lines.length===1?128:81+i*63,594));let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;let mat=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide});let sign=new T.Mesh(new T.PlaneGeometry(width,width*.344),mat);sign.position.set(x,y,z);scene.add(sign);return sign
}
function arch(s,x,label,col='#fae6a3'){let parent=new T.Group();parent.position.set(x,0,-s);scene.add(parent);box(.27,4.7,.27,metal,-2.5,2.35,0,parent);box(.27,4.7,.27,metal,2.5,2.35,0,parent);box(5.25,.21,.25,metal,0,4.65,0,parent);let sign=textSign([label],x,4.75,-s+.15,4.65,'#25483c',col);return parent;}
function cloud(x,y,z,scale){let o=new T.Group();o.position.set(x,y,z);scene.add(o);let mat=new T.MeshBasicMaterial({color:0xeaf4e4,transparent:true,opacity:.72,depthWrite:false});for(let i=0;i<4;i++){let m=new T.Mesh(new T.SphereGeometry(1,10,7),mat);m.scale.set(scale*(1.4+rand()),scale*(.4+rand()*.4),scale*(.5+rand()));m.position.set((i-1.5)*scale*1.45,Math.sin(i*2)*scale*.18,0);o.add(m)}}
function island(x,z,r,h){let a=mesh(new T.CylinderGeometry(r,r*.56,1.55,7),grass,x,-1.05,z);a.rotation.y=rand()*6;let b=mesh(new T.ConeGeometry(r*.93,h,7,1),stone,x,-1.85-h/2,z);b.rotation.z=Math.PI;b.rotation.y=a.rotation.y;let c=mesh(new T.ConeGeometry(r*.43,h*.68,6,1),deep,x+r*.19,-2.6-h*.44,z+r*.1);c.rotation.z=Math.PI;}
function makeCourse(){
 for(let index=0;index<PATH.length;index++){
  let [a,b,x0,x1,w]=PATH[index],len=b-a,n=Math.ceil(len/2.1);for(let i=0;i<n;i++){let t=(i+.5)/n, seg=clone('deck',x0+(x1-x0)*t,0,-(a+len*t),statics);seg.scale.set(w/2,1,len/n/2+.003);seg.rotation.y=-Math.atan2(x1-x0,len);}
  if(w>6){island((x0+x1)/2,-(a+b)/2,w*.65,8);for(let j=0;j<3;j++){let x=(x0+x1)/2+(j%2?1:-1)*(w*.47+rand()*.7),z=-(a+1+j*(len-2)/3);let t=clone('fir',x,-.4,z,statics);t.scale.setScalar(1.25+rand()*.65)}}
  else {let z=-(a+b)/2;island((x0+x1)/2,z,w*.47,5+rand()*6);for(let side of [-1,1]){let rail=box(.09,.10,len*.94,edgeColor(),(x0+x1)/2+side*w*.49,.07,z);rail.rotation.y=-Math.atan2(x1-x0,len)}}
  if(index&&a>PATH[index-1][1]+.2){let prev=PATH[index-1];for(let side of [-1,1]) box(.14,.045,.85,cream,prev[3]+side*prev[4]*.35,.04,-(prev[1]-.45));textSign(['JUMP!'],prev[3]+prev[4]/2+1.2,1.5,-(prev[1]-3),2.5,'#8b4d31','#fff0c4')}
 }
 for(let i=0;i<22;i++){let s=5+i*9.5;let x=center(s)+(i%2===0?-1:1)*(9+rand()*8);island(x,-s,2.1+rand()*3.5,7+rand()*7);let t=clone('fir',x,-.35,-s,statics);t.scale.setScalar(1.8+rand()*1.7);if(i%2===0)cloud(x+(i%2?1:-1)*4,-6+rand()*5,-s,2+rand()*1.2)}
 for(let i=0;i<12;i++)cloud((rand()-.5)*65,-7+rand()*3,-rand()*210,2.8+rand()*2.5)
 arch(3,0,'THE WELCOME RIDGE');arch(56,0,'CHECKPOINT · 02');arch(120,-2,'CHECKPOINT · 03');arch(FINISH,0,'FINISH');
 for(let x of [-2.9,2.9]){let p=box(.12,3.8,.12,metal,x,1.9,-FINISH);let fl=mesh(new T.PlaneGeometry(.85,.55),red,x+(x<0?.4:-.4),3.5,-FINISH+.1);fl.material=red.clone();fl.material.side=T.DoubleSide;}
 for(const g of GATES){let base=clone('bar',g.x,0,-g.s);base.scale.set(.8,1,.8);moving.push({base,g});for(let s of [-1,1])box(.22,.14,.75,red,g.x+s*2.3,.10,-g.s);}
 TOKENS.forEach(c=>{const o=clone('token',c.x,1.15,-c.s);o.scale.setScalar(1.3);coins.push(o)});
 // Merge all static geometry by material into compact GPU batches.
 statics.updateMatrixWorld(true);const groups=new Map();
 statics.traverse(o=>{if(!o.isMesh||Array.isArray(o.material))return;let geo=o.geometry.clone();geo.applyMatrix4(o.matrixWorld);if(geo.index)geo=geo.toNonIndexed();for(let at of Object.keys(geo.attributes))if(at!=='position'&&at!=='normal')geo.deleteAttribute(at);if(!geo.attributes.normal)geo.computeVertexNormals();const key=o.material.uuid;if(!groups.has(key))groups.set(key,{geos:[],mat:o.material});groups.get(key).geos.push(geo)});
 statics.clear();for(let g of groups.values()){let merged=mergeGeometries(g.geos,false);if(merged){let obj=new T.Mesh(merged,g.mat);obj.castShadow=obj.receiveShadow=true;statics.add(obj)}g.geos.forEach(x=>x.dispose())}
}
let railMat;function edgeColor(){return railMat||(railMat=M('#ac6e3a'))}
let p=fresh(),mode='intro',ready=false,roll=0,keys=new Set(),pressedJump=false,acc=0,last=performance.now(),best=null,bg=0,lastCheck=0,prevCoin=0,audioCtx;
try{best=Number(localStorage.getItem('fromage-best'))||null}catch{}
function tone(hz=540, dur=.16, vol=.045){if(!audioCtx)return;let t=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='triangle';o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*1.4,t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+dur)}
function startAudio(){try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume()}catch{}}
function toast(txt){let t=el('toast');t.textContent=txt;t.style.opacity=1;clearTimeout(t._timer);t._timer=setTimeout(()=>t.style.opacity=0,1800)}
function timefmt(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
function setMode(m){mode=m;el('intro').classList.toggle('hidden',m!=='intro');el('end').classList.toggle('hidden',m!=='dead'&&m!=='won');el('pauseMenu').classList.toggle('hidden',m!=='pause');el('pause').style.visibility=m==='play'?'visible':'hidden';el('touch').style.visibility=m==='play'?'visible':'hidden';keys.clear();pressedJump=false;}
function restart(resume=false){p=resume?respawn(p):fresh();roll=0;lastCheck=p.check;prevCoin=p.coins.size;cam.position.set(p.x+3.4,5,-p.s+8);acc=0;setMode('play');toast(resume?'Checkpoint restored':'Let’s roll!')}
el('play').onclick=()=>{if(!ready)return;startAudio();restart()};
el('pause').onclick=()=>{if(mode==='play')setMode('pause')};el('resume').onclick=()=>setMode('play');el('resetPause').onclick=()=>restart();el('again').onclick=()=>restart(mode==='dead');el('restart').onclick=()=>restart();
const map={keya:'left',arrowleft:'left',keyd:'right',arrowright:'right',keyw:'boost',arrowup:'boost',keys:'brake',arrowdown:'brake',keyq:'balleft',keye:'balright',space:'jump'};
document.addEventListener('keydown',e=>{let k=map[e.code.toLowerCase()];if(k){e.preventDefault();keys.add(k);if(k==='jump'&&!e.repeat)pressedJump=true;}if(e.code==='Escape'&&(mode==='play'||mode==='pause'))setMode(mode==='play'?'pause':'play');if(e.code==='KeyR'&&ready&&mode!=='intro')restart(mode==='dead')});
document.addEventListener('keyup',e=>{let k=map[e.code.toLowerCase()];if(k)keys.delete(k)});
document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key; b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(k);b.classList.add('on');if(k==='jump')pressedJump=true;});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>{keys.delete(k);b.classList.remove('on')})});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')setMode('pause')});
function result(){let won=p.won;setMode(won?'won':'dead');el('endLabel').textContent=won?'COURSE COMPLETE':'THE FALL';el('endTitle').textContent=won?'Magnifique!':'Oops.';el('endText').textContent=won?'You made it across the woodland skyways.':' '+p.reason+'. Your progress is saved at the latest checkpoint.';if(won&&(!best||p.t<best)){best=p.t;try{localStorage.setItem('fromage-best',String(best))}catch{}}
 el('results').innerHTML='<div><small>CHEESE</small><b>'+p.coins.size+' / '+TOKENS.length+'</b></div><div><small>TIME</small><b>'+timefmt(p.t)+'</b></div><div><small>'+(won?'BEST TIME':'FALLS')+'</small><b>'+(won?timefmt(best):p.deaths+1)+'</b></div>';el('again').textContent=won?'Play again':'Retry checkpoint';tone(won?850:130,.3,.08);
}
function renderPose(dt,t){
 let target=v(p.x,p.y+.91,-p.s);player.position.copy(target);let turn=Math.atan2(-p.vx,Math.max(p.v,2))*.7;player.rotation.y=turn;
 wheel.rotation.x=roll;wheel.rotation.z=p.lean*.42;rider.position.set(-Math.sin(p.lean)*.22,.87,0);rider.rotation.z=p.lean;rider.rotation.x=.035*Math.sin(p.t*8)+.04*(p.v-6);
 moving.forEach(({base,g})=>{base.position.x=gateX(g,p.t);base.rotation.y=Math.sin(p.t*2)*.08});coins.forEach((o,i)=>{o.visible=!p.coins.has(i);o.rotation.y=t*2.4+i*.2;o.position.y=1.2+.09*Math.sin(t*3+i)});
 if(mode==='intro'){let angle=2.10+Math.sin(t*.2)*.18;cam.position.set(p.x+Math.sin(angle)*7.6,3.6,-p.s+Math.cos(angle)*7.6);cam.lookAt(p.x-1.5,p.y+1.45,-p.s); }
 else {const portrait=innerHeight>innerWidth, offset=portrait?8.2:8.3, side=portrait?1.7:2.8,lookAhead=portrait?5.7:7.0;let desired=v(p.x+side, p.y+(portrait?5.7:5.1),-p.s+offset);cam.position.lerp(desired,1-Math.pow(.008,dt));cam.lookAt(p.x*.60+center(Math.min(FINISH,p.s+lookAhead))*.40,p.y*.26+1.05,-p.s-lookAhead*.66);}
 sun.position.set(p.x-13,25+p.y,-p.s+8);sun.target.position.set(p.x,0,-p.s);if(renderer)renderer.render(scene,cam);else renderCanvas(t)
}
function HUD(){el('coins').textContent=p.coins.size;el('time').textContent=timefmt(p.t);el('stage').textContent='0'+(p.check+1)+' / 03';el('stageName').textContent=['The Welcome Ridge','Crosswind Grove','The Narrow Escape'][p.check];el('progress').style.width=clamp(p.s/FINISH*100,0,100)+'%';el('needle').style.left=clamp(50+p.lean*43,1,99)+'%';el('baltext').textContent=Math.abs(p.lean)>.7?'DANGER':Math.abs(p.lean)>.42?'LEANING':'STEADY';el('speed').textContent=Math.round(p.v*3.6)+' km/h';let next=PATH.find((q,i)=>i>0&&q[0]>p.s&&q[0]-PATH[i-1][1]>.2);let gap=next?PATH[PATH.indexOf(next)-1][1]-p.s:999;el('gapSignal').classList.toggle('hidden',!(mode==='play'&&gap>=0&&gap<8));el('gapSignal').textContent=gap<2?'JUMP NOW!':'GAP AHEAD · '+Math.ceil(gap)+' m';el('gapSignal').classList.toggle('now',gap<2);document.querySelector('[data-key=jump]').classList.toggle('now',mode==='play'&&gap>=0&&gap<2);el('hint').textContent=gap>=0&&gap<10?'Gap ahead! Space to jump just before the edge.':p.check===0?'Steer with A / D. W boost, S brake. Space jump.':'Watch the edge and time your jumps.'}
function loop(now){let dt=Math.min(.05,(now-last)/1000);last=now;let t=now/1000;if(ready){if(mode==='play'){acc+=dt;while(acc>=1/120){let input={steer:(keys.has('right')?1:0)-(keys.has('left')?1:0),balance:(keys.has('balright')?1:0)-(keys.has('balleft')?1:0),brake:keys.has('brake'),boost:keys.has('boost'),jump:pressedJump};advance(p,input,1/120);if(pressedJump){tone(370,.09,.03);pressedJump=false;}roll-=p.v*(1/120)/.91;acc-=1/120;if(p.dead||p.won){result();break;}}
  if(p.check>lastCheck){lastCheck=p.check;toast('CHECKPOINT '+(p.check+1)+'!');tone(750,.24,.08)}
  if(p.coins.size>prevCoin){prevCoin=p.coins.size;tone(880,.1,.055);}
 }renderPose(dt,t);HUD()}requestAnimationFrame(loop)}
window.addEventListener('resize',()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();if(renderer){renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.65))}else sizeCanvas()});
async function load(){if(renderer){await Promise.all(names.map(async n=>{let gltf=await loader.loadAsync('./assets/'+n+'.glb');models[n]=gltf.scene;}));clone('mouse',0,0,0,rider);clone('wheel',0,0,0,wheel);makeCourse();}else{await loadSprites();sizeCanvas();}ready=true;el('play').disabled=false;el('play').textContent='Start rolling';setMode('intro');requestAnimationFrame(loop)}
load().catch(e=>{console.error(e);el('play').textContent='Could not load models. Reload to retry.';});

let cw=0,ch=0,cx=null;function sizeCanvas(){if(!fallback)return;let d=Math.min(devicePixelRatio,1.5);cw=innerWidth;ch=innerHeight;fallback.width=Math.round(cw*d);fallback.height=Math.round(ch*d);cx=fallback.getContext('2d');cx.setTransform(d,0,0,d,0,0);}
function renderCanvas(t){
 if(!cx)sizeCanvas();
 cam.updateMatrixWorld(true);const ctx=cx, sky=ctx.createLinearGradient(0,0,0,ch);sky.addColorStop(0,'#83b9be');sky.addColorStop(.52,'#d3dfc8');sky.addColorStop(1,'#789d91');ctx.fillStyle=sky;ctx.fillRect(0,0,cw,ch);
 // Hazy mountain silhouettes and clouds use the same depth/perspective projection.
 function pr(x,y,s){const a=new T.Vector3(x,y,-s),b=a.clone().applyMatrix4(cam.matrixWorldInverse);if(b.z>-.2)return null;let v=a.project(cam);return{x:(v.x+1)*cw/2,y:(1-v.y)*ch/2,d:-b.z,k:ch/(2*Math.tan(cam.fov*Math.PI/360)*-b.z)}}
 let jobs=[];
 function poly(pts,fill,stroke=null){let a=pts.map(q=>pr(...q));if(a.includes(null))return;let d=a.reduce((n,q)=>n+q.d,0)/a.length;jobs.push({d,draw:()=>{ctx.beginPath();a.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.7;ctx.stroke()}}})}
 function sprite(name,x,y,s,worldSize,rot=0){let a=pr(x,y,s);if(!a||a.k*worldSize<1)return;let sz=a.k*worldSize;jobs.push({d:a.d,draw:()=>{ctx.save();ctx.translate(a.x,a.y);ctx.rotate(rot);ctx.drawImage(sprites[name],-sz/2,-sz/2,sz,sz);ctx.restore()}})}
 function island2(x,s,r){let apex=[x,-8,s],pts=[];for(let i=0;i<7;i++)pts.push([x+r*Math.cos(i*2*Math.PI/7),-.65,s+r*Math.sin(i*2*Math.PI/7)]);poly(pts,'#597940');for(let i=0;i<7;i++)poly([pts[i],pts[(i+1)%7],apex],['#46675a','#567566','#385c51'][i%3]);}
 const start=Math.max(0,p.s-16),end=p.s+105;
 for(let i=0;i<22;i++){let s=5+i*9.5;if(s<start||s>end)continue;let side=i%2===0?-1:1,x=center(s)+side*(11+(i%3)*3);island2(x,s,3+(i%3));sprite('fir',x,1.0,s,3.7)}
 for(let i=0;i<14;i++){let s=(Math.floor((p.s-20)/14)+i)*14;let a=pr((i%2===0?-1:1)*(16+(i%4)*4),-3-(i%3),s);if(!a)continue;ctx.fillStyle='#e8f0df88';for(let j=0;j<4;j++){ctx.beginPath();ctx.ellipse(a.x+j*a.k*1.2,a.y+Math.sin(j)*a.k*.35,a.k*2.4,a.k*.72,0,0,Math.PI*2);ctx.fill()}}
 for(const [a,b,x0,x1,w] of PATH){if(b<start||a>end)continue;const len=b-a,n=Math.ceil(len/.75);for(let i=0;i<n;i++){const s0=a+len*i/n,s1=a+len*(i+1)/n,c0=x0+(x1-x0)*i/n,c1=x0+(x1-x0)*(i+1)/n;let left0=[c0-w/2,0,s0],right0=[c0+w/2,0,s0],left1=[c1-w/2,0,s1],right1=[c1+w/2,0,s1];
 poly([left0,left1,[left1[0],-.29,s1],[left0[0],-.29,s0]],'#66492e');poly([right0,right1,[right1[0],-.29,s1],[right0[0],-.29,s0]],'#765333');
 poly([left0,right0,right1,left1],['#aa8250','#b58c55','#c49a60','#b38b54'][i%4],'#805e3c');
 for(let side of [-1,1])poly([[c0+side*(w/2-.13),.028,s0],[c0+side*(w/2-.05),.028,s0],[c1+side*(w/2-.05),.028,s1],[c1+side*(w/2-.13),.028,s1]],'#e7c18b')
 }}
 for(let i=1;i<PATH.length;i++){let prev=PATH[i-1],next=PATH[i];if(next[0]-prev[1]<.2||prev[1]<start||prev[1]>end)continue;let x=prev[3],s=prev[1]-.25;poly([[x-prev[4]/2,.04,s-.4],[x+prev[4]/2,.04,s-.4],[x+prev[4]/2,.04,s],[x-prev[4]/2,.04,s]],'#ffd15c');}
 for(const cp of [...CHECK,{s:FINISH,x:0}]){if(cp.s<start||cp.s>end)continue;let left=cp.x-2.5,right=cp.x+2.5;for(let x of [left,right])poly([[x-.13,0,cp.s],[x+.13,0,cp.s],[x+.13,4.55,cp.s],[x-.13,4.55,cp.s]],'#b88943');poly([[left,4.3,cp.s],[right,4.3,cp.s],[right,4.65,cp.s],[left,4.65,cp.s]],'#dcb670');let a=pr(cp.x,4.48,cp.s);if(a)jobs.push({d:a.d-.01,draw:()=>{ctx.font='bold '+clamp(a.k*.28,9,22)+'px system-ui';ctx.fillStyle='#34483e';ctx.textAlign='center';ctx.fillText(cp.s===FINISH?'FINISH':cp.s===3?'WELCOME':'CHECKPOINT',a.x,a.y+4)}})}
 for(let i=0;i<TOKENS.length;i++){let c=TOKENS[i];if(!p.coins.has(i)&&c.s>start&&c.s<end)sprite('token',c.x,1.15+.07*Math.sin(t*4+i),c.s,.92)}
 for(const g of GATES)if(g.s>start&&g.s<end)sprite('bar',gateX(g,p.t),.88,g.s,2.55);
 // Draw actual Blender-rendered assets, with wheel rotation and lean in the same simulated position.
 const w=pr(p.x,p.y+.91,p.s),r=pr(p.x-Math.sin(p.lean)*.22,p.y+2.28,p.s);if(w&&r){jobs.push({d:w.d-.03,draw:()=>{let shadow=pr(p.x,0,p.s);if(shadow&&p.y<2){ctx.fillStyle='#1b302d44';ctx.beginPath();ctx.ellipse(shadow.x,shadow.y,shadow.k*.62,shadow.k*.16,0,0,Math.PI*2);ctx.fill()}ctx.save();ctx.translate(w.x,w.y);ctx.rotate(-roll*.28);let sz=w.k*2.15;ctx.drawImage(sprites.wheel,-sz/2,-sz/2,sz,sz);ctx.restore();ctx.save();ctx.translate(r.x,r.y);ctx.rotate(p.lean*.55);let ms=r.k*1.95;ctx.drawImage(sprites[mode==='intro'?'mouse-front':'mouse'],-ms/2,-ms/2,ms,ms);ctx.restore()}})}
 jobs.sort((a,b)=>b.d-a.d).forEach(j=>j.draw());
}
