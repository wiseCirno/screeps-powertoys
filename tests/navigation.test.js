import test from 'node:test'
import assert from 'node:assert/strict'
import {filterSettings,initialView,initialHistory,navigate,travel,pages,marketPages,worldPages,shortcut} from '../ui/navigation.js'
import {tokenKind,optionTokens} from '../ui/code-tokens.js'
import {messages} from '../ui/i18n.js'

const current=history=>history.entries[history.index]
test('navigation tracks rooms, tabs and settings without duplicating repeated destinations',()=>{
  let state=initialHistory
  const stops=[initialView]
  for(const target of ['roomsWorld',{room:'W3S3'},{room:'W3S2'},'conflicts','territories','console',
    {tab:'script'},{tab:'memory'},'settings',{settings:'localHistory'}]){
    state=travel(state,target)
    assert.equal(travel(state,target),state)
    stops.push(current(state))
  }
  assert.equal(stops[2].room,'W3S3')
  assert.equal(stops[3].room,'W3S2')
  assert.equal(stops[4].room,undefined)
  assert.equal(stops[7].tab,'script')
  assert.equal(current(state).settings,'localHistory')
  assert.equal(travel(state,1),state)
  for(const stop of stops.slice(0,-1).reverse()){
    state=travel(state,-1)
    assert.deepEqual(current(state),stop)
  }
  assert.equal(travel(state,-1),state)
  for(const stop of stops.slice(1)){
    state=travel(state,1)
    assert.deepEqual(current(state),stop)
  }
})
test('back to parent preserves the immediate forward entry and a new destination replaces it',()=>{
  const quotes=travel(initialHistory,'quotes')
  const trade=travel(quotes,{asset:'U'})
  const parent=travel(trade,'back')
  assert.deepEqual(current(parent),current(quotes))
  assert.deepEqual(current(travel(parent,1)),current(trade))
  const personal=travel(parent,'market')
  assert.equal(travel(personal,1),personal)
  assert.deepEqual(current(travel(personal,'back')),initialView)
  assert.deepEqual(current(travel(travel(personal,'back'),-1)),current(personal))
})
test('history remains bounded and never mutates the initial session',()=>{
  let state=travel(initialHistory,'roomsWorld')
  for(let i=0;i<140;i++)state=travel(state,{room:'W'+i+'S4'})
  assert.equal(state.entries.length,100)
  assert.equal(current(state).room,'W139S4')
  assert.equal(state.entries[0].room,'W40S4')
  assert.deepEqual(initialHistory.entries,[initialView])
})

test('secondary pages return to the selected dashboard, including nested settings',()=>{
  for(const page of ['overview','terminal','mcp']){
    const board=navigate(initialView,page)
    for(const tool of ['docs','chat',...worldPages,...marketPages,'console']){
      const opened=navigate(board,tool)
      assert.equal(opened.tool,tool)
      for(const target of ['settings','appearance']){
        const prefs=navigate(opened,target)
        assert.equal(prefs.settings,target==='settings'?'general':'appearance')
        const previous=navigate(prefs,'back')
        assert.deepEqual(previous,opened)
        assert.deepEqual(navigate(previous,'back'),board)
        assert.deepEqual(navigate(prefs,'overview'),initialView)
      }
    }
  }
})
test('sidebar order, shortcuts and localized search',()=>{
  assert.deepEqual(Array.from({length:9},(_,i)=>shortcut(String(i+1))),['overview','quotes','terminal','market','conflicts','territories','chat','docs','mcp'])
  assert.equal(shortcut(','),'settings')
  assert.equal(shortcut('0'),undefined)
  const groups=[{key:'appearance',fields:['font','palette']},{key:'account',fields:['signout']}]
  const label=k=>messages[k][1]
  assert.deepEqual(filterSettings(groups,'  字体   外观 ',label),[groups[0]])
  assert.deepEqual(filterSettings(groups,'退出登录',label),[groups[1]])
  assert.equal(filterSettings(groups,'no match',label).length,0)
})
test('manual highlighting retains only recognized syntax tokens',()=>{
  const kind=(...args)=>tokenKind(Object.assign(args,{contains:name=>args.includes(name)}))
  assert.equal(kind('token','literal-property','property'),'property')
  assert.equal(kind('token','keyword'),'keyword')
  assert.equal(kind('token','untrusted','constant'),'constant')
  assert.equal(kind('function'),undefined)
  assert.equal(kind('token','constructor','style','onerror'),undefined)
})
test('examples without upstream markup preserve exact source when tokenized',()=>{
  const source="{\n    fill: 'transparent', // demo\n    strokeWidth: .15, enabled: true, list: [1, 2]\n}\n"
  const tokens=Array.from(optionTokens(source))
  assert.equal(tokens.map(([s])=>s).join(''),source)
  const byValue=Object.fromEntries(tokens)
  for(const [text,category] of [['fill','property'],['// demo','comment'],['.15','number'],["'transparent'",'string']])
    assert.equal(byValue[text],category)
})

test('trade desk is a secondary view, transfer follows Market in the sidebar',()=>{
  assert.deepEqual(pages,['overview','roomsWorld','quotes','terminal','chat','docs','mcp','console'])
  assert.deepEqual(worldPages,['roomsWorld','conflicts','territories','invasion'])
  assert.deepEqual(marketPages,['quotes','market'])
  const board=navigate(initialView,'quotes')
  const trading=navigate(board,{asset:'GH2O'})
  assert.equal(trading.tool,'trade')
  assert.equal(trading.asset,'GH2O')
  assert.deepEqual(navigate(trading,'back'),board)
  assert.deepEqual(navigate(navigate(trading,'settings'),'back'),trading)
})

test('secondary tab shortcuts, trade and settings preserve the dashboard and clear the selected asset',()=>{
  const root=navigate(initialView,'terminal')
  const quotes=navigate(root,shortcut('2'))
  const trade=navigate(quotes,{asset:'H'})
  assert.deepEqual(navigate(trade,'back'),quotes)
  for(const k of ['4','5','6']){
    const sub=navigate(trade,shortcut(k))
    assert.equal(sub.tool,shortcut(k))
    assert.ok(!('asset' in sub))
    assert.deepEqual(navigate(navigate(sub,'settings'),'back'),sub)
    assert.deepEqual(navigate(sub,'back'),root)
  }
})
