// The student's profile on the teacher's student page: the links in one line, and the free
// text on the profile page. Nothing when the student has not written a profile.
import { useQuery } from '@apollo/client';
import { Link } from 'react-router-dom';
import { Github, Globe, UserRound } from 'lucide-react';
import { GET_PROFILE } from '@/graphql/Profile';
import { hasProfileContent, shortUrl, type ProfileResponse } from './profile-types';

export default function StudentProfileSummary({ studentId }: { studentId: string }) {
  const { data } = useQuery<{ profile: ProfileResponse }>(GET_PROFILE, { variables: { userId: studentId }, fetchPolicy: 'cache-and-network' });
  const profile = data?.profile?.profile;
  if (!profile || !hasProfileContent(profile)) return null;

  return (
    <div aria-label="Opiskelijan profiili" className="my-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border bg-muted/40 px-3 py-2 text-sm">
      {profile.githubUrl && (
        <a href={profile.githubUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-primary hover:underline">
          <Github className="size-4" aria-hidden /><span className="sr-only">GitHub: </span>{shortUrl(profile.githubUrl)}
        </a>
      )}
      {profile.websiteUrl && (
        <a href={profile.websiteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-primary hover:underline">
          <Globe className="size-4" aria-hidden /><span className="sr-only">Kotisivu: </span>{shortUrl(profile.websiteUrl)}
        </a>
      )}
      {profile.about && (
        <Link to={`/profiles/${studentId}`} className="inline-flex items-center gap-1.5 text-primary hover:underline">
          <UserRound className="size-4" aria-hidden />Näytä profiili
        </Link>
      )}
    </div>
  );
}
