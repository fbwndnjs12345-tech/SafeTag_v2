
import { useLocation } from "wouter"
import { Bell, Search, Menu, Tag } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { useAuth } from "@/hooks/use-auth"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ThemeToggle } from "@/components/layout/theme-toggle"

interface TopNavProps {
  title?: string
}

export function TopNav({ title }: TopNavProps) {
  const { user, signOut } = useAuth()
  const [, navigate] = useLocation()
  const displayName = (user?.user_metadata?.full_name as string | undefined) ?? user?.email ?? "사용자"

  const handleSignOut = async () => {
    await signOut()
    navigate("/landing")
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-card/80 backdrop-blur-md px-4 md:px-6">
      {/* Mobile logo */}
      <div className="flex items-center gap-3 md:hidden">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary">
          <Tag className="h-4 w-4 text-white" />
        </div>
        <span className="text-lg font-bold">SafeTag</span>
      </div>

      {/* Desktop title */}
      {title && (
        <h1 className="hidden md:block text-lg font-bold text-foreground">{title}</h1>
      )}

      {/* Right side actions */}
      <div className="flex items-center gap-2 ml-auto">
        <ThemeToggle />

        <Button variant="ghost" size="icon" className="relative rounded-xl" aria-label="알림">
          <Bell className="h-5 w-5" />
          <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-destructive border-2 border-background" />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="rounded-xl">
              <Avatar className="h-8 w-8">
                <AvatarFallback>{displayName.slice(0, 2)}</AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel>
              <p className="font-semibold text-sm">{displayName}</p>
              <p className="text-xs text-muted-foreground font-normal">{user?.email}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate("/dashboard")}>대시보드</DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/dashboard/settings")}>설정</DropdownMenuItem>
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
  )
}
