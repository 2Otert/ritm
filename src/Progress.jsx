import React, { useEffect, useMemo, useRef, useState } from 'react'
import { History } from './Workout.jsx'
import { addDays, dateKey, exerciseHistory, format, records, streak, weekPlan, weekStart } from './progress-data.js'
import './progress.css'

const shortDate = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short' })
const fullDate = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', year: 'numeric' })
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

function Chart({ sessions, metric, unit }) {
  const ref = useRef(null)
  const [picked, pick] = useState(null)
  const index = picked === null ? sessions.length - 1 : Math.min(picked, sessions.length - 1)
  const selected = sessions[index]
  useEffect(() => {
    const canvas = ref.current
    function draw() {
      const width = canvas.clientWidth
      if (!width) return
      const height = 172
      const scale = window.devicePixelRatio || 1
      canvas.width = width * scale
      canvas.height = height * scale
      const ctx = canvas.getContext('2d')
      ctx.scale(scale, scale)
      const max = sessions.reduce((highest, session) => Math.max(highest, session[metric]), 1)
      const step = 10 ** Math.floor(Math.log10(max / 3))
      const half = Math.ceil(max / 2 / step) * step
      const ceiling = half * 2
      ctx.font = '12px system-ui'
      const left = Math.max(38, ctx.measureText(format(ceiling)).width + 12)
      const right = width - 8
      const first = sessions[0].end
      const duration = sessions.at(-1).end - first
      const points = sessions.map(session => [
        duration ? left + (session.end - first) / duration * (right - left) : (right + left) / 2,
        14 + (1 - session[metric] / ceiling) * 148,
      ])
      for (let i = 0; i <= 2; i++) {
        const y = 14 + i * 74
        ctx.fillStyle = '#b7b7ba'
        ctx.fillText(format(ceiling - i * half), 0, y + 4)
        ctx.strokeStyle = '#3a3b3e'
        ctx.beginPath()
        ctx.moveTo(left, y)
        ctx.lineTo(right, y)
        ctx.stroke()
      }
      ctx.strokeStyle = '#ff854b'
      ctx.lineWidth = 2
      ctx.beginPath()
      points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
      ctx.stroke()
      points.forEach(([x, y], i) => {
        if (points.length > 40 && i !== index) return
        ctx.fillStyle = i === index ? '#fff1e8' : '#ff854b'
        ctx.beginPath()
        ctx.arc(x, y, i === index ? 5 : 3, 0, 2 * Math.PI)
        ctx.fill()
      })
    }
    const size = new ResizeObserver(draw)
    draw()
    size.observe(canvas)
    return () => size.disconnect()
  }, [sessions, metric, index])
  return <>
    <div className="spread chart-value"><b>{format(selected[metric])} {unit}</b><span>{shortDate.format(selected.end)}</span></div>
    <canvas ref={ref} className="chart" role="img" aria-label={'График. ' + fullDate.format(selected.end) + ' · ' + format(selected[metric]) + ' ' + unit}/>
    <div className="spread chart-dates"><span>{shortDate.format(sessions[0].end)}</span>{sessions.length > 1 && <span>{shortDate.format(sessions.at(-1).end)}</span>}</div>
    {sessions.length > 1 && <label className="chart-range">Тренировка {index + 1} из {sessions.length}
      <input type="range" min="0" max={sessions.length - 1} value={index} onChange={e => pick(Number(e.target.value))}/>
    </label>}
  </>
}

