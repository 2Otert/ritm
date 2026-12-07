export const format = value => new Intl.NumberFormat('ru', { maximumFractionDigits: 2 }).format(value)

export function dateKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(value => String(value).padStart(2, '0')).join('-')
}

export function addDays(date, count) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + count)
}

export function weekStart(date) {
  return addDays(date, -((date.getDay() + 6) % 7))
}

export function exerciseHistory(entries) {
  const exercises = new Map()
  for (const entry of [...entries].sort((a, b) => a.end - b.end)) {
    for (const exercise of entry.items) {
      // Разминка остаётся в истории занятия, но не влияет на графики и рекорды.
      const sets = exercise.sets
        .filter(set => set.done && set.type !== 'warmup')
        .map(set => ({ weight: Number(set.weight), reps: Number(set.reps), end: entry.end }))
        .filter(set => Number.isFinite(set.weight) && set.weight >= 0 && Number.isInteger(set.reps) && set.reps > 0)
      if (!sets.length) continue

      if (!exercises.has(exercise.id)) exercises.set(exercise.id, { id: exercise.id, sessions: [] })
      const result = exercises.get(exercise.id)
      result.name = exercise.name
      result.sessions.push({
        id: entry.id,
        end: entry.end,
        sets,
        weight: Math.max(...sets.map(set => set.weight)),
        volume: sets.reduce((sum, set) => sum + set.weight * set.reps, 0),
        reps: sets.reduce((sum, set) => sum + set.reps, 0),
      })
    }
  }
  return [...exercises.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'))
}

export function records(sessions) {
  const sets = sessions.flatMap(session => session.sets)
  function best(compare) {
    return sets.reduce((winner, set) => !winner || compare(set, winner) > 0 ? set : winner, null)
  }
  const heaviest = best((a, b) => a.weight - b.weight || a.reps - b.reps)
  return [heaviest?.weight > 0 ? heaviest : null, best((a, b) => a.reps - b.reps || a.weight - b.weight)]
}

export function streak(entries, today) {
  const logged = new Set(entries.map(entry => dateKey(new Date(entry.end))))
  let date = logged.has(dateKey(today)) ? today : addDays(today, -1)
  let count = 0
  while (logged.has(dateKey(date))) {
    count++
    date = addDays(date, -1)
  }
  return count
}

export function weekPlan(programs, entries, monday) {
  const end = addDays(monday, 7)
  const weekEntries = entries.filter(entry => entry.end >= +monday && entry.end < +end)
  return programs.filter(program => program.day > 0).sort((a, b) => a.day - b.day).map(program => {
    const uniqueName = programs.filter(other => other.name === program.name).length === 1
    const completed = weekEntries.some(entry => entry.programId === program.id ||
      (entry.programId === undefined && uniqueName && entry.name === program.name))
    return { ...program, completed }
  })
}
