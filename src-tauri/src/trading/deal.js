(function(i,h,e,s,a,r,n,b,f,j,q,p){
  const g=Game,t=g.rooms[a]?.terminal,l=g.market,m=Memory,k=m._sptV1;
  if(k!=null&&(!Array.isArray(k)||k[4]!==1||k[0]===i)||g.shard.name!==h)return;
  const v=m._sptV1=[i,g.time,-99,null,1],o=l.getOrderById(j),x=q==='buy';
  if(g.time>e||!t?.my||t.id!==s||!t.isActive()||t.cooldown||
     !o||o.type!==q||o.price!==p||o.resourceType!==r||o.roomName!==b||o.amount<n||l.orders[j]||
     l.calcTransactionCost(n,a,b)!==f||!(t.store.energy>=f+(x&&r==='energy'?n:0))||
     (x?!(t.store[r]>=n):l.credits<p*n||t.store.getFreeCapacity()<n))return;
  const path=z=>g.map.hasTerminalConnection(z,b);
  if(g.map?.hasTerminalConnection&&!path(a)){
    v[2]=-2;
    v[5]=Object.keys(g.rooms).filter(z=>g.rooms[z].terminal?.my&&path(z)).slice(0,32);
    return
  }
  v[2]=l.deal(j,n,a)
})
