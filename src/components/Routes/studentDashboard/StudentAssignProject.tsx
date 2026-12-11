// Starting a project: the student can write a plan, which is saved with the project
// (issue #43). The report is written later in the project dialog.
import React, { useEffect, useState } from 'react';
import { useApolloClient, useMutation } from '@apollo/client';
import { BookOpen, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import PlateEditor from '@/components/common/plate-editor';
import { useAlerts } from '@/context/use-alerts';
import { hasRichTextContent } from '@/lib/rich-text';
import { BaseProject } from '../../../types';
import { ASSIGN_STUDENT_PROJECT } from '../../../graphql/AssignStudentProject';
import { UPDATE_STUDENT_PROJECT } from '../../../graphql/UpdateStudentProject';
import { GET_STUDENT_PROJECTS } from '../../../graphql/GetStudentProjects';
import ProjectDescription from './ProjectDescription';
import TeamPicker from '@/components/Teams/TeamPicker';

interface StudentAssignProjectProps {
  open: boolean;
  onClose: () => void;
  studentId: number;
  project: BaseProject | null;
  /** After starting, e.g. to open a quick test's questions at once. */
  onStarted?: (project: BaseProject) => void;
}

type Response = { success: boolean; message: string | null } | null | undefined;

const StudentAssignProject: React.FC<StudentAssignProjectProps> = ({ open, onClose, studentId, project, onStarted }) => {
  const [plan, setPlan] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const { addAlert } = useAlerts();
  const [assignProject] = useMutation<{ assignProjectToStudent: Response }>(ASSIGN_STUDENT_PROJECT);
  const [updateProject] = useMutation<{ updateStudentProject: Response }>(UPDATE_STUDENT_PROJECT);
  const client = useApolloClient();

  useEffect(() => {
    if (!open) return;
    setPlan('');
    setError(null);
  }, [open, project]);

  if (!project) {
    return null;
  }

  // A quick test has no plan: its questions open after starting (issue #77).
  const isQuickTest = project.type === 'QUICK_TEST';
  // A test opens when its theme is done or a teacher opens it (#78).
  const isTest = project.type === 'TEST';
  // A näyttö opens when the unit's other projects are done or a teacher opens it.
  const isDemo = project.type === 'DEMO';
  const locked = (isTest || isDemo) && project.testAccess?.open === false;
  const isGroup = project.type === 'GROUP';
  const isExternal = project.type === 'EXTERNAL';
  const noun = isTest ? 'Testi' : isDemo ? 'Näyttö' : isQuickTest ? 'Pikatesti' : isExternal ? 'Ulkoinen tehtävä' : 'Projekti';

  const startProject = async () => {
    setError(null);
    setSaving(true);
    try {
      const { data } = await assignProject({ variables: { studentId, projectId: project.id } });
      const assigned = data?.assignProjectToStudent;
      if (!assigned?.success) {
        setError(assigned?.message ?? 'Projektin aloitus epäonnistui.');
        return;
      }
      if (hasRichTextContent(plan)) {
        const { data: saved } = await updateProject({
          variables: { studentId, projectId: project.id, update: { projectPlan: plan } },
        });
        if (!saved?.updateStudentProject?.success) {
          addAlert(`Projekti aloitettiin, mutta suunnitelmaa ei tallennettu: ${saved?.updateStudentProject?.message ?? 'tuntematon virhe'}`, 'error', true);
        }
      }
      await client.refetchQueries({ include: [GET_STUDENT_PROJECTS] });
      addAlert(`${noun} ${project.name} aloitettu.`, 'success');
      onClose();
      onStarted?.(project);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen && !saving) onClose(); }}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader className="flex flex-row items-center justify-between gap-2">
          <DialogTitle className="flex-1">{project.name}</DialogTitle>
          <DialogDescription className="sr-only">Projektin aloitus ja suunnitelma</DialogDescription>
          <Button variant="outline" size="sm" onClick={() => setDescriptionOpen(true)}>
            <BookOpen className="h-4 w-4" /> Projektin kuvaus
          </Button>
        </DialogHeader>
        {isGroup ? (
          // A group work starts as a team (#79).
          <TeamPicker projectId={project.id} onStarted={onClose} />
        ) : locked ? (
          <div role="status" className="space-y-2 rounded-md border bg-muted p-3 text-sm">
            <p className="flex items-center gap-2 font-semibold"><Lock className="size-4" /> {noun} ei ole vielä auki</p>
            <p>
              {isDemo
                ? 'Näyttö avautuu, kun tutkinnon osan muut projektit on hyväksytty tai niiden osaamiset kuitattu, tai kun opettaja avaa sen. Voit jo tutustua näytön kuvaukseen.'
                : 'Testi avautuu, kun teeman muut projektit on hyväksytty tai niiden osaamiset kuitattu, tai kun opettaja avaa sen.'}
            </p>
            {(project.testAccess?.missingProjects.length ?? 0) > 0 && (
              <div>
                <p>Tee ensin:</p>
                <ul className="ml-5 list-disc">{project.testAccess!.missingProjects.map(p => <li key={p.id}>{p.name}</li>)}</ul>
              </div>
            )}
          </div>
        ) : isExternal ? (
          <p className="text-sm">
            Ulkoinen tehtävä tehdään projektin kuvauksen ohjeen mukaan, ja sen tarkistaa toinen järjestelmä. Kun tarkistus
            menee läpi, tehtävä hyväksytään OSSIssa itsestään. Raporttia ei kirjoiteta.
          </p>
        ) : isTest ? (
          <p className="text-sm">
            Testissä on monivalintakysymyksiä, jotka tarkistetaan heti, ja mahdollisesti avoimia kysymyksiä, joihin kirjoitat
            vastauksen. Opettaja arvioi avoimet vastaukset ja hyväksyy testin.
          </p>
        ) : isQuickTest ? (
          <p className="text-sm">
            Pikatestissä vastataan monivalintakysymyksiin, ja vastaukset tarkistetaan heti. Kun tulos on riittävä,
            pikatesti hyväksytään. Voit yrittää uudelleen niin monta kertaa kuin tarvitset.
          </p>
        ) : (
        <div className="space-y-2">
          <PlateEditor
            height={220}
            label="Suunnitelma"
            value={plan}
            onChange={setPlan}
          />
          <p className="text-sm text-muted-foreground">
            Suunnitelman voi kirjoittaa nyt tai myöhemmin. Raportti kirjoitetaan projektin lopuksi.
          </p>
          {isDemo && Number(project.duration) > 0 && (
            <p className="text-sm">
              Näytöllä on deadline: aikaa on {project.duration} koulupäivää aloituksesta. Opettaja voi tarvittaessa siirtää deadlinea.
            </p>
          )}
        </div>
        )}
        <DialogFooter className="items-center gap-2">
          {error && <p role="alert" className="mr-auto text-sm text-destructive">{error}</p>}
          <Button variant="outline" onClick={onClose} disabled={saving}>Peruuta</Button>
          {!locked && !isGroup && <Button onClick={startProject} disabled={saving}>{saving ? 'Aloitetaan...' : `Aloita ${noun.toLowerCase()}`}</Button>}
        </DialogFooter>
      </DialogContent>
      <ProjectDescription project={project} descriptionOpen={descriptionOpen} onClose={() => setDescriptionOpen(false)} />
    </Dialog>
  );
};

export default StudentAssignProject;
