import {useEffect,useId,useState} from 'react'
import {Braces,Brackets,ChevronRight,ChevronsDown} from 'lucide-react'
import {Input} from './ui/input'
import {Button} from './ui/button'
import {Switch} from './ui/switch'
import {t} from '../i18n.js'
import {parseEdit} from '../live-data.js'

function Scalar({value,update,name,disabled,invalid}){
  const [raw,set]=useState(String(value))
  const number=typeof value==='number'
  const [multiline]=useState(()=>typeof value==='string'&&(/[\n\r]/.test(value)||value.length>55))
  const id=useId(),[error,fail]=useState(false)
  useEffect(()=>{
    if(!error)return
    invalid(id,true)
    return ()=>invalid(id,false)
  },[error,id,invalid])
  function input(e){
    const text=e.target.value
    if(!number)return update(text)
    set(text)
    try{
      const n=parseEdit(text)
      if(typeof n!=='number')throw Error()
      fail(false);update(n)
    }catch{fail(true)}
  }
  if(value===null)return <code>null</code>
  if(typeof value==='boolean')return <Switch aria-label={name} checked={value} disabled={disabled} onCheckedChange={update}/>
  const props={'aria-label':name,spellCheck:false,readOnly:disabled,onChange:input}
  if(multiline)return <textarea {...props} rows={3} value={value}/>
  return <Input {...props} aria-invalid={error} value={number?raw:value} inputMode={number?'decimal':'text'} className={number?'numeric':''}/>
}
function Group({name,value,update,level,disabled,invalid}){
  const keys=Object.keys(value),array=Array.isArray(value)
  const [open,toggle]=useState(!level||level===1&&keys.length<=5)
  const [count,more]=useState(40)
  const [mounted,mount]=useState(open)
  return <div className="memGroup">
    {!!level&&<button type="button" aria-expanded={open} onClick={()=>{mount(true);toggle(!open)}}>
      <ChevronRight/>{array?<Brackets/>:<Braces/>}<b>{name}</b><small>{keys.length}</small>
    </button>}
    <div hidden={!open} className="memRows">
      {mounted&&keys.slice(0,count).map(k=>{
        const child=value[k]
        function replace(v){
          const next=array?value.slice():{...value}
          next[k]=v;update(next)
        }
        return <Field key={k} value={child} name={k||'""'} update={replace} level={level+1} disabled={disabled} invalid={invalid}/>
      })}
      {!keys.length&&<code>{array?'[]':'{}'}</code>}
      {count<keys.length&&<Button variant="ghost" onClick={()=>more(n=>n+40)}><ChevronsDown/>{t('moreKeys')} · {keys.length-count}</Button>}
    </div>
  </div>
}
function Field(props){
  if(props.value!==null&&typeof props.value==='object')return <Group {...props}/>
  return <div className="memField"><b>{props.name}</b><Scalar {...props}/></div>
}
export function MemoryForm({value,name,disabled,onChange,invalid}){
  return <div className="memoryForm"><Field level={0} name={name} value={value} update={onChange} disabled={disabled} invalid={invalid}/></div>
}
