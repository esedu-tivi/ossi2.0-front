// A user's profile as others see it: the name and who they are, a teacher's phone number (a
// tel: link, which calls on a phone), contact details and booking link, a student's GitHub, a
// home page, and the free text. Web links open in a new tab.
import type { ReactNode } from 'react';
import { CalendarClock, Github, Globe, Info, Mail, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import RichText from '@/components/common/RichText';
import { cn } from '@/lib/utils';
import { hasProfileContent, profileSubtitle, shortUrl, telHref, type UserProfile } from './profile-types';

const isWebLink = (href: string) => /^https?:/.test(href);

const LinkRow = ({ icon, label, href, children }: { icon: ReactNode; label: string; href: string; children: ReactNode }) => (
  <li className="flex min-w-0 items-center gap-2">
    <span className="text-muted-foreground [&_svg]:size-4" aria-hidden>{icon}</span>
    <span className="sr-only">{label}: </span>
    <a href={href} {...(isWebLink(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="truncate text-primary underline-offset-4 hover:underline">{children}</a>
  </li>
);

interface ProfileCardProps {
  profile: UserProfile;
  /** Without the free text, e.g. in a list; `footer` can then link to the whole profile. */
  compact?: boolean;
  footer?: ReactNode;
  className?: string;
}

export default function ProfileCard({ profile, compact = false, footer, className }: ProfileCardProps) {
  const name = `${profile.firstName} ${profile.lastName}`;
  return (
    <article aria-label={name} className={cn('space-y-3 rounded-lg border bg-card p-4', className)}>
      <header>
        <h2 className="text-lg font-semibold leading-tight">{name}</h2>
        <p className="text-sm text-muted-foreground">{profileSubtitle(profile)}</p>
      </header>

      {profile.bookingUrl && (
        <Button asChild size="sm">
          <a href={profile.bookingUrl} target="_blank" rel="noopener noreferrer"><CalendarClock /> Varaa aika</a>
        </Button>
      )}

      <ul className="space-y-1.5 text-sm">
        {profile.phone && <LinkRow icon={<Phone />} label="Puhelin" href={telHref(profile.phone)}>{profile.phone}</LinkRow>}
        {profile.email && <LinkRow icon={<Mail />} label="Sähköposti" href={`mailto:${profile.email}`}>{profile.email}</LinkRow>}
        {profile.githubUrl && <LinkRow icon={<Github />} label="GitHub" href={profile.githubUrl}>{shortUrl(profile.githubUrl)}</LinkRow>}
        {profile.websiteUrl && <LinkRow icon={<Globe />} label="Kotisivu" href={profile.websiteUrl}>{shortUrl(profile.websiteUrl)}</LinkRow>}
      </ul>

      {profile.contactInfo && (
        <div className="flex gap-2 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <p className="whitespace-pre-line"><span className="sr-only">Yhteystiedot: </span>{profile.contactInfo}</p>
        </div>
      )}

      {!compact && profile.about && <RichText text={profile.about} className="border-t pt-3 text-sm" />}
      {!hasProfileContent(profile) && <p className="text-sm text-muted-foreground">Profiilia ei ole vielä täytetty.</p>}
      {footer}
    </article>
  );
}
