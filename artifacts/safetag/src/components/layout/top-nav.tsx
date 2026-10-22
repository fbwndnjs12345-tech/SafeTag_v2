import { useLocation } from "wouter"
import { useQueryClient } from "@tanstack/react-query"
import { Bell, Check, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useAuth } from "@/hooks/use-auth"
import { useNotifications } from "@/hooks/use-notifications"
import {
  markAllNotificationsAsRead,
  markNotificationAsRead,
  type Notification,
} from "@/lib/notifications"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { getUserDisplayName } from "@/lib/user-display"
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
  const {
    data: notifications = [],
    isLoading: isNotificationsLoading,
    isError: notificationsError,
    refetch: refetchNotifications,
  } = useNotifications()

  const displayName = getUserDisplayName(user)
  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined
  const unreadCount = notifications.filter((notification) => !notification.read).length

  const updateNotificationCache = (
    updater: (notification: Notification) => Notification,
  ) => {
    queryClient.setQueryData<Notification[]>(
      ["notifications", user?.id],
      (current = []) => current.map(updater),
    )
  }

  const handleMarkAsRead = async (id: string) => {
    const notification = notifications.find((item) => item.id === id)
    if (!notification || notification.read) return

    updateNotificationCache((item) =>
      item.id === id ? { ...item, read: true } : item,
    )

    try {
      await markNotificationAsRead(id)
    } catch {
      updateNotificationCache((item) =>
        item.id === id ? { ...item, read: false } : item,
      )
    }
  }

  const handleNotificationClick = async (notification: Notification) => {
    await handleMarkAsRead(notification.id)

    if (notification.actionUrl) {
      navigate(notification.actionUrl)
    } else if (notification.type === "scan") {
      navigate("/dashboard/activity")
    } else if (notification.type === "message") {
      navigate("/dashboard/messages")
    } else if (
      ["share_request", "share_accepted", "share_rejected"].includes(
        notification.type,
      )
    ) {
      navigate("/dashboard/transfers")
    }
  }

  const handleMarkAllAsRead = async () => {
    if (!unreadCount) return

    const previous = notifications
    queryClient.setQueryData<Notification[]>(
      ["notifications", user?.id],
      (current = []) =>
        current.map((notification) => ({ ...notification, read: true })),
    )

    try {
      await markAllNotificationsAsRead()
    } catch {
      queryClient.setQueryData(["notifications", user?.id], previous)
    }
  }

  const handleSignOut = async () => {
    await signOut()
    navigate("/landing")
  }

  const notificationContent = (
    <PopoverContent
      align="end"
      sideOffset={8}
      className="w-[calc(100vw-1.5rem)] max-w-sm p-0"
    >
      <div className="border-b border-border px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="whitespace-nowrap text-sm font-semibold">알림</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              내 물건과 관련된 알림입니다.
            </p>
          </div>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 shrink-0 gap-1 px-2 text-xs text-primary"
              onClick={handleMarkAllAsRead}
            >
              <Check className="h-3.5 w-3.5" />
              모두 읽음
            </Button>
          )}
        </div>
        {unreadCount > 0 && (
          <p className="mt-1 whitespace-nowrap text-xs font-medium text-primary">
            읽지 않음 {unreadCount}
          </p>
        )}
      </div>

      <div className="max-h-[min(60vh,420px)] overflow-y-auto">
        {isNotificationsLoading ? (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">
            알림을 불러오는 중...
          </div>
        ) : notificationsError ? (
          <div className="px-4 py-8 text-center">
            <p className="text-sm font-medium">알림을 불러오지 못했습니다.</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">연결 상태를 확인한 뒤 다시 시도해주세요.</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void refetchNotifications()}>
              다시 불러오기
            </Button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-muted">
              <Bell className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="mt-3 text-sm font-medium">새로운 알림이 없습니다.</p>
            <p className="mt-1 text-xs text-muted-foreground">
              QR 스캔 등의 활동이 생기면 여기에 표시됩니다.
            </p>
          </div>
        ) : (
          notifications.map((notification) => (
            <button
              key={notification.id}
              type="button"
              onClick={() => void handleNotificationClick(notification)}
              className={`flex w-full items-start gap-3 border-b border-border px-4 py-3 text-left last:border-b-0 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${!notification.read ? "bg-primary/5" : ""}`}
            >
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Bell className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{notification.title}</p>
                {notification.body && (
                  <p className="mt-0.5 break-words text-xs leading-relaxed text-muted-foreground">
                    {notification.body}
                  </p>
                )}
                <div className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3 shrink-0" />
                  <span className="whitespace-nowrap">
                    {formatNotificationDate(notification.createdAt)}
                  </span>
                </div>
              </div>
              {!notification.read && (
                <span
                  className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary"
                  aria-label="읽지 않음"
                />
              )}
            </button>
          ))
        )}
      </div>
    </PopoverContent>
  )

  return (
    <>
      <header className="dashboard-mobile-topbar inset-x-0 top-0 z-[9999] flex h-16 min-h-16 w-full shrink-0 items-center justify-between border-b border-border/70 bg-background/95 px-3 shadow-[0_1px_8px_rgba(15,23,42,0.04)] backdrop-blur-md md:hidden">
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="flex shrink-0 items-center gap-2 rounded-xl px-1 py-1"
          aria-label="SafeTag 대시보드"
        >
          <SafeTagLogo imageClassName="dashboard-mobile-logo h-8 w-8 rounded-lg bg-background p-1 shadow-sm" />
          <span className="text-lg font-bold tracking-tight text-foreground">SafeTag</span>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative h-10 w-10 rounded-[10px]"
                aria-label="알림"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-background bg-destructive px-1 text-[9px] font-bold text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            {notificationContent}
          </Popover>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-10 w-10 rounded-[10px]"
              >
                <Avatar className="h-8 w-8">
                  <AvatarImage src={avatarUrl} />
                  <AvatarFallback>{displayName.slice(0, 2)}</AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>
                <p className="truncate text-sm font-semibold">{displayName}</p>
                <p className="truncate text-xs font-normal text-muted-foreground">
                  {user?.email}
                </p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate("/dashboard")}>
                대시보드
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate("/dashboard/settings")}>
                설정
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleSignOut}
                className="text-destructive focus:text-destructive"
              >
                로그아웃
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <header className="hidden md:flex dashboard-topbar sticky top-0 z-[100] h-16 min-h-16 w-full shrink-0 items-center justify-between border-b border-border/70 bg-background/95 px-6 shadow-[0_1px_8px_rgba(15,23,42,0.04)] backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-5">
          {title && (
            <h1 className="min-w-0 truncate text-base font-bold text-foreground md:text-lg">
              {title}
            </h1>
          )}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1 md:gap-2">
          <ThemeToggle className="hidden md:inline-flex" />
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative h-10 w-10 rounded-[10px]"
                aria-label="알림"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-background bg-destructive px-1 text-[9px] font-bold text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            {notificationContent}
          </Popover>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-10 w-10 rounded-[10px]"
              >
                <Avatar className="h-8 w-8">
                  <AvatarImage src={avatarUrl} />
                  <AvatarFallback>{displayName.slice(0, 2)}</AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel className="min-w-0">
                <p className="truncate text-sm font-semibold">{displayName}</p>
                <p className="truncate text-xs font-normal text-muted-foreground">
                  {user?.email}
                </p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate("/dashboard")}>
                대시보드
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate("/dashboard/settings")}>
                설정
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleSignOut}
                className="text-destructive focus:text-destructive"
              >
                로그아웃
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
    </>
  )
}
