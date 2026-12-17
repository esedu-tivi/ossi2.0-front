// The notification panel (issue #55). A teacher gets a notification of a return, a student
// of a review (accepted or returned for corrections) and of a change in a project. Each
// notification tells what it is about and opens it: a return its review page, a review the
// student's project. A teacher also sees the number of projects to review, including returns
// from before the teacher followed the group, project or tag. An admin is told of first logins:
// a new student opens the student's page, a new staff member the users page for approval.
// A student is told when the job supervisor comments on a workday of the internship diary.
// A teacher is told of the changes of the units, themes and projects they follow.
// An admin is told of new feedback; the sender, when it was handled (and of its GitHub issue).

import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Link } from 'react-router-dom';
import { ChevronRight, ClipboardCheck, ExternalLink, UserPlus } from 'lucide-react';
import { GET_NOTIFICATIONS } from '@/graphql/GetNotifications';
import { GET_UNREAD_NOTIFICATION_COUNT } from '@/graphql/GetUnreadNotificationCount';
import { MARK_NOTIFICATION_AS_READ } from '@/graphql/MarkNotificationAsRead';
import { GET_PROJECTS_TO_REVIEW } from '@/graphql/ProjectsToReview';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import RichText from '@/components/common/RichText';
import { useTeacherRole } from '@/hooks/useTeacherRole';
import { usePendingStaffCount } from '@/hooks/usePendingStaffCount';

interface RawNotification {
  __typename: 'ProjectReturnNotification' | 'ProjectStatusChangeNotification' | 'ProjectUpdateNotification' | 'NewUserNotification' | 'DiaryCommentNotification' | 'CurriculumUpdateNotification' | 'AdvisorAlertNotification' | 'FeedbackNotification';
  id: string;
  hasBeenRead: boolean;
  time: string;
  project?: { id: string; name: string | null } | null;
  userId?: string;
  scope?: string;
  name?: string;
  email?: string | null;
  groupName?: string | null;
  student?: { id: string; firstName: string; lastName: string; groupName: string | null } | null;
  status?: 'ACCEPTED' | 'REJECTED';
  message?: string | null;
  teacherComment?: string | null;
  updateMessage?: string | null;
  internshipId?: string;
  entryId?: string;
  entryDate?: string;
  supervisorName?: string;
  workplaceName?: string | null;
  partId?: string | null;
  unitId?: string | null;
  projectId?: string | null;
  studentId?: string;
  studentName?: string;
  alertKind?: 'INACTIVE' | 'HOKS_DUE' | 'DEMO_DEADLINE';
  days?: number;
  event?: 'NEW' | 'HANDLED';
  feedbackId?: string;
  feedbackKind?: string | null;
  issueUrl?: string | null;
}

interface Notification {
  id: string;
  title: string;
  summary: string;
  details: string;
  timestamp: string;
  hasBeenRead: boolean;
  teacherComment?: string | null;
  /** external: another site (a GitHub issue), opened in a new tab. */
  link?: { to: string; label: string; external?: boolean };
}

