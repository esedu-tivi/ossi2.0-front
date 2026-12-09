import { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { useLogout } from '@/hooks/useLogout';
import { ROLE_LABEL, useTeacherRole } from '@/hooks/useTeacherRole';
import { Bell, LogOut, RefreshCw, Settings, UserRound } from 'lucide-react';
import AuthContext, { useAuth } from '@/utils/auth-context';
import { GET_UNREAD_NOTIFICATION_COUNT } from '@/graphql/GetUnreadNotificationCount';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useProfilePhoto } from '@/hooks/useProfilePhoto';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { NotificationPanel } from './notification-panel';

function getInitials(email: string | undefined): string {
  if (!email) return '??';
  return email
    .split('@')[0]
    .split('.')
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function UserNav() {
  const { userEmail } = useAuth();
  const { switchRole, role } = useContext(AuthContext);
  const navigate = useNavigate();
  const [notificationPanelOpen, setNotificationPanelOpen] = useState(false);

  const { data: unreadData } = useQuery(GET_UNREAD_NOTIFICATION_COUNT);
  const unreadCount = unreadData?.unreadNotificationCount?.count || 0;

  const onLogOut = useLogout();
  const { role: teacherRole } = useTeacherRole();
  const photo = useProfilePhoto();

  return (
    <div className="flex items-center gap-1">
      {/* Notification bell */}
      <Button
        variant="ghost"
        size="icon"
        className="relative"
        onClick={() => setNotificationPanelOpen(true)}
        aria-label="Ilmoitukset"
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <Badge
            variant="destructive"
            className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center p-0 text-[10px]"
          >
            {unreadCount}
          </Badge>
        )}
      </Button>

      <NotificationPanel
        open={notificationPanelOpen}
        onClose={() => setNotificationPanelOpen(false)}
      />

      {/* User avatar with dropdown */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Käyttäjävalikko"
            className="relative ml-1 inline-flex h-8 w-8 items-center justify-center rounded-full ring-offset-background transition-shadow hover:ring-2 hover:ring-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Avatar>
              {/* The Microsoft 365 photo, as in Teams; the initials without one. */}
              {photo && <AvatarImage src={photo} alt="" />}
              <AvatarFallback>{getInitials(userEmail)}</AvatarFallback>
            </Avatar>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="bottom" className="w-56">
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium leading-none">{userEmail}</p>
              <p className="text-xs leading-none text-muted-foreground">
                {role === 'teacher' ? (teacherRole ? ROLE_LABEL[teacherRole] : 'Opettaja') : 'Opiskelija'}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => navigate('/profile')}>
            <UserRound className="mr-2 size-4" />
            Oma profiili
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              const newRole = role === 'student' ? 'teacher' : 'student';
              switchRole(newRole);
              navigate(newRole === 'teacher' ? '/teacherdashboard' : '/studentdashboard');
            }}
          >
            <RefreshCw className="mr-2 size-4" />
            Vaihda roolia
          </DropdownMenuItem>
          {role === 'teacher' && (
            <DropdownMenuItem onClick={() => navigate('/settings')}>
              <Settings className="mr-2 size-4" />
              Asetukset
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={onLogOut}>
            <LogOut className="mr-2 size-4" />
            Kirjaudu ulos
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
