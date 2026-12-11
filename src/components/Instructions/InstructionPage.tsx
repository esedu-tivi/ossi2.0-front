// One instruction (/instructions/:id); admins and teachers edit and delete it here.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import RichText from '@/components/common/RichText';
import { useAlerts } from '@/context/use-alerts';
import { DELETE_INSTRUCTION, GET_INSTRUCTION } from '@/graphql/Instructions';
import { useTeacherRole } from '@/hooks/useTeacherRole';
import { NO_CATEGORY, fiDateTime, type Instruction } from './instruction-types';

const BackLink = () => (
  <Link to="/instructions" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
    <ArrowLeft className="size-4" /> Kaikki ohjeet
  </Link>
);

export default function InstructionPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { addAlert } = useAlerts();
  const { canReview } = useTeacherRole();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { data, loading, error } = useQuery<{ instruction: { success: boolean; status: number; message: string | null; instruction: Instruction | null } }>(
    GET_INSTRUCTION, { variables: { id }, fetchPolicy: 'cache-and-network' });
  const [deleteInstruction, { loading: deleting }] = useMutation<{ deleteInstruction: { success: boolean; message: string | null } }>(
    DELETE_INSTRUCTION, { refetchQueries: ['Instructions'] });

  const instruction = data?.instruction?.instruction ?? null;

  const remove = async () => {
    setConfirmDelete(false);
    try {
      const result = (await deleteInstruction({ variables: { id } })).data?.deleteInstruction;
      if (!result?.success) return addAlert(result?.message ?? 'Ohjeen poisto epäonnistui.', 'error');
      addAlert('Ohje poistettiin.', 'success');
      navigate('/instructions');
    } catch (err) {
      addAlert(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  if (loading && !data) return <div className="mx-auto max-w-4xl space-y-4"><BackLink /><p className="text-sm text-muted-foreground">Haetaan ohjetta...</p></div>;
  if (error || !instruction) {
    const notFound = data?.instruction?.status === 404;
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <BackLink />
        <p role="alert" className="text-sm text-destructive">
          {notFound ? 'Ohjetta ei löytynyt. Se on ehkä poistettu.' : `Ohjeen haku epäonnistui: ${error?.message ?? data?.instruction?.message ?? ''}`}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <BackLink />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">{instruction.category ?? NO_CATEGORY}</p>
          <h1 className="text-2xl font-bold">{instruction.title}</h1>
          {instruction.audience === 'STAFF' && <Badge variant="secondary">Vain henkilökunnalle</Badge>}
        </div>
        {canReview && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate(`/instructions/${instruction.id}/edit`)}>
              <Pencil className="size-4" /> Muokkaa
            </Button>
            <Button variant="outline" onClick={() => setConfirmDelete(true)} disabled={deleting}>
              <Trash2 className="size-4" /> Poista
            </Button>
          </div>
        )}
      </div>

      <Card className="py-4">
        <CardContent className="px-4">
          <RichText text={instruction.content} empty="Ohjeessa ei ole vielä tekstiä." />
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Päivitetty {fiDateTime(instruction.updatedAt)}
        {instruction.updatedBy && <>, {instruction.updatedBy.firstName} {instruction.updatedBy.lastName}</>}
      </p>

      <ConfirmDialog
        open={confirmDelete}
        title={`Poistetaanko ohje "${instruction.title}"?`}
        description="Ohje poistuu kaikilta. Poistoa ei voi perua."
        confirmText="Poista"
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
