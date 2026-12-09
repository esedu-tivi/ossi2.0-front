// The teachers for a student (/studentdashboard/teachers): their profiles with contact details
// and booking links, the teachers of the student's group first.
import { useState } from 'react';
import { useQuery } from '@apollo/client';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import ProfileCard from '@/components/Profile/ProfileCard';
import { GET_TEACHER_PROFILES } from '@/graphql/Profile';
import { matchesSearch } from '@/components/LegacyOssi/legacy-search';
import type { UserProfile } from '@/components/Profile/profile-types';

interface TeacherProfilesData {
  teacherProfiles: { success: boolean; message: string | null; profiles: UserProfile[] | null } | null;
}

const Cards = ({ profiles }: { profiles: UserProfile[] }) => (
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {profiles.map(profile => (
      <ProfileCard
        key={profile.userId}
        profile={profile}
        compact
        footer={profile.about ? <Link to={`/profiles/${profile.userId}`} className="text-sm text-primary underline-offset-4 hover:underline">Näytä koko profiili</Link> : undefined}
      />
    ))}
  </div>
);

export default function StudentTeachers() {
  const [search, setSearch] = useState('');
  const { data, loading, error } = useQuery<TeacherProfilesData>(GET_TEACHER_PROFILES, { fetchPolicy: 'cache-and-network' });

  if (error) return <p className="p-4 text-destructive">Opettajien haku epäonnistui: {error.message}</p>;
  if (loading && !data) return <p className="p-4 text-muted-foreground">Haetaan opettajia...</p>;

  const shown = (data?.teacherProfiles?.profiles ?? []).filter(profile =>
    matchesSearch(search, profile.firstName, profile.lastName, profile.contactInfo, profile.about?.replace(/<[^>]*>/g, ' ')));
  const own = shown.filter(profile => profile.ownGroup);
  const others = shown.filter(profile => !profile.ownGroup);

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-2">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Opettajat</h1>
        <p className="text-sm text-muted-foreground">Opettajien yhteystiedot ja ajanvaraukset.</p>
      </div>
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Hae opettajaa" aria-label="Hae opettajaa" className="pl-9" />
      </div>
      {shown.length === 0 && <p className="text-muted-foreground">{search ? 'Ei hakutuloksia.' : 'Opettajia ei löytynyt.'}</p>}
      {own.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Ryhmäsi opettajat</h2>
          <Cards profiles={own} />
        </section>
      )}
      {others.length > 0 && (
        <section className="space-y-2">
          {own.length > 0 && <h2 className="font-semibold">Muut opettajat</h2>}
          <Cards profiles={others} />
        </section>
      )}
    </div>
  );
}
