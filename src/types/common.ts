export type Nullable<T> = T | null

export type AsyncStatus = 'idle' | 'loading' | 'success' | 'error'

export interface AsyncState<T> {
  data: T | null
  status: AsyncStatus
  error: AppErrorShape | null
}

export interface AppErrorShape {
  code: string
  message: string
  details?: string
  statusCode?: number
}

export interface PaginationParams {
  page: number
  pageSize: number
}

export interface SortConfig<TKey extends string = string> {
  key: TKey
  direction: 'asc' | 'desc'
}

export interface SelectOption<TValue extends string = string> {
  label: string
  value: TValue
  description?: string
  disabled?: boolean
}
