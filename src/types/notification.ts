export type NotificationVariant = 'info' | 'success' | 'warning' | 'error'

export interface NotificationItem {
  id: string
  title: string
  description?: string
  variant: NotificationVariant
  durationMs?: number
  createdAt: number
}

export type CreateNotificationInput = Omit<NotificationItem, 'id' | 'createdAt'>
