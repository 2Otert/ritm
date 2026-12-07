import React,{useEffect,useRef,useState} from 'react'
import catalog from './catalog.json'
import './workout.css'

const days=['Любой день','Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье']
const types={normal:'Рабочий',warmup:'Разминка',drop:'Дроп'}
const uid=()=>crypto.randomUUID()
const newSet=(weight='',reps='')=>({id:uid(),weight,reps,type:'normal',done:false})
function exercise(x){return {id:x.id,name:x.name,equipment:x.equipment,pair:'',sets:[newSet()]}}
const format=n=>new Intl.NumberFormat('ru',{maximumFractionDigits:2}).format(n)
const volume=items=>items.flatMap(x=>x.sets).filter(s=>s.done).reduce((sum,s)=>sum+Number(s.weight)*Number(s.reps),0)
const clock=sec=>Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
const normalize=s=>s.toLowerCase().replaceAll('ё','е')
function Sheet({title,close,children}){
 const ref=useRef(null)
 useEffect(()=>{ref.current.showModal()},[])
 return <dialog ref={ref} onCancel={close}><div className="bar"><h2>{title}</h2><button className="sq" aria-label="Закрыть" onClick={close}>×</button></div>{children}</dialog>
}
function Picker({close,items,onPick}){
 const [query,search]=useState('')
 const tokens=normalize(query.trim()).split(/\s+/)
 const matches=items.filter(x=>tokens.every(t=>normalize([x.name,x.en,x.equipment,x.group].join(' ')).includes(t)))
 return <Sheet title="Выбор упражнений" close={close}><input aria-label="Поиск упражнения" placeholder="Например, жим лёжа" value={query} onChange={e=>search(e.target.value)}/>
 {matches.slice(0,40).map(x=><button className="pick" key={x.id} onClick={()=>onPick(x)}><span>{x.name}<small>{x.equipment}</small></span><b>+</b></button>)}
 <p>{matches.length===0?'Упражнения не найдены':matches.length>40?'Уточни запрос, чтобы увидеть больше вариантов':null}</p><button className="primary" onClick={close}>Готово</button></Sheet>
}
function Program({initialValue,items,close,save}){
 const [draft,set]=useState(initialValue),[pick,open]=useState(false)
 function submit(e){
  e.preventDefault()
  if(draft.name.trim()&&draft.items.length)save({...draft,name:draft.name.trim()})
 }
 return pick?<Picker items={items.filter(x=>!draft.items.some(y=>y.id===x.id))} close={()=>open(false)} onPick={x=>set({...draft,items:[...draft.items,exercise(x)]})}/>:
 <Sheet title={draft.id?'Изменить программу':'Новая программа'} close={close}>
 <form onSubmit={submit}>
 <label>Название<input required maxLength={70} value={draft.name} onChange={e=>set({...draft,name:e.target.value})} placeholder="Ноги и пресс"/></label>
 <label>День недели<select value={draft.day} onChange={e=>set({...draft,day:+e.target.value})}>{days.map((day,i)=><option value={i} key={day}>{day}</option>)}</select></label>
 <div className="program-items">{draft.items.map((x,i)=><div className="spread" key={x.id}><span>{i+1}. {x.name}</span><button type="button" aria-label={'Убрать '+x.name} onClick={()=>set({...draft,items:draft.items.filter(y=>y.id!==x.id)})}>×</button></div>)}</div>
 <button type="button" onClick={()=>open(true)}>Добавить упражнение</button>
 <button className="primary" disabled={!draft.name.trim()||!draft.items.length}>Сохранить программу</button>
 </form></Sheet>
}
function Rest({until,startedAt,change}){
 const [time,tick]=useState(Date.now)
 useEffect(()=>{const id=setInterval(()=>tick(Date.now()),250);return ()=>clearInterval(id)},[])
 const left=Math.max(0,Math.ceil((until-time)/1000))
 return <div className="rest spread">
 <div><small>{until?(left?'Отдых':'Отдых завершён'):'Время тренировки'}</small><b>{clock(until?left:Math.max(0,Math.floor((time-startedAt)/1000)))}</b></div>
 {until>0&&<div className="spread"><button onClick={()=>change(Math.max(Date.now(),until)+15000)}>+15 с</button><button onClick={()=>change(0)}>Пропустить</button></div>}
 </div>
}
export function Workout({db,library,store}){
 const [modal,show]=useState(null)
 function save(changes){
  if(store({workouts:{...db,...changes}}))return true
  alert('Не удалось сохранить тренировку. Проверь свободное место в браузере.')
  return false
 }
 const available=[...library.custom,...catalog]
 const plan=library.plan.map(id=>available.find(x=>x.id===id)).filter(Boolean).map(exercise)
 const close=()=>show(null)
 const active=db.active
 const today=new Date()
 const day=today.getDay()||7
 const patch=changes=>save({active:{...active,...changes}})
 const start=(name,items=[],programId=null)=>{
  if(save({active:{id:uid(),name,programId,items:items.map(x=>({...x,sets:[newSet()]})),startedAt:Date.now(),until:0,rest:90}}))scrollTo(0,0)
 }
 const editExercise=(id,change)=>patch({items:active.items.map(x=>x.id===id?{...x,...change}:x)})
 const changeSet=(x,s,change)=>editExercise(x.id,{sets:x.sets.map(y=>y.id===s.id?{...y,...change}:y)})
 function done(x,s){
  if(s.done){changeSet(x,s,{done:false});return}
  const index=x.sets.indexOf(s)
  const validWeight=s.weight===''|| (Number.isFinite(Number(s.weight))&&Number(s.weight)>=0)
  if(!validWeight||!Number.isInteger(Number(s.reps))||Number(s.reps)<1){alert('Укажи целое число повторений от 1 и вес от 0 кг.');return}
  const dropFollows=x.sets[index+1]?.type==='drop'&&!x.sets[index+1].done
  const partner=x.pair&&active.items.find(y=>y.id!==x.id&&y.pair===x.pair)
  const waitsForPartner=partner&&partner.sets.filter(y=>y.done).length<=x.sets.filter(y=>y.done).length
  patch({items:active.items.map(y=>y.id===x.id?{...y,sets:y.sets.map(z=>z.id===s.id?{...z,done:true,weight:s.weight||'0'}:z)}:y),
   until:!dropFollows&&!waitsForPartner&&active.rest?Date.now()+active.rest*1000:0})
 }
 function finish(){
  const items=active.items.map(x=>({...x,sets:x.sets.filter(s=>s.done)})).filter(x=>x.sets.length)
  if(!items.length){alert('Отметь хотя бы один выполненный подход.');return}
  if(active.items.some(x=>x.sets.some(s=>!s.done))&&!confirm('Завершить тренировку и сохранить выполненные подходы?'))return
  const end=Date.now()
  if(save({active:null,history:[{...active,items,end},...db.history]})){show({summary:{items,name:active.name}});scrollTo(0,0)}
 }
 return <div className="lib workout">
 <h1>Тренировка</h1>
 {!active?<><section className="start-card"><small>{days[day]}</small><h2>Начать тренировку</h2>
 <button className="primary" onClick={()=>start('Свободная тренировка')}>Свободная тренировка</button>
 {plan.length>0&&<button onClick={()=>start('План из библиотеки',plan)}>Начать по плану · {plan.length}</button>}</section>
 <div className="spread"><h2>Программы</h2><button aria-label="Новая программа" onClick={()=>show({program:{name:'',day,items:plan}})}>+ Создать</button></div>
 {!db.programs.length&&<p>Сохрани набор упражнений, чтобы запускать его по дням недели.</p>}
 {[...db.programs].sort((a,b)=>Number(b.day===day)-Number(a.day===day)||a.day-b.day).map(x=><section className="program" key={x.id}>
 <small>{days[x.day]} · {x.items.length} упр.</small><h3>{x.name}</h3><div className="spread"><button className="primary" onClick={()=>start(x.name,x.items,x.id)}>Начать</button><button onClick={()=>show({program:x})}>Изменить</button><button aria-label={'Удалить '+x.name} onClick={()=>{if(confirm('Удалить программу?'))save({programs:db.programs.filter(y=>y.id!==x.id)})}}>×</button></div></section>)}</>:
 <>
 <div className="spread workout-title"><h2>{active.name}</h2><button aria-label="Настроить отдых" onClick={()=>show({rest:true})}>Отдых {active.rest} с</button></div>
 <Rest until={active.until} startedAt={active.startedAt} change={until=>patch({until})}/>
 {active.items.map(x=>{
  const previous=db.history.find(h=>h.items.some(y=>y.id===x.id))?.items.find(y=>y.id===x.id)
  return <section className="program" key={x.id}>
  <div className="spread"><h3>{x.name}</h3><button aria-label={'Убрать '+x.name} onClick={()=>{if(!x.sets.some(s=>s.done)||confirm('Убрать упражнение и его подходы из текущей тренировки?'))patch({items:active.items.filter(y=>y.id!==x.id).map(y=>y.pair&&y.pair===x.pair?{...y,pair:''}:y)})}}>×</button></div>
  {previous&&<p className="previous">Прошлый раз · {previous.sets.map(s=>format(s.weight)+' кг × '+s.reps).join(' / ')}</p>}
  {x.sets.map((s,i)=><div className={'set-row '+(s.done?'done':'')} key={s.id}>
   <label>№ {i+1}<select aria-label={'Тип подхода '+(i+1)} value={s.type} disabled={s.done} onChange={e=>changeSet(x,s,{type:e.target.value})}>{Object.entries(types).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
   <label>кг<input aria-label={'Вес подхода '+(i+1)} inputMode="decimal" value={s.weight} disabled={s.done} placeholder="0" onChange={e=>{const value=e.target.value.replace(',','.');if(/^\d{0,5}(\.\d{0,2})?$/.test(value))changeSet(x,s,{weight:value})}}/></label>
   <label>Повт.<input aria-label={'Повторения подхода '+(i+1)} inputMode="numeric" value={s.reps} disabled={s.done} onChange={e=>{if(/^\d{0,4}$/.test(e.target.value))changeSet(x,s,{reps:e.target.value})}}/></label>
   <button aria-pressed={s.done} aria-label={s.done?'Снять отметку':'Выполнено'} onClick={()=>done(x,s)}>✓</button>
   <button aria-label="Удалить подход" onClick={()=>{if(!s.done||confirm('Удалить выполненный подход?'))editExercise(x.id,{sets:x.sets.filter(y=>y.id!==s.id)})}}>×</button>
  </div>)}
  <div className="spread"><button onClick={()=>{const s=x.sets.at(-1);editExercise(x.id,{sets:[...x.sets,newSet(s?.weight,s?.reps)]})}}>+ Подход</button>
  {active.items.length>1&&<button onClick={()=>show({pair:x})}>{x.pair?'В суперсете':'Суперсет'}</button>}</div></section>
 })}
 <button onClick={()=>show({pick:true})}>+ Добавить упражнение</button>
 <p className="total">Объём · <b>{format(volume(active.items))} кг</b></p>
 <button className="primary" onClick={finish}>Завершить тренировку</button>
 <button className="danger" onClick={()=>{if(confirm('Отменить текущую тренировку и удалить её черновик?'))save({active:null})}}>Отменить тренировку</button>
 </>}
 {modal?.program&&<Program initialValue={modal.program} items={available} close={close} save={p=>{if(save({programs:[...db.programs.filter(y=>y.id!==p.id),{...p,id:p.id||uid()}]}))close()}}/>}
 {modal?.pick&&<Picker items={available.filter(x=>!active.items.some(y=>y.id===x.id))} close={close} onPick={x=>patch({items:[...active.items,exercise(x)]})}/>}
 {modal?.rest&&<Sheet title="Отдых после подхода" close={close}>
 <div className="chips">{[0,30,60,90,120,180].map(s=><button key={s} aria-pressed={s===active.rest} onClick={()=>{if(patch({rest:s}))close()}}>{s?s+' с':'Выключен'}</button>)}</div>
 <p>Перед дроп-подходом таймер пропускается. Добавь его заранее, чтобы выполнить серию без паузы.</p></Sheet>}
 {modal?.pair&&<Sheet title="Суперсет" close={close}><p>Чередуй подходы двух упражнений. Отдых начнётся, когда выполнишь подход в каждом.</p>
 {modal.pair.pair?<button onClick={()=>{if(patch({items:active.items.map(y=>y.pair===modal.pair.pair?{...y,pair:''}:y)}))close()}}>Разъединить упражнения</button>:
 active.items.filter(y=>y.id!==modal.pair.id&&!y.pair).map(x=><button key={x.id} onClick={()=>{const pair=uid();if(patch({items:active.items.map(y=>[x.id,modal.pair.id].includes(y.id)?{...y,pair}:y)}))close()}}>{x.name}</button>)}</Sheet>}
 {modal?.summary&&<Sheet title="Тренировка сохранена" close={close}><p>{modal.summary.name}</p><p>Объём · {format(volume(modal.summary.items))} кг</p><button className="primary" onClick={close}>Готово</button></Sheet>}
 </div>
}
export function History({entries}){
 const [entry,show]=useState(null)
 return <div><h2>История тренировок</h2>
 {!entries.length&&<p>Здесь появятся завершённые тренировки.</p>}
 {entries.map(h=><button className="pick" key={h.id} onClick={()=>show(h)}><span>{h.name}<small>{new Date(h.end).toLocaleString('ru',{dateStyle:'medium',timeStyle:'short'})} · {Math.round((h.end-h.startedAt)/60000)} мин</small></span><b>{format(volume(h.items))} кг</b></button>)}
 {entry&&<Sheet title={entry.name} close={()=>show(null)}><p>Объём · {format(volume(entry.items))} кг</p>
 {entry.items.map(x=><section key={x.id}><h3>{x.name}</h3><ol>{x.sets.map(s=><li key={s.id}>{format(s.weight)} кг × {s.reps} · {types[s.type]}</li>)}</ol></section>)}</Sheet>}
 </div>
}
