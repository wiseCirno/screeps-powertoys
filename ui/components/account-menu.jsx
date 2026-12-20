import {RateNotice} from './rate-notice.jsx'
import {useState} from 'react'
import {DropdownMenu} from 'radix-ui'
import {ChevronsUpDown,LogOut,Settings,SwatchBook} from 'lucide-react'
import {Button} from './ui/button'
import {Separator} from './ui/separator'
import {badgeIcon} from '../badge.js'
import {desc} from '../app.js'
import {t} from '../i18n.js'

export function Identity({user,badge}){
  const avatar=badgeIcon(badge)
  return <>
    <span className="avatar">{avatar?<img src={avatar} alt=""/>:user.profile.name.slice(0,1).toUpperCase()}</span>
    <span className="identityName"><b>{user.profile.name}</b><small><i/>{t(user.demo?'demo':'liveAccount')}</small></span>
  </>
}

export function AccountMenu({user,badge,go,onLogout,quickLimit}){
  const [error,report]=useState(''),[busy,setBusy]=useState(false)
  async function signOut(){
    if(busy)return
    setBusy(true);report('')
    try{await onLogout()}catch(err){report(desc(err));setBusy(false)}
  }
  const identity=<Identity user={user} badge={badge}/>
  return <div className="railBottom">
    {!user.demo&&<RateNotice automatic={quickLimit} key={user.session} session={user.session}/>}
    <Separator/>
    {error&&<p role="alert">{error}</p>}
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <Button variant="ghost" className="userInfo" disabled={busy} aria-label={user.profile.name+' · '+t('account')}>
          {identity}<ChevronsUpDown className="accountArrow" size={15}/>
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="accountMenu" side="top" align="start" sideOffset={7} collisionPadding={8}>
          <DropdownMenu.Label className="userInfo">{identity}</DropdownMenu.Label>
          <DropdownMenu.Separator/>
          <DropdownMenu.Item onSelect={()=>go('appearance')}><SwatchBook/>{t('personalize')}</DropdownMenu.Item>
          <DropdownMenu.Item onSelect={()=>go('settings')}><Settings/>{t('settings')}<kbd aria-hidden="true">Ctrl+,</kbd></DropdownMenu.Item>
          <DropdownMenu.Separator/>
          <DropdownMenu.Item onSelect={signOut}><LogOut/>{t('signout')}</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  </div>
}
