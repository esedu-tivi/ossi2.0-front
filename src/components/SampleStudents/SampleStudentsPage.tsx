// Mallioppilaat: one sample student per tutkintonimike. Staff open one's view in a new tab to show
// how the themes and projects look to a student; an admin puts one back to its initial state.
// They are also in the teachers' lists as the group "Mallioppilaat", e.g. to show a review.
import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Eye, RotateCcw, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAlerts } from '@/context/use-alerts';
import { useTeacherRole } from '@/hooks/useTeacherRole';
import { GET_SAMPLE_STUDENTS, RESET_SAMPLE_STUDENT } from '@/graphql/SampleStudents';
import { sampleOpenPath } from './session';

export interface SampleStudent {
  id: string;
  firstName: string;
  lastName: string;
  titleName: string | null;
  groupName: string | null;
  unitCount: number;
  projectCount: number;
  returnedCount: number;
  acceptedCount: number;
}

interface SampleStudentsData { sampleStudents: { success: boolean; message: string | null; students: SampleStudent[] | null } }

/** Opened without noopener so that the new tab gets the login (sessionStorage); the page cuts the opener. */
const openInNewTab = (student: SampleStudent) => window.open(sampleOpenPath(student.id), '_blank');

export default function SampleStudentsPage({ open = openInNewTab }: { open?: (student: SampleStudent) => void }) {
  const { isAdmin } = useTeacherRole();
  const { addAlert } = useAlerts();
  const { data, loading, error } = useQuery<SampleStudentsData>(GET_SAMPLE_STUDENTS, { fetchPolicy: 'cache-and-network' });
  const [reset, { loading: resetting }] = useMutation<{ resetSampleStudent: { success: boolean; message: string | null } }>(RESET_SAMPLE_STUDENT, {
    refetchQueries: [{ query: GET_SAMPLE_STUDENTS }],
  });
  const [resettingStudent, setResettingStudent] = useState<SampleStudent | null>(null);
  const students = data?.sampleStudents.students ?? [];

  const doReset = async (student: SampleStudent) => {
    setResettingStudent(null);
    const result = (await reset({ variables: { id: student.id } }).catch(() => null))?.data?.resetSampleStudent;
    addAlert(result?.success ? `${student.firstName} ${student.lastName} palautettu alkutilaan.` : result?.message ?? 'Palautus epäonnistui.', result?.success ? 'success' : 'error');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold"><UserRound className="size-6" /> Mallioppilaat</h1>
        <p className="text-sm text-muted-foreground">
          Mallioppilaiden avulla voit näyttää, miltä teemat ja projektit näyttävät opiskelijalle. Mallioppilaana ei voi kirjautua:
          näkymä aukeaa uuteen välilehteen, ja oma näkymäsi pysyy tässä välilehdessä. Mallioppilaat näkyvät opiskelijalistoissa
          ryhmänä {students[0]?.groupName ?? 'Mallioppilaat'}, joten esimerkiksi palautetun projektin arviointia voi näyttää opettajan puolelta.
        </p>
      </div>

      {error && <p className="text-destructive">Haku epäonnistui: {error.message}</p>}
      {data && !data.sampleStudents.success && <p className="text-destructive">{data.sampleStudents.message}</p>}
      {loading && !data && <p className="text-muted-foreground">Ladataan...</p>}

      <div className="grid gap-4 md:grid-cols-3">
        {students.map(student => (
          <Card key={student.id} className="gap-2">
            <CardHeader>
              <CardTitle className="text-lg">{student.firstName} {student.lastName}</CardTitle>
              <p className="text-sm text-muted-foreground">{student.titleName ?? 'Ei tutkintonimikettä'}</p>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <ul className="space-y-0.5">
                <li>{student.unitCount} tutkinnon osaa</li>
                <li>{student.projectCount} projektia aloitettu</li>
                {student.returnedCount > 0 && <li>{student.returnedCount} palautettu arvioitavaksi</li>}
                {student.acceptedCount > 0 && <li>{student.acceptedCount} hyväksytty</li>}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => open(student)}><Eye /> Avaa opiskelijan näkymä</Button>
                {isAdmin && (
                  <Button size="sm" variant="outline" disabled={resetting} onClick={() => setResettingStudent(student)}
                    aria-label={`Palauta alkutilaan: ${student.firstName} ${student.lastName}`}>
                    <RotateCcw /> Palauta alkutilaan
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={resettingStudent !== null}
        title={`Palautetaanko ${resettingStudent?.firstName ?? ''} ${resettingStudent?.lastName ?? ''} alkutilaan?`}
        description="Mallioppilaan projektit, palautukset, harjoittelujaksot, osaamiset ja muut tiedot poistetaan. Jäljelle jäävät tutkinto, tutkintonimike ja sen pakolliset tutkinnon osat."
        confirmText="Palauta alkutilaan"
        onConfirm={() => resettingStudent && void doReset(resettingStudent)}
        onCancel={() => setResettingStudent(null)}
      />
    </div>
  );
}
