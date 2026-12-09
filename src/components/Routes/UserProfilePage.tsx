// Another user's profile (/profiles/:userId): a teacher's for everyone, a student's for teachers.
import { useQuery } from '@apollo/client';
import { useParams } from 'react-router-dom';
import BackButton from '@/components/common/back-button';
import ProfileCard from '@/components/Profile/ProfileCard';
import { GET_PROFILE } from '@/graphql/Profile';
import type { ProfileResponse } from '@/components/Profile/profile-types';

export default function UserProfilePage() {
  const { userId } = useParams();
  const { data, loading, error } = useQuery<{ profile: ProfileResponse }>(GET_PROFILE, { variables: { userId }, fetchPolicy: 'cache-and-network' });
  const profile = data?.profile?.profile;

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <BackButton />
      {error && <p className="text-destructive">Profiilin haku epäonnistui: {error.message}</p>}
      {!error && !profile && <p className="text-muted-foreground">{loading ? 'Haetaan profiilia...' : data?.profile?.message ?? 'Profiilia ei löytynyt.'}</p>}
      {profile && <ProfileCard profile={profile} />}
    </div>
  );
}
