import React, { useRef, useState } from 'react'
import { createBackup, parseBackup } from './backup.js'
import { dateKey } from './progress-data.js'
import './backup.css'

const maxBytes = 16 * 1024 * 1024
export default function BackupPanel({ data, catalog, restore }) {
  const [preview, show] = useState(null)
  const [message, status] = useState('')
  const [error, fail] = useState('')
  const [reading, busy] = useState(false)
  const request = useRef(0)
  function download() {
    const json = JSON.stringify(createBackup(data))
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'ritm-backup-' + dateKey(new Date()) + '.json'
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  async function pick(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    const attempt = ++request.current
    show(null)
    fail('')
    status('')
    busy(true)
    try {
      if (file.size > maxBytes) throw new Error('Размер файла превышает 16 МБ.')
      const contents = parseBackup(await file.text(), catalog)
      if (attempt === request.current) show({ name: file.name, contents })
    } catch (problem) {
      if (attempt === request.current) fail(problem.message)
    } finally {
      if (attempt === request.current) busy(false)
    }
  }
  function apply() {
    if (restore(preview.contents)) {
      show(null)
      fail('')
      status('Данные восстановлены.')
    } else {
      fail('Не удалось сохранить данные. Проверь свободное место в браузере и попробуй снова.')
    }
  }
  const contents = preview?.contents
  return <section className="backup-panel">
    <h3>Резервная копия</h3>
    <p>Один JSON-файл для переноса программ, тренировок и личной библиотеки.</p>
    <button onClick={download}>Скачать резервную копию</button>
    <label className="import">Восстановить из файла<input aria-label="Восстановить из файла" type="file" accept=".json,application/json" onChange={pick}/></label>
    {reading && <p role="status">Проверяю файл…</p>}
    {preview && <section className="backup-preview" aria-label="Данные в копии">
      <h3>В копии</h3>
      <p className="backup-filename">{preview.name}</p>
      <dl>
        {contents.workouts && <>
          <dt>Завершённые тренировки</dt><dd>{contents.workouts.history.length}</dd>
          <dt>Программы</dt><dd>{contents.workouts.programs.length}</dd>
          <dt>Незавершённая тренировка</dt><dd>{contents.workouts.active ? 'Есть' : 'Нет'}</dd>
        </>}
        <dt>Свои упражнения</dt><dd>{contents.library.custom.length}</dd>
        <dt>Избранное</dt><dd>{contents.library.fav.length}</dd>
        <dt>Упражнения в плане</dt><dd>{contents.library.plan.length}</dd>
      </dl>
      <p>{contents.workouts
        ? 'Копия заменит текущие тренировки, программы и личную библиотеку.'
        : 'Копия заменит только личную библиотеку. Тренировки и программы сохранятся.'}</p>
      <button className="primary" onClick={apply}>Заменить данные</button>
      <button onClick={() => {show(null);fail('')}}>Отмена</button>
    </section>}
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
  </section>
}
