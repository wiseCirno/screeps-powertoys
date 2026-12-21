import test from 'node:test'
import assert from 'node:assert/strict'
import {worldPreferences,roomGroups} from '../ui/world-preferences.js'
import {limitView} from '../ui/world.js'

test('world position and room labels survive reopening, scoped to the player and shard',t=>{
  const data=new Map()
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)
  }})
  t.after(()=>{if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else delete globalThis.localStorage})
  const user={profile:{id:'alpha'}}
  const first=worldPreferences(user,'shard1')
  const pos={x:-16.25,y:7.675,scale:119.20928955078125}
  const rooms={W1N2:{nickname:'主基地',pinned:true}}
  first.saveView(pos)
  first.saveRooms(rooms)
  const again=worldPreferences(user,'shard1')
  assert.deepEqual(again.view(),pos)
  assert.deepEqual(again.rooms(),rooms)
  for(const other of [worldPreferences(user,'shard2'),worldPreferences({profile:{id:'beta'}},'shard1'),worldPreferences({demo:true},'shard1')]){
    assert.equal(other.view(),null)
    assert.deepEqual(other.rooms(),{})
  }
  assert.deepEqual(limitView(again.view(),{w:960,h:640},{width:300,height:300}),pos)
  first.saveView({x:0,y:0,scale:-1})
  assert.equal(again.view(),null)
  for(const key of data.keys())data.set(key,'{')
  assert.deepEqual(again.rooms(),{})
  assert.equal(again.view(),null)
})

test('a pinned mine moves out of the original group and matches either its code or nickname',()=>{
  const home={name:'W2S2',home:true},mine={name:'W2S3',home:false}
  const rooms=[home,mine],prefs={W2S3:{pinned:true,nickname:'Iron'}}
  assert.deepEqual(roomGroups(rooms,prefs,''),{pinnedRooms:[mine],homes:[home],mines:[]})
  for(const query of ['IRON','W2S3'])assert.deepEqual(roomGroups(rooms,prefs,query),{pinnedRooms:[mine],homes:[],mines:[]})
  assert.deepEqual(roomGroups(rooms,{},''),{pinnedRooms:[],homes:[home],mines:[mine]})
})
