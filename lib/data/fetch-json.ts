export class QueryFetchError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = "QueryFetchError"
    this.status = status
  }
}

export async function readJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => {
    if (res.ok && res.status !== 204 && res.status !== 205) {
      throw new QueryFetchError("Expected a JSON response", res.status)
    }
    return {}
  })) as T & { error?: string }
  if (!res.ok) {
    throw new QueryFetchError(
      typeof data?.error === "string" ? data.error : `Request failed (${res.status})`,
      res.status,
    )
  }
  return data
}
