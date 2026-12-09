// The user's own profile (/profile): a teacher writes their phone number, contact details, a booking link,
// a home page and free text; a student their GitHub, a home page and free text. Beside the
// form is the profile as others see it. A teacher's profile is seen by all users, a student's
// by the teachers.
import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import PlateEditor from '@/components/common/plate-editor';
import { useAlerts } from '@/context/use-alerts';
import { GET_MY_ID } from '@/graphql/TeacherSettings';
import { GET_PROFILE, UPDATE_PROFILE } from '@/graphql/Profile';
import ProfileCard from '@/components/Profile/ProfileCard';
import type { ProfileResponse, UserProfile } from '@/components/Profile/profile-types';

type Field = 'phone' | 'contactInfo' | 'bookingUrl' | 'githubUrl' | 'websiteUrl' | 'about';
type Form = Record<Field, string>;

interface FieldSpec {
  field: Exclude<Field, 'about'>;
  label: string;
  hint: string;
  placeholder?: string;
  multiline?: boolean;
  type?: 'tel';
  maxLength?: number;
}

const TEACHER_FIELDS: FieldSpec[] = [
  { field: 'phone', label: 'Puhelinnumero', hint: 'Näkyy profiilissa linkkinä, jolla puhelimella voi soittaa suoraan.', placeholder: '040 123 4567', type: 'tel', maxLength: 30 },
  { field: 'contactInfo', label: 'Muut yhteystiedot', hint: 'Esimerkiksi työhuone ja milloin sinut tavoittaa.', multiline: true },
  { field: 'bookingUrl', label: 'Ajanvarauslinkki', hint: 'Esimerkiksi Outlookin ajanvaraussivu. Opiskelijat näkevät Varaa aika -painikkeen.', placeholder: 'https://' },
  { field: 'websiteUrl', label: 'Kotisivu', hint: 'Oma tai opetuksesi sivu.', placeholder: 'https://' },
];

const STUDENT_FIELDS: FieldSpec[] = [
  { field: 'githubUrl', label: 'GitHub', hint: 'GitHub-käyttäjänimesi tai -osoitteesi.', placeholder: 'käyttäjänimi tai https://github.com/...' },
  { field: 'websiteUrl', label: 'Kotisivu', hint: 'Esimerkiksi portfoliosi tai omat www-sivusi.', placeholder: 'https://' },
];

const toForm = (profile: UserProfile): Form => ({
  phone: profile.phone ?? '',
  contactInfo: profile.contactInfo ?? '',
  bookingUrl: profile.bookingUrl ?? '',
  githubUrl: profile.githubUrl ?? '',
  websiteUrl: profile.websiteUrl ?? '',
  about: profile.about ?? '',
});

function ProfileForm({ profile }: { profile: UserProfile }) {
  const { addAlert } = useAlerts();
  const [form, setForm] = useState<Form>(() => toForm(profile));
  const [error, setError] = useState<string | null>(null);
  const [updateProfile, { loading: saving }] = useMutation<{ updateProfile: ProfileResponse }>(UPDATE_PROFILE, {
    refetchQueries: [GET_PROFILE], awaitRefetchQueries: true,
  });
  const teacher = profile.scope === 'TEACHER';
  const fields = teacher ? TEACHER_FIELDS : STUDENT_FIELDS;
  const changed = JSON.stringify(form) !== JSON.stringify(toForm(profile));

  const save = async () => {
    setError(null);
    const input = Object.fromEntries([...fields.map(spec => spec.field), 'about'].map(field => [field, form[field as Field]]));
    try {
      const result = (await updateProfile({ variables: { profile: input } })).data?.updateProfile;
      if (result?.success && result.profile) {
        setForm(toForm(result.profile));
        addAlert('Profiili tallennettu.', 'success');
      } else setError(result?.message ?? 'Tallennus epäonnistui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="space-y-4">
      {fields.map(spec => (
        <div key={spec.field} className="space-y-1.5">
          <Label htmlFor={`profile-${spec.field}`}>{spec.label}</Label>
          {spec.multiline
            ? <Textarea id={`profile-${spec.field}`} rows={3} maxLength={1000} value={form[spec.field]} onChange={e => setForm({ ...form, [spec.field]: e.target.value })} />
            : <Input id={`profile-${spec.field}`} type={spec.type} autoComplete={spec.type} maxLength={spec.maxLength ?? 500} placeholder={spec.placeholder} value={form[spec.field]} onChange={e => setForm({ ...form, [spec.field]: e.target.value })} />}
          <p className="text-xs text-muted-foreground">{spec.hint}</p>
        </div>
      ))}
      <div className="space-y-1.5">
        <PlateEditor
          label={teacher ? 'Esittely' : 'Vapaa teksti'}
          height={180}
          value={form.about}
          onChange={about => setForm(prev => ({ ...prev, about }))}
        />
        <p className="text-xs text-muted-foreground">
          {teacher ? 'Esimerkiksi mitä opetat ja miten sinuun kannattaa olla yhteydessä.' : 'Kerro itsestäsi, osaamisestasi tai projekteistasi.'}
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button onClick={save} disabled={!changed || saving}>{saving ? 'Tallennetaan...' : 'Tallenna'}</Button>
        {changed && <Button variant="ghost" onClick={() => setForm(toForm(profile))} disabled={saving}>Peru muutokset</Button>}
      </div>
    </div>
  );
}

export default function OwnProfile() {
  const { data: me } = useQuery<{ me: { user: { id: string } | null } | null }>(GET_MY_ID);
  const userId = me?.me?.user?.id;
  const { data, loading, error } = useQuery<{ profile: ProfileResponse }>(GET_PROFILE, { variables: { userId }, skip: !userId, fetchPolicy: 'cache-and-network' });
  const profile = data?.profile?.profile;

  if (error) return <p className="p-4 text-destructive">Profiilin haku epäonnistui: {error.message}</p>;
  if (!profile) return <p className="p-4 text-muted-foreground">{loading || !userId ? 'Haetaan profiilia...' : data?.profile?.message ?? 'Profiilia ei löytynyt.'}</p>;

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Oma profiili</h1>
        <p className="text-sm text-muted-foreground">
          {profile.scope === 'TEACHER'
            ? 'Profiilisi näkyy opiskelijoille ja muille opettajille.'
            : 'Profiilisi näkevät opettajasi. Muut opiskelijat eivät näe sitä.'}
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <ProfileForm key={profile.updatedAt ?? 'new'} profile={profile} />
        <section aria-label="Esikatselu" className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Näin muut näkevät profiilisi</h2>
          <ProfileCard profile={profile} />
        </section>
      </div>
    </div>
  );
}
