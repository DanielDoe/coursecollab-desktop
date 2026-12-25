// Local renderer bytes only. Never put proxy responses or user data here.
export function createRendererCache<T extends { byteLength: number }>(
  read: (path: string) => Promise<T>,
  budget = 24 * 1024 * 1024,
) {
  const values = new Map<string, T>()
  const pending = new Map<string, Promise<T>>()
  let bytes = 0
  return {
    clear() {
      values.clear()
      pending.clear()
      bytes = 0
    },
    get(path: string) {
      const value = values.get(path)
      if (value) {
        values.delete(path)
        values.set(path, value)
        return Promise.resolve(value)
      }
      const existing = pending.get(path)
      if (existing) return existing
      const request = read(path).then(data => {
        if (pending.get(path) !== request || data.byteLength > budget) return data
        while (values.size >= 256 || bytes + data.byteLength > budget) {
          const oldest = values.keys().next().value!
          bytes -= values.get(oldest)!.byteLength
          values.delete(oldest)
        }
        values.set(path, data)
        bytes += data.byteLength
        return data
      }).finally(() => {
        if (pending.get(path) === request) pending.delete(path)
      })
      pending.set(path, request)
      return request
    },
  }
}
