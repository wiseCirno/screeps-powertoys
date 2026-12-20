import test from 'node:test'
import assert from 'node:assert/strict'
import {terrainFor,tileAt} from '../ui/room-grid.js'
import {roomSnapshot} from '../ui/logic.js'

test('terrain is paired by room and requires exactly 2500 cells',()=>{
  const cells=Array(2500).fill('0')
  cells[7*50+41]='2'
  cells[41*50+7]='1'
  cells[2499]='3'
  const raw=cells.join('')
  const rows=[{room:'E2N1',terrain:'1'.repeat(2500)},{room:'E2N2',terrain:raw}]
  assert.equal(terrainFor(rows,'E2N2'),raw)
  assert.equal(terrainFor(rows,'E1N2'),undefined)
  assert.equal(terrainFor([{terrain:raw.slice(1)}],'E2N2'),undefined)
})
test('map inspection matches tile centers on a scaled canvas including all four edges',()=>{
  for(const width of [203.5,262,783.75,1280]){
    const box={width,height:width,left:19.5,top:30.75}
    for(let x=0;x<50;x++)for(let y=0;y<50;y++){
      assert.deepEqual(tileAt(box,box.left+width*(x+.5)/50,box.top+width*(y+.5)/50),[x,y])
    }
    assert.equal(tileAt(box,box.left+width,box.top),null)
    assert.equal(tileAt(box,box.left,box.top-1),null)
  }
})
test('snapshot preserves co-located objects, site counts and static building fills without retaining names',()=>{
  const room=roomSnapshot([
    {type:'controller',x:4,y:34,user:'me',level:8},
    {type:'road',x:23,y:17},{type:'rampart',x:23,y:17,user:'me',hits:35},
    {type:'extension',x:21,y:17,store:{energy:50},storeCapacityResource:{energy:200}},
    {type:'creep',user:'me',x:23,y:17,body:[{type:'work'}],name:'discard-me'},
    {type:'constructionSite',user:'me',x:24,y:16,structureType:'road'},
    {type:'source',x:-1,y:3}
  ],'me',true)
  assert.equal(room.sites,1)
  assert.equal(room.creeps,1)
  assert.deepEqual(room.construction,[['road',24,16]])
  assert.equal(room.buildings.length,4)
  assert.deepEqual(room.buildings[3],['extension',21,17])
  assert.equal(room.units,undefined)
  assert.ok(!JSON.stringify(room).includes('discard-me'))
})
