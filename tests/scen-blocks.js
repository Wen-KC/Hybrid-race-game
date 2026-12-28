// every kind of training block, in both views, with a turn on the way
module.exports=async({p,pic})=>{const ev=(f,a)=>p.evaluate(f,a),run=n=>ev(n=>{for(let i=0;i<n;i++)Game.frame(1/60)},n);
 const L=[['run',{t:'run',m:400,hr:[126,148]}],['cones',{t:'cones',n:6}],['push',{t:'st',i:1,n:25}],['pull',{t:'st',i:2,n:25}],['jump',{t:'st',i:3,n:24}],['wall',{t:'st',i:7,n:15}]];
 for(const v of ['tpv','fpv'])for(const [n,b] of L){await ev(([b,v])=>{document.getElementById('cam-'+v).click();Game.train(Object.assign(Train.session(1,0),{blocks:[b,b]}));Game.shut();},[b,v]);
  await ev(n=>{let k=0;Game.shut();drive(s=>++k>(n==='run'?400:n==='cones'?300:n==='push'||n==='pull'?200:260))},n);if(n==='run'||n==='cones'){await ev(()=>{Game.stick.x=.9;Game.stick.y=1;for(let i=0;i<22;i++)Game.frame(1/60)})}
  console.log(v,n,await ev(()=>{const a=Game.s.team[0];return `${Game.mode} yaw ${Game.w.yaw.toFixed(2)} view ${a.view.toFixed(2)} hd ${a.hd.toFixed(2)} turn ${document.getElementById('hud').dataset.turn}`}));await pic(v+'-'+n);}
};
