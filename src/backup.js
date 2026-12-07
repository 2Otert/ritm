// Проверяем данные до показа предпросмотра. Импорт ничего не записывает.
export const groups = ['Грудь','Спина','Руки','Ноги','Плечи','Пресс','Кардио','Шея','Всё тело','Другое']
const type = 'ritm-backup'
const invalid = 'Проверь, что выбран целый JSON-файл резервной копии Ритма.'
const string = value => typeof value === 'string'
const name = value => string(value) && value.trim().length > 0
const time = value => Number.isSafeInteger(value) && value >= 0 && value <= 8640000000000000
const id = value => string(value) && /^[a-z0-9-]+$/i.test(value)
function require(condition) {
  if (!condition) throw new Error(invalid)
}
function list(values, validate) {
  require(Array.isArray(values))
  return values.map(validate)
}
function unique(items) {
  require(new Set(items.map(item => item.id)).size === items.length)
  return items
}
function libraryData(data, catalog) {
  require(data && typeof data === 'object')
  const ids = new Set(catalog.map(x => x.id))
  const custom = list(data.custom, item => {
    require(item && string(item.id) && /^my-[a-z0-9-]+$/.test(item.id) && !ids.has(item.id))
    const { id, name: title, group, target, equipment, other, steps } = item
    require(name(title) && groups.includes(group) && [target, equipment, other].every(string))
    ids.add(id)
    return { id, name: title, group, target, equipment, other, steps: list(steps, step => {
      require(string(step))
      return step
    }) }
  })
  const refs = values => [...new Set(list(values, value => {
    require(ids.has(value))
    return value
  }))]
  return { custom, fav: refs(data.fav), plan: refs(data.plan) }
}
function setData(set) {
  require(set && id(set.id) && ['normal', 'warmup', 'drop'].includes(set.type) && typeof set.done === 'boolean')
  const { id: key, type, done, weight, reps } = set
  require(string(weight) && /^\d{0,5}(\.\d{0,2})?$/.test(weight))
  require(string(reps) && /^\d{0,4}$/.test(reps) && (!done || (Number(reps) > 0 && Number.isFinite(Number(weight)))))
  return { id: key, type, done, weight, reps }
}
function itemsData(items) {
  return unique(list(items, item => {
    require(item && id(item.id) && name(item.name) && string(item.equipment) && (item.pair === '' || id(item.pair)))
    // В истории может быть упражнение, удалённое из личной библиотеки.
    return { id: item.id, name: item.name, equipment: item.equipment, pair: item.pair, sets: unique(list(item.sets, setData)) }
  }))
}
function sessionData(session, finished) {
  require(session && id(session.id) && name(session.name) && time(session.startedAt) && time(session.until))
  require(Number.isInteger(session.rest) && session.rest >= 0 && session.rest <= 180)
  const { id: key, name: title, startedAt, until, rest, programId, end } = session
  require(programId == null || id(programId))
  const items = itemsData(session.items)
  const result = { id: key, name: title, startedAt, until, rest, items }
  if (programId !== undefined) result.programId = programId
  if (finished) {
    require(time(end) && items.length > 0 && items.every(item => item.sets.length && item.sets.every(set => set.done)))
    result.end = end
  }
  return result
}
function workoutData(data) {
  require(data && typeof data === 'object')
  const programs = unique(list(data.programs, program => {
    require(program && id(program.id) && name(program.name) && Number.isInteger(program.day) && program.day >= 0 && program.day <= 7)
    return { id: program.id, name: program.name, day: program.day, items: itemsData(program.items) }
  }))
  const history = unique(list(data.history, session => sessionData(session, true))).sort((a,b) => b.end - a.end)
  const active = data.active === null ? null : sessionData(data.active, false)
  require(!active || !history.some(session => session.id === active.id))
  return { programs, history, active }
}
export function createBackup(data) {
  return { type, version: 1, savedAt: new Date().toISOString(), ...data }
}
export function parseBackup(raw, catalog) {
  let payload
  try { payload = JSON.parse(raw) } catch { throw new Error(invalid) }
  require(payload && typeof payload === 'object')
  if (payload.type === type) {
    if (payload.version !== 1) throw new Error('Эта версия копии не поддерживается. Открой её в подходящей версии Ритма.')
    return { library: libraryData(payload.library, catalog), workouts: workoutData(payload.workouts) }
  }
  require(!Object.hasOwn(payload, 'type'))
  return { library: libraryData(payload, catalog) }
}
