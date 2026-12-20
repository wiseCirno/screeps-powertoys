import {useLayoutEffect,useRef} from 'react'
import {Compartment,EditorState} from '@codemirror/state'
import {EditorView,lineNumbers,keymap,highlightActiveLine,drawSelection} from '@codemirror/view'
import {defaultKeymap,history,historyKeymap} from '@codemirror/commands'
import {syntaxHighlighting,HighlightStyle,bracketMatching,foldGutter} from '@codemirror/language'
import {javascript} from '@codemirror/lang-javascript'
import {json} from '@codemirror/lang-json'
import {tags} from '@lezer/highlight'

const colors=HighlightStyle.define([
  {tag:tags.keyword,color:'var(--violet)',fontWeight:'600'},
  {tag:tags.comment,color:'var(--muted)',fontStyle:'italic'},
  {tag:tags.function(tags.variableName),color:'var(--blue)'},
  {tag:tags.propertyName,color:'var(--blue)'},
  {tag:tags.string,color:'var(--mint)'},
  {tag:tags.number,color:'var(--buy)'},
  {tag:[tags.bool,tags.null],color:'var(--violet)'},
  {tag:tags.punctuation,color:'var(--muted)'}
])

// Keep scroll position, selection and undo history when reviewing a script.
const permissions=new Compartment()
const access=locked=>[EditorState.readOnly.of(locked),EditorView.editable.of(!locked)]
export default function CodeEditor({initial,readOnly,onChange,script=false}){
  const parent=useRef(null),change=useRef(null),editor=useRef(null)
  change.current=onChange
  useLayoutEffect(()=>{
    const view=editor.current=new EditorView({parent:parent.current,doc:initial,extensions:[
      script?javascript():json(),lineNumbers(),foldGutter(),drawSelection(),bracketMatching(),syntaxHighlighting(colors),
      permissions.of(access(readOnly)),
      EditorView.contentAttributes.of({'aria-label':script?'Script':'JSON',spellcheck:'false'}),
      history(),highlightActiveLine(),keymap.of([...defaultKeymap,...historyKeymap]),
      EditorView.updateListener.of(update=>{if(update.docChanged)change.current(update.state.doc.toString())})
    ]})
    return ()=>view.destroy()
  },[script])
  useLayoutEffect(()=>{
    editor.current.dispatch({effects:permissions.reconfigure(access(readOnly))})
  },[readOnly])
  return <div className="memoryJson" ref={parent}/>
}
