export const dataKey = 'ritm.data.v1'

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

export function readData() {
  const saved = read(dataKey, null)
  if (saved) return saved
  return {
    library: read('ritm.library.v2', { custom: [], fav: [], plan: [] }),
    workouts: read('ritm.workouts.v1', { programs: [], active: null, history: [] }),
  }
}