const toNotification = (n: RawNotification): Notification => {
  const project = n.project?.name ?? 'Projekti';
  const base = { id: n.id, timestamp: n.time, hasBeenRead: n.hasBeenRead };

  if (n.__typename === 'ProjectReturnNotification') {
    const student = n.student ? `${n.student.firstName} ${n.student.lastName}${n.student.groupName ? `, ${n.student.groupName}` : ''}` : 'Opiskelija';
    return {
      ...base,
      title: 'Uusi palautus',
      summary: `${project} – ${student}`,
      details: `${student} palautti projektin ${project} tarkistettavaksi.`,
      link: n.student && n.project ? { to: `/review/${n.student.id}/${n.project.id}`, label: 'Avaa tarkistus' } : undefined,
    };
  }
  if (n.__typename === 'NewUserNotification') {
    const student = n.scope === 'STUDENT';
    const who = `${n.name ?? ''}${student && n.groupName ? `, ${n.groupName}` : ''}`;
    return {
      ...base,
      title: student ? 'Uusi opiskelija' : 'Uusi henkilökunnan jäsen',
      summary: who,
      details: `${n.message ?? `${who} kirjautui ensimmäisen kerran.`}${n.email ? ` (${n.email})` : ''}`,
      link: student
        ? { to: `/teacherdashboard/students/${n.userId}`, label: 'Avaa opiskelijan sivu' }
        : { to: '/users', label: 'Avaa Käyttäjät' },
    };
  }
  if (n.__typename === 'DiaryCommentNotification') {
    const day = n.entryDate ? new Date(n.entryDate).toLocaleDateString('fi-FI') : '';
    return {
      ...base,
      title: 'Uusi kommentti työpäiväkirjaan',
      summary: [n.supervisorName, n.workplaceName].filter(Boolean).join(' – '),
      details: n.message || `Työpaikkaohjaaja kommentoi työpäivääsi ${day}.`,
      link: n.internshipId ? { to: `/studentdashboard/internships/${n.internshipId}`, label: 'Avaa työpäiväkirja' } : undefined,
    };
  }
  if (n.__typename === 'AdvisorAlertNotification') {
    const who = `${n.studentName ?? 'Opiskelija'}${n.groupName ? `, ${n.groupName}` : ''}`;
    return {
      ...base,
      title: n.alertKind === 'HOKS_DUE' ? 'HOKS-keskustelu on ajankohtainen'
        : n.alertKind === 'DEMO_DEADLINE' ? 'Näytön deadline lähestyy' : 'Ohjattava ei ole kirjautunut',
      summary: who,
      details: n.message ?? '',
      link: n.alertKind === 'DEMO_DEADLINE' ? { to: '/demos', label: 'Avaa näytöt' }
        : n.studentId ? { to: `/teacherdashboard/students/${n.studentId}`, label: 'Avaa opiskelijan sivu' } : undefined,
    };
  }
  if (n.__typename === 'FeedbackNotification') {
    if (n.event === 'NEW') {
      return {
        ...base,
        title: n.feedbackKind === 'BUG' ? 'Uusi bugiraportti' : 'Uusi palaute',
        summary: n.message ?? '',
        details: n.message ?? '',
        link: { to: '/feedback', label: 'Avaa palautteet' },
      };
    }
    return {
      ...base,
      title: n.issueUrl ? 'Palautteestasi tehtiin kehitystehtävä' : 'Palautteesi on käsitelty',
      summary: n.message ?? '',
      details: n.message ?? '',
      link: n.issueUrl ? { to: n.issueUrl, label: 'Avaa kehitystehtävä GitHubissa', external: true } : undefined,
    };
  }
  if (n.__typename === 'CurriculumUpdateNotification') {
    // The theme first, then the project; a unit's change opens the list of themes.
    const link = n.partId ? { to: `/qualificationunitparts/${n.partId}`, label: 'Avaa teema' }
      : n.projectId ? { to: `/teacherprojects/${n.projectId}`, label: 'Avaa projekti' }
        : { to: '/qualificationunitparts', label: 'Avaa teemat' };
    return {
      ...base,
      title: n.partId || n.projectId ? 'Muutos seuraamassasi teemassa' : 'Muutos seuraamassasi tutkinnonosassa',
      summary: n.message ?? '',
      details: n.message ?? '',
      link,
    };
  }
  if (n.__typename === 'ProjectStatusChangeNotification') {
    const accepted = n.status === 'ACCEPTED';
    return {
      ...base,
      title: accepted ? 'Projekti hyväksytty' : 'Palautettu korjattavaksi',
      summary: project,
      details: accepted
        ? `Opettaja hyväksyi projektisi ${project}.`
        : `Opettaja palautti projektisi ${project} korjattavaksi. Korjaa se palautteen mukaan ja palauta uudelleen.`,
      teacherComment: n.teacherComment,
      link: n.project ? { to: `/studentdashboard?project=${n.project.id}`, label: 'Avaa projekti' } : undefined,
    };
  }
  return {
    ...base,
    title: 'Projektia päivitetty',
    summary: project,
    details: n.updateMessage || `Projektin ${project} tietoja on päivitetty.`,
    link: n.project ? { to: `/studentdashboard?project=${n.project.id}`, label: 'Avaa projekti' } : undefined,
  };
};

interface NotificationPanelProps {
  open: boolean;
  onClose: () => void;
}

