(function(i,h,e,s,a,r,n,b,f,d,w){
  const g=Game,t=g.rooms[a]?.terminal,u=g.rooms[b],m=Memory,k=m._sptV1;
  if(k!=null&&(!Array.isArray(k)||k[4]!==1||k[0]===i)||g.shard.name!==h)return;
  const v=m._sptV1=[i,g.time,-99,null,1];
  if(g.time>e||!t?.my||t.id!==s||!t.isActive()||t.cooldown||
     !(t.store[r]>=n)||!(t.store.energy>=f+(r==='energy'?n:0))||
     g.market.calcTransactionCost(n,a,b)!==f||
     u&&(u.terminal?.id!==d||u.controller?.owner?.username!==w||u.terminal.store.getFreeCapacity()<n))return;
  const path=z=>g.map.hasTerminalConnection(z,b);
  if(g.map?.hasTerminalConnection&&!path(a)){
    v[2]=-2;
    v[5]=Object.keys(g.rooms).filter(z=>z!==b&&g.rooms[z].terminal?.my&&path(z)).slice(0,32);
    return
  }
  v[2]=t.send(r,n,b)
})
