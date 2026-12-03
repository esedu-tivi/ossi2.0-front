// Admin: approving new staff and giving roles (issue #57). New @esedu.fi users wait for
// approval; an admin gives them a role or rejects them. The last admin keeps their role
// (the service refuses and the message is shown).

import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Search, UserCheck, UserX } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAlerts } from '@/context/use-alerts';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { ROLE_LABEL, type TeacherRole } from '@/hooks/useTeacherRole';
import { matchesSearch } from '@/components/LegacyOssi/legacy-search';
import { ARCHIVE_TEACHER, GET_MY_ROLE, GET_STAFF, RESTORE_TEACHER, SET_TEACHER_ROLE } from '@/graphql/Staff';

interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: TeacherRole;
  archived: boolean;
}

type StaffData = { staff: { success: boolean; message: string | null; staff: StaffMember[] | null } | null };
type Response = { success: boolean; message: string | null } | null | undefined;

const ASSIGNABLE: TeacherRole[] = ['TEACHER', 'COUNSELOR', 'ADMIN'];
const ALL_ROLES = 'all';

const name = (member: StaffMember) => `${member.firstName} ${member.lastName}`;

const StaffManagement = () => {
  const { addAlert } = useAlerts();
  const { confirm, ConfirmDialog } = useConfirmDialog();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>(ALL_ROLES);

  const { data, loading, error } = useQuery<StaffData>(GET_STAFF, { fetchPolicy: 'cache-and-network' });
  const { data: archivedData } = useQuery<StaffData>(GET_STAFF, { variables: { archived: true }, fetchPolicy: 'cache-and-network' });
  const refetchQueries = [GET_STAFF, GET_MY_ROLE];
  const [setRole] = useMutation<{ setTeacherRole: Response }>(SET_TEACHER_ROLE, { refetchQueries });
  const [archive] = useMutation<{ archiveTeacher: Response }>(ARCHIVE_TEACHER, { refetchQueries });
  const [restore] = useMutation<{ restoreTeacher: Response }>(RESTORE_TEACHER, { refetchQueries });

  /** Runs a change and tells how it went. */
  const run = async (action: () => Promise<Response>, done: string) => {
    try {
      const response = await action();
      if (response?.success) addAlert(done, 'success');
      else addAlert(response?.message ?? 'Muutos epäonnistui.', 'error');
    } catch (err) {
      addAlert(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  const changeRole = (member: StaffMember, role: TeacherRole) => run(
    async () => (await setRole({ variables: { teacherId: member.id, role } })).data?.setTeacherRole,
    member.role === 'PENDING' ? `${name(member)} hyväksytty: ${ROLE_LABEL[role].toLowerCase()}.` : `${name(member)}: ${ROLE_LABEL[role].toLowerCase()}.`,
  );

  const reject = async (member: StaffMember) => {
    const confirmed = await confirm({
      title: 'Hylkää käyttäjä',
      description: `${name(member)} (${member.email}) ei voi enää kirjautua OSSIin. Hylkäyksen voi perua.`,
      confirmText: 'Hylkää',
      cancelText: 'Peruuta',
    });
    if (confirmed) await run(async () => (await archive({ variables: { teacherId: member.id } })).data?.archiveTeacher, `${name(member)} hylätty.`);
  };

  const undoReject = (member: StaffMember) => run(
    async () => (await restore({ variables: { teacherId: member.id } })).data?.restoreTeacher,
    `${name(member)} palautettu. Hän odottaa nyt hyväksyntää.`,
  );

  if (error) return <p className="p-4 text-destructive">Haku epäonnistui: {error.message}</p>;
  if (data?.staff && !data.staff.success) return <p className="p-4 text-destructive">{data.staff.message ?? 'Haku epäonnistui.'}</p>;
  if (loading && !data) return <p className="p-4 text-muted-foreground">Haetaan käyttäjiä...</p>;

  const everyone = data?.staff?.staff ?? [];
  const pending = everyone.filter(member => member.role === 'PENDING');
  const staff = everyone
    .filter(member => member.role !== 'PENDING')
    .filter(member => roleFilter === ALL_ROLES || member.role === roleFilter)
    .filter(member => matchesSearch(search, name(member), member.email));
  const rejected = archivedData?.staff?.staff ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Käyttäjät</h1>
        <p className="text-sm text-muted-foreground">
          Uudet @esedu.fi-tunnukset odottavat hyväksyntää. Pääkäyttäjä muokkaa myös projekteja, teemoja ja tutkintoja ja jakaa rooleja,
          opettaja tarkistaa projekteja, ja opo seuraa opiskelijoita ja muokkaa HOKSia.
        </p>
      </div>

      <Card className={pending.length > 0 ? 'border-amber-300' : undefined}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Odottavat hyväksyntää {pending.length > 0 && <Badge className="bg-amber-500">{pending.length}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {pending.length === 0
            ? <p className="text-sm text-muted-foreground">Ei hyväksyntää odottavia käyttäjiä.</p>
            : (
              <ul className="divide-y rounded-md border">
                {pending.map(member => (
                  <li key={member.id} className="flex flex-wrap items-center gap-2 p-3">
                    <div className="min-w-48 flex-1">
                      <p className="font-medium">{name(member)}</p>
                      <p className="text-sm text-muted-foreground">{member.email}</p>
                    </div>
                    <Button size="sm" onClick={() => changeRole(member, 'TEACHER')}><UserCheck className="h-4 w-4" /> Opettajaksi</Button>
                    <Button size="sm" variant="outline" onClick={() => changeRole(member, 'COUNSELOR')}>Opoksi</Button>
                    <Button size="sm" variant="outline" onClick={() => changeRole(member, 'ADMIN')}>Pääkäyttäjäksi</Button>
                    <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => reject(member)}>
                      <UserX className="h-4 w-4" /> Hylkää
                    </Button>
                  </li>
                ))}
              </ul>
            )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Henkilöstö</CardTitle>
          <CardDescription>Roolin muutos tulee voimaan heti.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-48 flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Hae nimellä tai sähköpostilla" aria-label="Hae käyttäjää" className="pl-9" />
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-44" aria-label="Rooli"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_ROLES}>Kaikki roolit</SelectItem>
                {ASSIGNABLE.map(role => <SelectItem key={role} value={role}>{ROLE_LABEL[role]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {staff.length === 0
            ? <p className="text-sm text-muted-foreground">Ei käyttäjiä.</p>
            : (
              <ul className="divide-y rounded-md border">
                {staff.map(member => (
                  <li key={member.id} className="flex flex-wrap items-center gap-2 p-3">
                    <div className="min-w-48 flex-1">
                      <p className="font-medium">{name(member)}</p>
                      <p className="text-sm text-muted-foreground">{member.email}</p>
                    </div>
                    <Select value={member.role} onValueChange={role => changeRole(member, role as TeacherRole)}>
                      <SelectTrigger className="w-40" aria-label={`Rooli: ${name(member)}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ASSIGNABLE.map(role => <SelectItem key={role} value={role}>{ROLE_LABEL[role]}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => reject(member)} aria-label={`Poista käytöstä: ${name(member)}`}>
                      <UserX className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
        </CardContent>
      </Card>

      {rejected.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Hylätyt ja käytöstä poistetut</CardTitle>
            <CardDescription>Nämä käyttäjät eivät voi kirjautua. Palautettu käyttäjä odottaa hyväksyntää uudelleen.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y rounded-md border">
              {rejected.map(member => (
                <li key={member.id} className="flex flex-wrap items-center gap-2 p-3">
                  <div className="min-w-48 flex-1">
                    <p className="font-medium">{name(member)}</p>
                    <p className="text-sm text-muted-foreground">{member.email}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => undoReject(member)}>Palauta</Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      <ConfirmDialog />
    </div>
  );
};

export default StaffManagement;
