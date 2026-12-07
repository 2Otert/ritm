import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import './style.css'
import Library from './Library.jsx'
import {Workout} from './Workout.jsx'

import Progress from './Progress.jsx'
import {dataKey,readData} from './data-store.js'

const tabs=['Тренировка','Упражнения','Прогресс']
const paths=['M9 3h6M12 3v3M12 10v4l3 2M18 8l2-2M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0','M2 10v4M5 7v10M8 5v14M8 12h8M16 5v14M19 7v10M22 10v4','M4 20h16M5 15l5-6 4 3 6-8M15 4h5v5']
function App(){
 const [page,go]=useState(0)
 const [ready,mark]=useState(false)
 const [data,setData]=useState(readData)
 function save(changes){
   try{
     const next={...readData(),...changes}
     localStorage.setItem(dataKey,JSON.stringify(next))
     setData(next)
     return true
   }catch{return false}
 }
 useEffect(()=>{
   const sync=event=>{if(event.key===dataKey||event.key===null)setData(readData())}
   window.addEventListener('storage',sync)
   return ()=>window.removeEventListener('storage',sync)
 },[])
 useEffect(()=>{
   if(!import.meta.env.PROD || !('serviceWorker' in navigator))return
   const controlled=!!navigator.serviceWorker.controller
   const refresh=()=>{if(controlled)location.reload()}
   navigator.serviceWorker.addEventListener('controllerchange',refresh)
   navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>mark(true)).catch(console.error)
   return ()=>navigator.serviceWorker.removeEventListener('controllerchange',refresh)
 },[])
 return <main className="library">
 <header><img src="./192.png" width="40" alt=""/>Ритм<small>{ready?'Доступно офлайн':'Режим онлайн'}</small></header>
 {page===1?<Library data={data} store={save}/>:page===0?<Workout db={data.workouts} library={data.library} store={save}/>:<Progress entries={data.workouts.history} programs={data.workouts.programs}/>}
 <nav aria-label="Разделы">{tabs.map((name,i)=><button key={i} aria-current={i===page?'page':undefined} onClick={()=>{go(i);scrollTo(0,0)}}>
 <svg viewBox="0 0 24 24" width="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[i]}/></svg>{name}</button>)}</nav>
 </main>
}
createRoot(document.getElementById('root')).render(<App/>)
