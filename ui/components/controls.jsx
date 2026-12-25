import {Select,SelectTrigger,SelectContent,SelectItem,SelectValue} from './ui/select'
import {Button} from './ui/button'
import {Slider} from 'radix-ui'

export function ValueSlider({label,value,text,onChange,min,max,disabled}){
  return <Slider.Root className="valueSlider" value={[value]} onValueChange={([n])=>onChange(n)}
    min={min} max={max} step={1} disabled={disabled}>
    <Slider.Track><Slider.Range/></Slider.Track>
    <Slider.Thumb aria-label={label} aria-valuetext={text}/>
  </Slider.Root>
}

export function Picker({name,value,onChange,items,icon:Icon,cls='',menuClass='',disabled}){
  return <Select value={String(value)} onValueChange={onChange} disabled={disabled}>
    <SelectTrigger size="sm" aria-label={name} className={'picker '+cls}>
      {Icon&&<Icon size={15}/>}<SelectValue/>
    </SelectTrigger>
    <SelectContent position="popper" sideOffset={5} className={'menu '+menuClass} align="end">
      {Object.entries(items).map(([key,label])=><SelectItem key={key} value={key}>{label}</SelectItem>)}
    </SelectContent>
  </Select>
}
export function IconButton({icon:Icon,label,onClick,cls='',...other}){
  return <Button type="button" variant="ghost" size="icon-sm" aria-label={label} onClick={onClick} className={'iconBtn '+cls} {...other}><Icon/></Button>
}
export function Row({name,hint,children}){
  return <div className="optionRow"><div className="rowText"><div>{name}</div>{hint&&<p>{hint}</p>}</div>{children}</div>
}