export function NotificationPanel({ open, onClose }: NotificationPanelProps) {
  const [selectedNotification, setSelectedNotification] = useState<Notification | null>(null);
  const { canReview } = useTeacherRole();
  const pendingStaff = usePendingStaffCount();

  const { data, refetch } = useQuery<{ notifications: { notifications: RawNotification[] | null } | null }>(GET_NOTIFICATIONS);
  const { refetch: refetchUnread } = useQuery(GET_UNREAD_NOTIFICATION_COUNT);
  const { data: reviewData } = useQuery<{ projectsToReview: { projects: unknown[] | null } | null }>(GET_PROJECTS_TO_REVIEW, {
    skip: !open || !canReview,
    fetchPolicy: 'cache-and-network',
  });
  const [markNotificationAsRead] = useMutation(MARK_NOTIFICATION_AS_READ);

  const notifications = (data?.notifications?.notifications ?? [])
    .map(toNotification)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  const toReview = reviewData?.projectsToReview?.projects?.length ?? 0;

  const handleNotificationClick = async (notif: Notification) => {
    setSelectedNotification(notif);
    if (!notif.hasBeenRead) {
      try {
        await markNotificationAsRead({ variables: { markNotificationAsReadId2: notif.id } });
        await refetch();
        await refetchUnread();
      } catch (err) {
        console.error('Failed to mark as read:', err);
      }
    }
  };

  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <SheetContent side="right" className="w-full p-0 sm:max-w-4xl" showCloseButton>
        <SheetHeader className="sr-only">
          <SheetTitle>Ilmoitukset</SheetTitle>
          <SheetDescription>Ilmoituslista</SheetDescription>
        </SheetHeader>
        <div className="flex h-full flex-col sm:flex-row">
          {/* Notification list */}
          <div className="max-h-[50vh] shrink-0 overflow-y-auto border-b sm:max-h-none sm:w-80 sm:border-b-0 sm:border-r">
            <div className="border-b bg-muted p-4 text-center">
              <h2 className="text-lg font-semibold text-foreground">Ilmoitukset</h2>
            </div>
            {pendingStaff > 0 && (
              <Link
                to="/users"
                onClick={onClose}
                className="flex items-center gap-2 border-b bg-amber-50 p-3 text-sm font-medium text-amber-950 transition-colors hover:bg-amber-100"
              >
                <UserPlus className="size-4 shrink-0" />
                <span className="flex-1">Odottaa hyväksyntää ({pendingStaff})</span>
                <ChevronRight className="size-4 shrink-0" />
              </Link>
            )}
            {canReview && toReview > 0 && (
              <Link
                to="/teacherdashboard"
                onClick={onClose}
                className="flex items-center gap-2 border-b bg-amber-50 p-3 text-sm font-medium text-amber-950 transition-colors hover:bg-amber-100"
              >
                <ClipboardCheck className="size-4 shrink-0" />
                <span className="flex-1">Tarkistettavat palautukset ({toReview})</span>
                <ChevronRight className="size-4 shrink-0" />
              </Link>
            )}
            {notifications.length === 0 && <p className="p-4 text-sm text-muted-foreground">Ei ilmoituksia.</p>}
            <div className="divide-y">
              {notifications.map((notif) => (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => handleNotificationClick(notif)}
                  className={cn(
                    'flex w-full flex-col gap-1 p-3 text-left transition-colors hover:bg-accent',
                    selectedNotification?.id === notif.id && 'border-l-4 border-l-primary bg-accent',
                    !notif.hasBeenRead && 'bg-blue-50 dark:bg-blue-950/20'
                  )}
                >
                  <span className="text-xs text-muted-foreground">
                    {new Date(notif.timestamp).toLocaleString('fi-FI')}
                  </span>
                  <span
                    className={cn(
                      'flex items-center gap-2 truncate text-sm',
                      !notif.hasBeenRead ? 'font-bold text-primary' : 'font-medium'
                    )}
                  >
                    {!notif.hasBeenRead && (
                      <span className="inline-block size-2.5 shrink-0 rounded-full border-2 border-black bg-red-500" aria-label="Lukematon" />
                    )}
                    {notif.title}
                  </span>
                  <span className="truncate text-sm text-muted-foreground">{notif.summary}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Notification details */}
          <div className="flex-1 overflow-y-auto p-6">
            {selectedNotification ? (
              <>
                <p className="mb-4 border-b pb-2 text-sm text-muted-foreground">
                  {new Date(selectedNotification.timestamp).toLocaleString('fi-FI')}
                </p>
                <h3 className="text-lg font-semibold">{selectedNotification.title}</h3>
                <p className="mt-1 font-medium">{selectedNotification.summary}</p>
                <p className="mt-4 text-sm">{selectedNotification.details}</p>
                {selectedNotification.teacherComment && (
                  <div className="mt-4">
                    <h4 className="font-semibold">Opettajan palaute</h4>
                    <RichText className="mt-1 text-sm" text={selectedNotification.teacherComment} />
                  </div>
                )}
                {selectedNotification.link?.external && (
                  <a
                    href={selectedNotification.link.to}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6 inline-flex items-center gap-1 rounded-md border bg-muted/50 p-3 text-sm font-medium text-primary hover:underline"
                  >
                    {selectedNotification.link.label}
                    <ExternalLink className="size-4" />
                  </a>
                )}
                {selectedNotification.link && !selectedNotification.link.external && (
                  <Link
                    to={selectedNotification.link.to}
                    onClick={onClose}
                    className="mt-6 inline-flex items-center gap-1 rounded-md border bg-muted/50 p-3 text-sm font-medium text-primary hover:underline"
                  >
                    {selectedNotification.link.label}
                    <ExternalLink className="size-4" />
                  </Link>
                )}
              </>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">Valitse ilmoitus nähdäksesi lisätiedot</p>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
