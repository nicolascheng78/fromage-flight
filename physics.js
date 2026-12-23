export const PATH = [
[0,16,0,0,7.6],[16,28,0,0,5.4],[28,39,0,0,4.2],[41,53,0,0,5.2],[53,65,0,0,8],
[65,77,0,3,4.6],[77,89,3,3,3.6],[91.3,104,3,3,5],[104,117,3,-2,4.2],[117,130,-2,-2,8],
[130,142,-2,-2,3.7],[142,154,-2,2.2,3.8],[156.4,168,2.2,2.2,4.6],[168,183,2.2,0,4.25],[183,196,0,0,8]
];
export const GATES=[{s:48,x:0,amp:1.85,period:3.8},{s:99,x:3,amp:1.75,period:3.1},{s:164,x:2.2,amp:1.65,period:2.7},{s:176,x:1.05,amp:.85,period:3.5}];
export const CHECK=[{s:3,x:0},{s:56,x:0},{s:120,x:-2}];
export const FINISH=191;
export const TOKENS=[8,13,20,25,32,37,44,51,57,62,69,75,81,86,94,102,108,114,121,126,135,140,147,151,159,166,171,179,186].map((s,i)=>({s,x: center(s)+(i%4===1?.75:i%4===3?-.75:0)}));
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
export function section(s){return PATH.find(([a,b])=>s>=a&&s<=b)}
export function center(s){let p=section(s)||PATH.reduce((a,b)=>Math.abs(b[0]-s)<Math.abs(a[0]-s)?b:a,PATH[0]);return p[2]+(p[3]-p[2])*clamp((s-p[0])/(p[1]-p[0]),0,1)}
export function support(s,x){const p=section(s);return !!p&&Math.abs(x-center(s))<=p[4]/2-.2}
export function gateX(g,t){return g.x+Math.sin(t*Math.PI*2/g.period)*g.amp}
export function fresh(check=0){let p=CHECK[check];return {s:p.s,x:p.x,y:0,vy:0,v:0,vx:0,lean:0,omega:0,ground:true,t:0,check,won:false,dead:false,reason:'',coins:new Set(),deaths:0,lastS:p.s,dist:0}}
export function respawn(old){const o=fresh(old.check);o.t=old.t;o.coins=old.coins;o.deaths=old.deaths+1;return o}
export function advance(p,input,dt){
 if(p.dead||p.won)return;
 p.t+=dt;const steer=clamp(input.steer||0,-1,1),balance=clamp(input.balance||0,-1,1);
 let target=input.brake?2.6:input.boost?11:7.1;p.v+=(target-p.v)*Math.min(1,dt*1.9);
 let vxt=steer*(1.8+p.v*.15);p.vx+=(vxt-p.vx)*Math.min(1,dt*5.8);
 // Lean responds to sustained turning, uneven narrow planks, and landing impacts.
 let pth=section(p.s);
 let wobble=(pth&&pth[4]<4.1?0.44:0.18)*Math.sin(p.s*1.47)+0.075*Math.sin(p.t*8.2);
 p.omega+=(steer*1.38+balance*4.7+wobble-p.omega*3.4-p.lean*5.8)*dt;
 p.lean+=p.omega*dt; p.x+=p.vx*dt;
 const prev=p.s;p.s+=p.v*dt;p.dist+=p.s-prev;
 if(input.jump&&p.ground){p.ground=false;p.vy=7.7;p.y=.02;}
 const on=support(p.s,p.x);
 if(p.ground&&!on){p.ground=false;p.vy=-.1;}
 if(!p.ground){p.vy-=18*dt;p.y+=p.vy*dt;if(on&&p.y<=0&&p.y>=-.22&&p.vy<0){p.y=0;p.vy=0;p.ground=true;p.omega+=steer*.34;}}
 if(Math.abs(p.lean)>1.08){p.dead=true;p.reason='Lost your balance';}
 if(p.y<-4){p.dead=true;p.reason='Missed the platform';}
 for(let i=0;i<GATES.length;i++){let g=GATES[i];if(prev<=g.s+.35&&p.s>=g.s-.38&&Math.abs(p.x-gateX(g,p.t))<.93&&p.y<1.34){p.dead=true;p.reason='Hit a moving sweeper';}}
 CHECK.forEach((cp,i)=>{if(p.s>=cp.s&&on&&p.ground&&i>p.check)p.check=i});
 TOKENS.forEach((coin,i)=>{if(Math.abs(p.s-coin.s)<.56&&Math.abs(p.x-coin.x)<.82&&p.y<1.5)p.coins.add(i)});
 if(p.s>=FINISH&&on&&!p.dead)p.won=true;
}
