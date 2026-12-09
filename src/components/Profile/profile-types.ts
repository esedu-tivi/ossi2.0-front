// A user's profile as the API gives it (see graphql/Profile.ts).

export interface UserProfile {
  userId: string;
  firstName: string;
  lastName: string;
  email: string | null;
  scope: 'STUDENT' | 'TEACHER' | string;
  teacherRole: string | null;
  groupName: string | null;
  ownGroup?: boolean | null;
  about: string | null;
  contactInfo: string | null;
  phone: string | null;
  bookingUrl: string | null;
  githubUrl: string | null;
  websiteUrl: string | null;
  updatedAt: string | null;
}

export type ProfileResponse = { success: boolean; status?: number; message: string | null; profile: UserProfile | null } | null | undefined;

export const ROLE_TEXT: Record<string, string> = { ADMIN: 'Opettaja', TEACHER: 'Opettaja', COUNSELOR: 'Opinto-ohjaaja' };

/** Who the user is, under the name: a teacher's role or a student's group. */
export const profileSubtitle = (profile: UserProfile) => profile.scope === 'TEACHER'
  ? ROLE_TEXT[profile.teacherRole ?? ''] ?? 'Henkilökunta'
  : ['Opiskelija', profile.groupName].filter(Boolean).join(', ');

/** An address without https:// and a trailing slash, for showing. */
export const shortUrl = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

/** Whether the profile has anything written in it. */
export const hasProfileContent = (profile: UserProfile) =>
  Boolean(profile.about || profile.contactInfo || profile.phone || profile.bookingUrl || profile.githubUrl || profile.websiteUrl);

/**
 * A tel: link for a phone number as written: only "+" and digits, and the "(0)" of e.g.
 * "+358 (0)40 123 4567" left out, so that a phone dials it.
 */
export const telHref = (phone: string) => `tel:${phone.replace(/\(0\)/g, '').replace(/[^\d+]/g, '')}`;
