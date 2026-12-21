import {Globe2,Radar,MapPinned,ChartCandlestick,ArrowLeftRight,ArrowLeft,Swords} from 'lucide-react'
import {Button} from './ui/button'
import {t} from '../i18n.js'

const sections={
  roomsWorld:[Globe2,'worldMap'],conflicts:[Radar,'conflicts'],territories:[MapPinned,'territories'],
  invasion:[Swords,'invasion'],
  quotes:[ChartCandlestick,'marketPrices'],market:[ArrowLeftRight,'personalData']
}
export function SectionLinks({pages,active,select}){
  return <nav className="sectionLinks" aria-label={t(pages[0])}>
    {pages.map(page=>{
      const [Icon,label]=sections[page]
      return <Button key={page} className="navItem" variant="ghost" aria-current={page===active?'page':undefined}
        onClick={()=>select(page)}><Icon size={17}/>{t(label)}</Button>
    })}
  </nav>
}

export function Secondary({kind,onBack,sidebar,children,paused=false}){
  return <div className={'shell secondary '+kind} inert={paused}>
    <aside className="sectionRail">
      <Button variant="ghost" className="backToApp" onClick={onBack}>
        <ArrowLeft size={17}/><span>{t('backToApp')}</span>
      </Button>
      {sidebar}
    </aside>
    <main className="surface secondaryMain" data-ui-scroll-container="">
      {children}
    </main>
  </div>
}
