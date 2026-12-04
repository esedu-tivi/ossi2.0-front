// The admin's whole activity log (#87), filtered by a student or a staff member.
import { useQuery } from '@apollo/client';
import { GET_STUDENTS } from '@/graphql/GetStudents';
import { GET_STAFF } from '@/graphql/Staff';
import ActivityLog from './ActivityLog';

type Person = { id: string; firstName: string; lastName: string };

const AdminActivityLog = () => {
  const { data: students } = useQuery<{ students: { students: Person[] | null } | null }>(GET_STUDENTS);
  const { data: staff } = useQuery<{ staff: { staff: Person[] | null } | null }>(GET_STAFF);
  const users = [
    ...(students?.students?.students ?? []).map(p => ({ id: p.id, name: `${p.firstName} ${p.lastName} (opiskelija)` })),
    ...(staff?.staff?.staff ?? []).map(p => ({ id: p.id, name: `${p.firstName} ${p.lastName} (henkilökunta)` })),
  ].sort((a, b) => a.name.localeCompare(b.name, 'fi'));

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Toimintaloki</h1>
        <p className="text-sm text-muted-foreground">
          Kirjautumiset, projektien, testien ja ryhmätöiden tapahtumat, osaamisten kuittaukset, HOKSin ja henkilökunnan muutokset
          sekä opiskelijoiden avaamat näkymät. Merkinnät poistetaan automaattisesti säilytysajan jälkeen.
        </p>
      </div>
      <ActivityLog viewer="teacher" users={users} hideTitle />
    </div>
  );
};

export default AdminActivityLog;
