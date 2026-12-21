import {badgeIcon} from '../badge.js'
import {t} from '../i18n.js'

export function PlayerLabel({name,badge}){
  const src=badgeIcon(badge)
  return <span className="roomPlayer">{src&&<img src={src} alt=""/>}<bdi>{name||'—'}</bdi></span>
}

export function PowerLabel({enabled}){
  return <span className="powerLabel" data-enabled={enabled}>{enabled==null?'—':t(enabled?'roomYes':'roomNo')}</span>
}

export function RoomSign({sign,badge}){
  if(!sign)return null
  return <div className="roomSign">
    <div><span>{t('roomSign')}</span> <bdi>“{sign.text}”</bdi></div>
    {sign.username&&<div className="signedBy">— <PlayerLabel name={sign.username} badge={badge}/></div>}
    {sign.at!=null&&<time dateTime={new Date(sign.at).toISOString()} title={sign.tick?'T '+sign.tick:undefined}>
      {new Date(sign.at).toLocaleDateString(document.documentElement.lang)}
    </time>}
  </div>
}
