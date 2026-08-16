import { useLocation } from "wouter"
import { useQueryClient } from "@tanstack/react-query"
import { Bell, Check, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useAuth } from "@/hooks/use-auth"
import { useNotifications } from "@/hooks/use-notifications"
import { markAllNotificationsAsRead, markNotificationAsRead, type Notification } from "@/lib/notifications"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

interface TopNavProps {
  title?: string
}

function formatNotificationDate(dateStr: string) {
  const date = new Date(dateStr)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)

  if (minutes < 1) return "방금 전"
  if (minutes < 60) return `${minutes}분 전`
  if (hours < 24) return `${hours}시간 전`
  if (days < 7) return `${days}일 전`
  return date.toLocaleDateString("ko-KR", { month: "short", day: "numeric" })
}

export function TopNav({ title }: TopNavProps) {
  const { user, signOut } = useAuth()
  const [, navigate] = useLocation()
  const queryClient = useQueryClient()
  const { data: notifications = [], isLoading: isNotificationsLoading } = useNotifications()
  const displayName = (user?.user_metadata?.full_name as string | undefined) ?? user?.email ?? "사용자"
  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined
  const unreadCount = notifications.filter((notification) => !notification.read).length

  const updateNotificationCache = (updater: (notification: Notification) => Notification) => {
    queryClient.setQueryData<Notification[]>(["notifications", user?.id], (current = []) =>
      current.map((notification) => updater(notification)),
    )
  }

  const handleMarkAsRead = async (notificationId: string) => {
    const notification = notifications.find((item) => item.id === notificationId)
    if (!notification || notification.read) return

    updateNotificationCache((item) => item.id === notificationId ? { ...item, read: true } : item)
    try {
      await markNotificationAsRead(notificationId)
    } catch {
      updateNotificationCache((item) => item.id === notificationId ? { ...item, read: false } : item)
    }
  }

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return

    const previous = notifications
    queryClient.setQueryData<Notification[]>(["notifications", user?.id], (current = []) =>
      current.map((notification) => ({ ...notification, read: true })),
    )

    try {
      await markAllNotificationsAsRead()
    } catch {
      queryClient.setQueryData<Notification[]>(["notifications", user?.id], previous)
    }
  }

  const handleSignOut = async () => {
    await signOut()
    navigate("/landing")
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-card/80 backdrop-blur-md px-4 md:px-6">
      <div className="flex items-center gap-3 md:hidden min-w-0">
        <SafeTagLogo className="h-8 w-8 rounded-xl bg-background p-1 shadow-sm shrink-0" />
        <span className="text-lg font-bold truncate">SafeTag</span>
      </div>

      {title && <h1 className="hidden md:block min-w-0 truncate text-lg font-bold text-foreground">{title}</h1>}

      <div className="flex items-center gap-2 ml-auto shrink-0">
        <ThemeToggle />

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className="relative rounded-xl" aria-label="알림">
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-white border-2 border-background">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" sideOffset={8} className="w-[calc(100vw-2rem)] max-w-sm p-0">
            <div className="border-b border-border px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold whitespace-nowrap">알림</p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">내 물건과 관련된 알림입니다.</p>
                </div>
                {unreadCount > 0 && (
                  <Button variant="ghost" size="sm" className="h-7 shrink-0 gap-1 px-2 text-xs text-primary" onClick={handleMarkAllAsRead}>
                    <Check className="h-3.5 w-3.5" />
                    모두 읽음
                  </Button>
                )}
              </div>
              {unreadCount > 0 && (
                <p className="mt-1 text-xs font-medium text-primary whitespace-nowrap">읽지 않음 {unreadCount}</p>
              )}
            </div>

            <div className="max-h-[min(60vh,420px)] overflow-y-auto">
              {isNotificationsLoading ? (
                <div className="px-4 py-8 text-center text-sm text-muted-foreground">알림을 불러오는 중...</div>
              ) : notifications.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-muted">
                    <Bell className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <p className="mt-3 text-sm font-medium">새로운 알림이 없습니다.</p>
                  <p className="mt-1 text-xs text-muted-foreground">QR 스캔 등의 활동이 생기면 여기에 표시됩니다.</p>
                </div>
              ) : (
                notifications.map((notification) => (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => void handleMarkAsRead(notification.id)}
                    className={`flex w-full items-start gap-3 border-b border-border px-4 py-3 text-left last:border-b-0 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${!notification.read ? "bg-primary/5" : ""}`}
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Bell className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{notification.title}</p>
                      {notification.body && (
                        <p className="mt-0.5 break-words text-xs leading-relaxed text-muted-foreground">{notification.body}</p>
                      )}
                      <div className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Clock className="h-3 w-3 shrink-0" />
                        <span className="whitespace-nowrap">{formatNotificationDate(notification.createdAt)}</span>
                      </div>
                    </div>
                    {!notification.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="읽지 않음" />}
                  </button>
                ))
              )}
            </div>
          </PopoverContent>
        </Popover>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="rounded-xl">
              <Avatar className="h-8 w-8">
                <AvatarImage src={avatarUrl} />
                <AvatarFallback>{displayName.slice(0, 2)}</AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel className="min-w-0">
              <p className="truncate font-semibold text-sm">{displayName}</p>
              <p className="truncate text-xs text-muted-foreground font-normal">{user?.email}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate("/dashboard")}>대시보드</DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/dashboard/settings")}>설정</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut} className="text-destructive focus:text-destructive">로그아웃</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
