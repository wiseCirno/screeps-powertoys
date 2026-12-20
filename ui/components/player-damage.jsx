import {PageBar} from './navigation-controls.jsx'
import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Play} from 'lucide-react'
import {Card} from './ui/card'
import {Input} from './ui/input'
import {Table,TableHeader,TableBody,TableRow,TableCell,TableHead} from './ui/table'
import {Emblem} from './territories.jsx'
import {world,mark} from '../world.js'
import {num} from '../common.js'
import {t} from '../i18n.js'

function Breakdown({player,snapshot}){
  const canvas=useRef(null),list=useRef(null)
  useLayoutEffect(()=>{
    const ctx=world(canvas.current,snapshot)
    for(const {room,damage} of player.rooms){
      const scale=Math.sqrt(damage/player.rooms[0].damage)
      mark(ctx,room,snapshot,scale>.65?'#ffb45d':'#ec7138',1+scale*2)
    }
    list.current.scrollTop=0
  },[player,snapshot])
  return <Card className="breakdown">
    <div className="title"><h2><Emblem badge={snapshot.badges?.[player.name]}/>{player.name}</h2>
      <strong>{num(player.damage)}</strong></div>
    <div className="matrix"><canvas className="worldMap" ref={canvas} aria-label={t('hot')}/></div>
    <div className="damageRooms" ref={list}>
      {player.rooms.map(({room,damage,last})=><div key={room}>
        <button type="button" data-open-room={room} className="roomRef">{room}</button>
        <b>{num(damage)}</b>
        {Number.isSafeInteger(last)&&last>0&&<button type="button" data-open-room={room} data-tick={last}
          className="playRoom" aria-label={t('replay')+' · '+room+' · T '+last}><Play size={14} fill="currentColor"/>{t('replay')}</button>}
      </div>)}
    </div>
    <p className="fine">{t('playerDamageHint')}</p>
  </Card>
}

const size=12
export function PlayerDamage({players,snapshot}){
  const [query,search]=useState(''),[page,go]=useState(0),[key,select]=useState(null)
  const list=useMemo(()=>{
    const q=query.trim().toLowerCase()
    if(!q)return players
    return players.filter(p=>p.name.toLowerCase().includes(q)||p.rooms.some(r=>r.room.toLowerCase().includes(q)))
  },[query,players])
  const pages=Math.max(1,Math.ceil(list.length/size)),index=Math.min(page,pages-1),start=index*size
  const shown=list.slice(start,start+size)
  const active=shown.find(p=>p.key===key)??shown[0]
  function move(n){go(n);select(null)}
  return <div className="battleLayout playerDamage">
    <Card className="record ownerList">
      <div className="title"><h2>{t('playerDamage')}</h2><small>{num(list.length)}</small>
        <Input type="search" value={query} placeholder={t('find')} aria-label={t('find')}
          onChange={e=>{search(e.target.value);move(0)}}/>
      </div>
      <Table>
        <TableHeader><TableRow>
          {['#','player','damage','hot','topBattle','damageShare'].map(label=>
            <TableHead key={label}>{t(label)}{label==='damage'?' ↓':''}</TableHead>)}
        </TableRow></TableHeader>
        <TableBody>{shown.map(p=>
          <TableRow key={p.key} className={active===p?'selected':''} onClick={()=>select(p.key)}>
            <TableCell className="position">{String(p.rank).padStart(2,'0')}</TableCell>
            <TableCell><button type="button" aria-pressed={p===active}>
              <Emblem badge={snapshot.badges?.[p.name]}/>{p.name}</button>{p.self&&<em>{t('you')}</em>}</TableCell>
            <TableCell><b>{num(p.damage)}</b><div className="intensity">
              <i style={{width:100*p.damage/players[0].damage+'%'}}/></div></TableCell>
            <TableCell>{num(p.rooms.length)}</TableCell>
            <TableCell>{p.rooms[0].room}</TableCell>
            <TableCell>{num(100*p.damage/snapshot.total,2)}%</TableCell>
          </TableRow>)}
          {!shown.length&&<TableRow><TableCell className="nothing" colSpan={6}>{t('empty')}</TableCell></TableRow>}
        </TableBody>
      </Table>
      <PageBar index={index} count={list.length} size={size} change={move}/>
    </Card>
    <div className="atlas">{active&&<Breakdown player={active} snapshot={snapshot}/>}</div>
  </div>
}
