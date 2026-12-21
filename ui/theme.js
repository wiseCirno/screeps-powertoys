export const palettes={
  Default:{
    dark:{accent:'#CA7554',bg:'#1E1D1B',fg:'#E8E4DC',font:'system-ui'},
    light:{accent:'#CA7554',bg:'#F8F6F1',fg:'#38342E',font:'system-ui'}
  },
  Mint:{
    dark:{accent:'#5DE6BF',bg:'#0C1013',fg:'#ECF2F4',font:'system-ui'},
    light:{accent:'#12866B',bg:'#F4F9F8',fg:'#192E29',font:'system-ui'}
  },
  Indigo:{
    dark:{accent:'#AB9BFE',bg:'#191A24',fg:'#EDEDF8',font:'system-ui'},
    light:{accent:'#6964C8',bg:'#F5F5FD',fg:'#302D49',font:'system-ui'}
  }
}
export const modes=['system','light','dark']
export const defaults={mode:'system',palette:'Default',scale:100,motion:true,mapRendering:'standard',custom:{}}
export function validColor(value){return /^#[0-9a-f]{6}$/i.test(value)}
export function colors(theme,systemDark){
  const mode=theme.mode==='system'?(systemDark?'dark':'light'):theme.mode
  const base=palettes[theme.palette][mode],custom=theme.custom?.[mode]||{}
  const result={mode,...base}
  for(const key of ['bg','fg','accent'])if(validColor(custom[key]))result[key]=custom[key].toUpperCase()
  if(custom.font?.trim())result.font=custom.font.trim()
  return result
}
function ink(hex){
  const [r,g,b]=hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
  return .2126*r+.7152*g+.0722*b>.179?'#171512':'#FFFFFF'
}
export function paint(theme,values){
  const root=document.documentElement
  const dark=colors({...theme,mode:'dark'},true)
  for(const key of ['bg','fg','accent'])root.style.setProperty('--map-'+key,dark[key])
  root.style.setProperty('--map-on-accent',ink(dark.accent))
  root.style.colorScheme=values.mode
  root.dataset.theme=values.mode
  root.dataset.motion=theme.motion?'on':'off'
  root.classList.toggle('dark',values.mode==='dark')
  root.style.setProperty('--ui-zoom',theme.scale/100)
  for(const key of ['bg','fg','accent'])root.style.setProperty('--'+key,values[key])
  root.style.setProperty('--on-accent',ink(values.accent))
  root.style.setProperty('--typeface',fontStack(values.font))
}

export function fontStack(font){
  const fallback='system-ui, "Segoe UI", "Microsoft YaHei UI", sans-serif'
  if(!font||font==='system-ui')return fallback
  const name=font==='DM Sans'?'DM Sans Variable':font
  return '"'+CSS.escape(name)+'", '+fallback
}

// Match all localized aliases while keeping a stable family identifier across languages.
export function fontChoices(families,lang){
  const locale=lang.toLowerCase(),prefix=locale.split('-')[0]
  const options=new Map()
  for(const row of [...families,{'en-us':'DM Sans'}]){
    const names=[...new Set(Object.values(row).filter(Boolean))]
    if(!names.length)continue
    const value=row['en-us']||row.en||names[0]
    const label=row[locale]||row[prefix]||Object.entries(row).find(([key])=>key.startsWith(prefix+'-'))?.[1]||value
    const key=value.toLowerCase()
    if(!options.has(key))options.set(key,{value,label,names})
  }
  const order=new Intl.Collator(lang,{numeric:true,sensitivity:'base'})
  return [...options.values()].sort((a,b)=>order.compare(a.label,b.label))
}