function ExerciseProgress({ exercises }) {
  const [id, choose] = useState(exercises[0]?.id)
  const [metric, setMetric] = useState('weight')
  const [period, setPeriod] = useState(0)
  const exercise = exercises.find(item => item.id === id) || exercises[0]
  if (!exercise) return <p>Заверши тренировку с рабочим подходом, чтобы увидеть статистику.</p>
  const weighted = exercise.sessions.some(session => session.weight > 0)
  const currentMetric = weighted ? metric : 'reps'
  const unit = weighted ? 'кг' : 'повт.'
  const start = period ? addDays(new Date(), 1 - period) : null
  const sessions = start ? exercise.sessions.filter(session => session.end >= +start) : exercise.sessions
  const best = records(exercise.sessions)
  return <>
    <label className="progress-field">Упражнение<select aria-label="Упражнение" value={exercise.id} onChange={e => choose(e.target.value)}>
      {exercises.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
    </select></label>
    <section className="program chart-panel">
      <label className="progress-field">Период<select aria-label="Период" value={period} onChange={e => setPeriod(Number(e.target.value))}>
        <option value="0">Всё время</option><option value="30">30 дней</option><option value="90">90 дней</option>
      </select></label>
      {weighted ? <div className="chips"><button aria-pressed={metric === 'weight'} onClick={() => setMetric('weight')}>Вес</button>
        <button aria-pressed={metric === 'volume'} onClick={() => setMetric('volume')}>Объём</button></div> : <h3>Повторения за тренировку</h3>}
      {sessions.length ? <Chart key={exercise.id + '-' + period} sessions={sessions} metric={currentMetric} unit={unit}/> : <p>За этот период подходов нет.</p>}
      <small>{currentMetric === 'weight' ? 'Самый тяжёлый подход за тренировку' : currentMetric === 'volume' ? 'Сумма веса × повторения' : 'Сумма повторений во всех подходах'} · без разминки</small>
    </section>
    <h2>Личные рекорды</h2>
    <div className="record-grid">{best.map((set, i) => set && <section key={i} className="program">
      <small>{i === 0 ? 'Максимальный вес' : 'Максимум повторений'}</small>
      <b>{set.weight > 0 ? format(set.weight) + ' кг × ' + set.reps : set.reps + ' повт.'}</b>
      <small>{fullDate.format(set.end)}</small>
    </section>)}</div>
  </>
}

function Calendar({ entries, programs }) {
  const today = new Date()
  const [offset, setOffset] = useState(0)
  const [selected, select] = useState(null)
  const month = new Date(today.getFullYear(), today.getMonth() + offset, 1)
  const first = weekStart(month)
  const total = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const slots = total + (month.getDay() + 6) % 7
  const byDay = new Map()
  for (const entry of entries) {
    const key = dateKey(new Date(entry.end))
    if (!byDay.has(key)) byDay.set(key, [])
    byDay.get(key).push(entry)
  }
  const monday = weekStart(today)
  const plan = weekPlan(programs, entries, monday)
  const done = plan.filter(program => program.completed).length
  return <>
    <section className="program">
      <div className="spread calendar-title">
        <button aria-label="Предыдущий месяц" onClick={() => {setOffset(offset - 1); select(null)}}>‹</button>
        <h2>{month.toLocaleDateString('ru', {month:'long', year:'numeric'})}</h2>
        <button aria-label="Следующий месяц" disabled={offset >= 0} onClick={() => {setOffset(offset + 1); select(null)}}>›</button>
      </div>
      <div className="calendar-grid">
        {weekdays.map(day => <small key={day}>{day}</small>)}
        {Array.from({ length: Math.ceil(slots / 7) * 7 }, (_, i) => {
          const date = addDays(first, i)
          const key = dateKey(date)
          if (date.getMonth() !== month.getMonth()) return <span key={key}/>
          const count = byDay.get(key)?.length || 0
          return <button key={key} className={count ? 'logged' : ''} aria-current={key === dateKey(today) ? 'date' : undefined}
            aria-pressed={key === selected} aria-label={fullDate.format(date) + ' · тренировок ' + count} onClick={() => select(key)}>{date.getDate()}</button>
        })}
      </div>
      {selected && (byDay.has(selected) ? <History entries={byDay.get(selected)}/> : <p className="calendar-empty">В этот день тренировок нет.</p>)}
    </section>
    <section className="program">
      <h2>План на эту неделю</h2>
      <small>{shortDate.format(monday)} — {shortDate.format(addDays(monday, 6))}</small>
      {plan.length ? <><b>Выполнено {done} из {plan.length}</b>
        <ul className="week-plan">{plan.map(program => <li key={program.id}>
          <div className="spread"><span>{weekdays[program.day - 1]} · {program.name}</span><small>{program.completed ? 'Готово' : 'В плане'}</small></div>
        </li>)}</ul></> : <p>Выбери дни недели в программах тренировок.</p>}
      <p>Текущая серия · {streak(entries, today)} дн. подряд</p>
    </section>
  </>
}

export default function Progress({ entries, programs }) {
  const [tab, select] = useState(0)
  const exercises = useMemo(() => exerciseHistory(entries), [entries])
  return <div className="lib workout progress">
    <h1>Прогресс</h1>
    <div className="tabs" aria-label="Разделы прогресса">{['Упражнения','Календарь','История'].map((name, i) =>
      <button key={name} aria-pressed={tab === i} onClick={() => select(i)}>{name}</button>)}</div>
    {tab === 0 && <ExerciseProgress exercises={exercises}/>}
    {tab === 1 && <Calendar entries={entries} programs={programs}/>}
    {tab === 2 && <History entries={entries}/>}
  </div>
}
