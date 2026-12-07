import React,{useState,useEffect,useRef,useMemo} from 'react'
import catalog from './catalog.json'
import './library.css'
import {groups} from './backup.js'
import BackupPanel from './BackupPanel.jsx'

const values=k=>[...new Set(catalog.map(x=>x[k]))].sort((a,b)=>a.localeCompare(b,'ru'))
const normalize=s=>s.toLowerCase().replaceAll('ё','е').replace(/[^a-zа-я0-9]+/g,' ').trim()
const blank={name:'',group:'Грудь',target:'',equipment:'',other:'',steps:[]}
const icons={
 star:'M12 3l2.9 5.8 6.5 1-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5-4.7-4.6 6.5-1z',
 filter:'M3 7h5m4 0h9M3 17h10m4 0h4M8 4v6h4V4zM13 14v6h4v-6z',
 search:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 plus:'M12 4v16M4 12h16',close:'M6 6l12 12M6 18L18 6',
 more:'M4 12h1m6 0h1m6 0h1',own:'M5 19l4-1L21 6l-3-3L6 15zM14 7l3 3',
}
function Icon({id,fill=false}){return <svg width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={id==='more'?3:1.7} strokeLinecap="round" strokeLinejoin="round" fill={fill?'currentColor':'none'}><path d={icons[id]}/></svg>}
const credit=__RITM_MEDIA__ && <small className="credit">© Gym visual — <a href="https://gymvisual.com/">https://gymvisual.com/</a></small>
function Media({x,large}){
 const [failed,fail]=useState(false)
 if(!__RITM_MEDIA__||x.id.startsWith('my-'))return <div className="own"><Icon id="own"/></div>
 return failed?<div className="own">{large?'Для загрузки GIF нужна сеть':'Офлайн'}</div>:<img loading={large?'eager':'lazy'} alt={large?x.name:''} width={large?180:68} height={large?180:68} src={'./media/'+x.id+(large?'.gif':'.jpg')} onError={()=>fail(true)}/>
}
function Sheet({title,close,children}){
 const ref=useRef()
 useEffect(()=>{ref.current.showModal()},[])
 return <dialog ref={ref} onCancel={close} onClick={e=>{if(e.target===ref.current && e.clientY<ref.current.getBoundingClientRect().top)close()}}>
 <div className="bar"><h2>{title}</h2><button className="sq" aria-label="Закрыть" onClick={close}><Icon id="close"/></button></div>{children}</dialog>
}
function Offline(){
 const [msg,set]=useState(''),[busy,run]=useState(false)
 const stop=useRef(false)
 useEffect(()=>()=>{stop.current=true},[])
 async function download(){
  run(true);stop.current=false
  let count=0
  try{
   if(!navigator.serviceWorker?.controller)throw Error()
   const reg=await navigator.serviceWorker.ready
   const c=await caches.open('gym-v1-'+reg.scope)
   const urls=catalog.flatMap(x=>['.gif','.jpg'].map(ext=>'./media/'+x.id+ext))
   // Четыре загрузки одновременно. Повторный запуск пропускает сохранённые файлы.
   await Promise.all(Array.from({length:4},async()=>{
    while(urls.length&&!stop.current){
     const u=urls.shift()
     if(!await c.match(u)){
      const res=await fetch(u)
      if(!res.ok||!await c.match(u))throw Error()
     }
     set(++count+' из '+catalog.length*2)
    }
   }))
   set(stop.current?'Приостановлено. Можно продолжить.':'Все изображения и GIF доступны офлайн')
  }catch{stop.current=true;set('Проверь соединение, свободное место и обнови страницу. Можно продолжить позже.')}
  finally{run(false)}
 }
 return <><h3>Изображения и анимации</h3><p>Просмотренные файлы остаются в кэше. Для всей базы нужно около 138 МБ плюс место для кэша. Оставь это окно открытым.</p>
 <button onClick={()=>busy?stop.current=true:download()}>{busy?'Приостановить':'Скачать всё для офлайна'}</button><p role="status">{msg}</p></>
}
export default function Library({data,store}){
 const db=data.library
 const [mode,tab]=useState(0),[q,query]=useState(''),[f,filter]=useState({}),[draft,change]=useState({}),[view,show]=useState(null),[limit,more]=useState(30)
 const close=()=>show(null)
 function save(next){if(store({library:next}))return true;alert('Не удалось сохранить. Проверь доступное место.');return false}
 const all=useMemo(()=>[...db.custom,...catalog],[db.custom])
 const index=useMemo(()=>all.map(x=>normalize([x.name,x.en,x.group,x.equipment,x.target,x.other,x.equipment==='Блок'?'кроссовер блочный тренажер':'',x.equipment==='Машина Смита'?'Смите':'',x.name.includes('Гакк')?'гак приседания':'',x.name.includes('Бёрпи')?'бурпи':''].join(' '))),[all])
 const tokens=normalize(q).split(' ')
 const rows=(mode===3?db.plan.map(id=>all.find(x=>x.id===id)).filter(Boolean):all).filter(x=>
 (mode!==1||db.fav.includes(x.id))&&(mode!==2||x.id.startsWith('my-'))&&Object.entries(f).every(([k,v])=>!v||x[k]===v)&&tokens.every(w=>!w||index[all.indexOf(x)].includes(w)))
 const reset=(m=mode)=>{tab(m);filter({});query('');more(30)}
 const toggle=(k,id)=>save({...db,[k]:db[k].includes(id)?db[k].filter(i=>i!==id):[...db[k],id]})
 const detail=x=>show({type:'card',x})
 const edit=(x={...blank,name:q.trim()})=>show({type:'edit',x})
 const x=view?.x
 function submit(e){
  e.preventDefault()
  const v=Object.fromEntries([...new FormData(e.target)].map(([k,s])=>[k,s.trim()]))
  if(!v.name)return alert('Введи название')
  v.id=x.id||'my-'+crypto.randomUUID();v.target ||=v.group;v.equipment||='Свой вес'
  v.steps=v.steps.split('\n').map(s=>s.trim()).filter(Boolean)
  if(save({...db,custom:[v,...db.custom.filter(z=>z.id!==v.id)]})){reset(2);close();scrollTo(0,0)}
 }
 const active=Object.values(f).filter(Boolean)
 return <div className="lib">
 <div className="bar"><h1>Упражнения</h1><button className="sq" aria-label="Настройки библиотеки" onClick={()=>show({type:'options'})}><Icon id="more"/></button><button className="sq add" aria-label="Создать упражнение" onClick={()=>edit()}><Icon id="plus"/></button></div>
 <div className="bar"><label className="search"><Icon id="search"/><input type="search" placeholder="Найти упражнение" value={q} onChange={e=>{query(e.target.value);more(30)}}/></label>
 <button className={'sq '+(active.length?'lit':'')} aria-label="Фильтры" onClick={()=>{change(f);show({type:'filters'})}}><Icon id="filter"/></button></div>
 <div className="tabs">{['Все','Избранное','Мои','План '+db.plan.length].map((t,i)=><button key={i} aria-pressed={mode===i} onClick={()=>reset(i)}>{t}</button>)}</div>
 <div className="bar summary"><b>{['Каталог','Избранное','Мои упражнения','План тренировки'][mode]} · {rows.length.toLocaleString('ru')}</b>{(q||active.length>0)&&<button onClick={()=>reset()}>Сбросить</button>}</div>
 {active.length>0&&<small>{active.join(' · ')}</small>}
 {!rows.length&&<><p>{q||active.length?'Ничего не найдено. Попробуй другой запрос или добавь своё упражнение.':['','Нажми звезду рядом с упражнением.','Здесь будут упражнения, которые ты создашь.','Открой карточку упражнения и нажми «Добавить в план».'][mode]}</p><button className="primary" onClick={()=>edit()}>Создать упражнение</button></>}
 {rows.slice(0,limit).map(z=><div className="item" key={z.id}><button onClick={()=>detail(z)}><Media x={z}/><div>{z.name}<small>{z.group} · {z.equipment}</small></div></button>
 <button className="star" aria-label={'Избранное: '+z.name} aria-pressed={db.fav.includes(z.id)} onClick={()=>toggle('fav',z.id)}><Icon id="star" fill={db.fav.includes(z.id)}/></button></div>)}
 {rows.length>limit&&<button onClick={()=>more(limit+30)}>Показать ещё {Math.min(rows.length-limit,30)}</button>}
 {credit}
 {view?.type==='filters'&&<Sheet title="Фильтры" close={close}>
 <h3>Группа мышц</h3><div className="chips">{['',...groups].map(g=><button key={g} aria-pressed={(draft.group||'')===g} onClick={()=>change({...draft,group:g,target:''})}>{g||'Все'}</button>)}</div>
 {['target','equipment'].map((k,i)=><label key={k}>{i?'Оборудование':'Основная мышца'}<select value={draft[k]||''} onChange={e=>change({...draft,[k]:e.target.value})}><option value="">Все</option>{[...new Set(all.filter(z=>i||!draft.group||draft.group===z.group).map(z=>z[k]))].sort((a,b)=>a.localeCompare(b,'ru')).map(v=><option key={v}>{v}</option>)}</select></label>)}
 <button className="primary" onClick={()=>{filter(draft);more(30);close()}}>Применить</button><button onClick={()=>change({})}>Сбросить фильтры</button></Sheet>}
 {view?.type==='card'&&<Sheet key={x.id} title={x.name} close={close}>
 <p>{x.group} · {x.equipment}</p>
 {__RITM_MEDIA__&&x.en&&<><div className="picture"><Media x={x} large/></div>{credit}</>}
 <button className="primary" onClick={()=>{if(toggle('plan',x.id))close()}}>{db.plan.includes(x.id)?'Убрать из плана':'Добавить в план'}</button>
 <h3>Основная нагрузка</h3><p>{x.target}</p>{x.other&&<><h3>Также работают</h3><p>{x.other}</p></>}
 {x.steps.length>0&&<><h3>Техника выполнения</h3><ol>{x.steps.map((s,i)=><li key={i}>{s}</li>)}</ol></>}
 {x.en?<small>{x.en} · № {x.id}</small>:<><button onClick={()=>edit(x)}>Редактировать</button><button className="danger" onClick={()=>{if(confirm('Удалить упражнение из библиотеки, избранного и плана?')&&save({custom:db.custom.filter(z=>z.id!==x.id),fav:db.fav.filter(i=>i!==x.id),plan:db.plan.filter(i=>i!==x.id)}))close()}}>Удалить</button></>}
 <h3>Похожая нагрузка</h3>{all.filter(z=>z.target===x.target&&z.id!==x.id).sort((a,b)=>Number(a.equipment===x.equipment)-Number(b.equipment===x.equipment)).slice(0,3).map(z=><button key={z.id} onClick={()=>detail(z)}>{z.name} · {z.equipment}</button>)}
 <button onClick={()=>{reset();filter({target:x.target});close();scrollTo(0,0)}}>Все на эту группу мышц</button>
 </Sheet>}
 {view?.type==='edit'&&<Sheet title={x.id?'Редактирование':'Своё упражнение'} close={close}><form onSubmit={submit}>
 <label>Название<input name="name" required maxLength={100} defaultValue={x.name} placeholder="Например, жим в хаммере"/></label>
 <label>Группа мышц<select name="group" defaultValue={x.group}>{groups.map(g=><option key={g}>{g}</option>)}</select></label>
 {[['equipment','Оборудование','Свой вес'],['target','Основная мышца','По группе мышц'],['other','Дополнительные мышцы','Например, трицепс']].map(([k,t,p])=><label key={k}>{t}<input list={k} maxLength={100} name={k} defaultValue={x[k]} placeholder={p}/><datalist id={k}>{values(k).map(v=><option key={v} value={v}/>)}</datalist></label>)}
 <label>Техника или заметки<textarea name="steps" rows={4} maxLength={5000} defaultValue={x.steps.join('\n')} placeholder="Каждый шаг с новой строки"/></label>
 <button className="primary">Сохранить</button></form></Sheet>}
 {view?.type==='options'&&<Sheet title="Библиотека" close={close}><BackupPanel data={data} catalog={catalog} restore={changes=>{if(!store(changes))return false;reset(2);return true}}/>{__RITM_MEDIA__&&<Offline/>}
 <h3>О технике</h3><p>Выбирай нагрузку, при которой можешь контролировать движение. Не задерживай дыхание. Если упражнение вызывает боль, остановись.</p><p>Инструкции из исходного каталога могут содержать неточности перевода.</p><a href="https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/weight-training/art-20045842">Рекомендации Mayo Clinic</a>{credit}</Sheet>}
 </div>
}
