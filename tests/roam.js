const {GAME}=require('./lib.js');
// Open practice in every hall, with turn and forward only: off the track through an arch, a set at every station, and back out.
require(GAME+'/sim.js');const Bot=require(GAME+'/ai.js'),S=Sim,V=require(GAME+'/venues.js'),{hands}=require('./hands.js');
let bad=0,N=0;for(const {id} of V.CITIES){const s=S.create({venue:id,seed:3,division:'men',drill:{free:1,name:'x',blocks:[]}}),C=S.C,a=s.team[0],b=new Bot({seed:4}),notes=[];
 const step=i=>{S.step(s,[Object.assign({A:0,help:1},i)],1/60);s.ev.length=0},clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
 const to=(x,z,fwd)=>{const t=S.wrap(Math.atan2(x-a.x,-(z-a.z))-a.view);step({t:clamp(t*2.2,-1,1),x:0,y:Math.abs(t)<.7?(fwd||1):0})};
 const arch=(k,sg)=>{let n=0;while(a.where==='track'&&n++<5000){const g=C.arch[k],L=C.L,w=((g.s-(C.sOut+a.dist))%L+L)%L,near=w<10||w>L-1.2,want=near?sg*C.side*1:clamp((.6-a.d)*C.side,-1,1);step({t:clamp(S.wrap(want-a.hd)*2.2,-1,1),x:0,y:near&&w<1.2?.5:1})}return a.where==='zone'};
 const leave=k=>{let n=0;const g=C.arch[k];while(a.where==='zone'&&n++<4000){if(Math.hypot(a.x-g.x,a.z-g.z)<2.6&&Math.abs((a.x-g.x)*g.dx+(a.z-g.z)*g.dz)<.8)to(g.x-g.nx*2,g.z-g.nz*2);else{const p=k==='wall'&&C.zone?{x:g.x+g.nx,z:g.z+g.nz}:C.way((k==='in'?'b':'o')+a.zi,a.x,a.z);to(p.x,p.z)}}return a.where==='track'};
 const set=i=>{let n=0,hold=0;while(s.dr.at!==i&&n++<6000){const m=S.markOf(s,i,a),d=Math.hypot(m.x-a.x,m.z-a.z),p=C.into(a.zi,a.x,a.z),P=C.PAD[a.zi],inn=(hold=Math.max(0,hold-1)),q0=a.zi!==i&&Math.abs(p.x)<P[0]-.05&&p.z>P[1]+.05&&p.z<P[2]-.05,kk=q0&&(hold=25),w=d<2.5?m:C.way((q0||inn?'o'+a.zi:'m'+i),a.x,a.z);to(w.x,w.z,d<2?.5:1)}if(s.dr.at!==i)return 'no ring '+i;step({x:0,t:0,y:0,A:1,pA:1});if(s.phase!=='station')return 'no start '+i;n=0;const m={};while(s.phase==='station'&&n++<9000){S.step(s,[hands(s,a,b.input(s,0,1/60),m)],1/60);s.ev.length=0}return s.phase==='station'?'stuck in '+i:''};
 if(!arch('in',-1))notes.push('no way in');else{for(let i=0;i<(C.zone?7:8);i++){const r=set(i);if(r){notes.push(r);break}}if(!notes.length&&!leave('out'))notes.push('no way out');
  if(!notes.length&&C.zone){if(!arch('wall',1))notes.push('no way in to the wall');else{const r=set(7);if(r)notes.push(r);else if(!leave('wall'))notes.push('no way out of the wall')}}}
 N++;if(notes.length||s.pen||s.dq||s.dr.sets!==8){bad++;console.log(id,notes.join(),'sets',s.dr.sets,'at',a.where,a.x.toFixed(1),a.z.toFixed(1),'zi',a.zi)}}
console.log(bad+' bad of '+N);
