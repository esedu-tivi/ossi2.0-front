// Writing an instruction (/instructions/new) or editing one (/instructions/:id/edit): admins
// and teachers. The text may have headings, lists, links and images.
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PlateEditor from '@/components/common/plate-editor';
import { useAlerts } from '@/context/use-alerts';
import { CREATE_INSTRUCTION, GET_INSTRUCTION, GET_INSTRUCTIONS, UPDATE_INSTRUCTION } from '@/graphql/Instructions';
import { useTeacherRole } from '@/hooks/useTeacherRole';
import type { Instruction, InstructionAudience } from './instruction-types';

interface Form {
  title: string;
  category: string;
  content: string;
  audience: InstructionAudience;
}

type SaveResult = { success: boolean; message: string | null; instruction: Instruction | null };

const EMPTY: Form = { title: '', category: '', content: '', audience: 'ALL' };

function InstructionForm({ instruction }: { instruction: Instruction | null }) {
  const navigate = useNavigate();
  const { addAlert } = useAlerts();
  const [form, setForm] = useState<Form>(instruction
    ? { title: instruction.title, category: instruction.category ?? '', content: instruction.content, audience: instruction.audience }
    : EMPTY);
  const [error, setError] = useState<string | null>(null);
  const { data: all } = useQuery<{ instructions: { instructions: Instruction[] | null } }>(GET_INSTRUCTIONS);
  const [create, { loading: creating }] = useMutation<{ createInstruction: SaveResult }>(CREATE_INSTRUCTION, { refetchQueries: ['Instructions'] });
  const [update, { loading: updating }] = useMutation<{ updateInstruction: SaveResult }>(UPDATE_INSTRUCTION, { refetchQueries: ['Instructions'] });
  const saving = creating || updating;

  const categories = [...new Set((all?.instructions?.instructions ?? []).map(i => i.category).filter((c): c is string => !!c))];
  const back = instruction ? `/instructions/${instruction.id}` : '/instructions';

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.title.trim()) return setError('Anna ohjeelle otsikko.');
    setError(null);
    const variables = { instruction: { ...form, title: form.title.trim(), category: form.category.trim() || null } };
    try {
      const result = instruction
        ? (await update({ variables: { id: instruction.id, ...variables } })).data?.updateInstruction
        : (await create({ variables })).data?.createInstruction;
      if (!result?.success || !result.instruction) return setError(result?.message ?? 'Tallennus epäonnistui.');
      addAlert(instruction ? 'Ohje tallennettiin.' : 'Ohje lisättiin.', 'success');
      navigate(`/instructions/${result.instruction.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <form onSubmit={save} className="mx-auto max-w-4xl space-y-4">
      <Link to={back} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Takaisin
      </Link>
      <h1 className="text-2xl font-bold">{instruction ? 'Muokkaa ohjetta' : 'Uusi ohje'}</h1>

      <Card className="py-4">
        <CardContent className="space-y-4 px-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="instruction-title">Otsikko</Label>
              <Input
                id="instruction-title"
                value={form.title}
                maxLength={200}
                onChange={e => setForm(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Esim. VPN-yhteyden muodostaminen"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="instruction-category">Aihe</Label>
              <Input
                id="instruction-category"
                value={form.category}
                maxLength={100}
                list="instruction-categories"
                onChange={e => setForm(prev => ({ ...prev, category: e.target.value }))}
                placeholder="Esim. Yhteydet"
              />
              <datalist id="instruction-categories">
                {categories.map(category => <option key={category} value={category} />)}
              </datalist>
              <p className="text-xs text-muted-foreground">Saman aiheen ohjeet näytetään yhdessä. Ilman aihetta ohje on kohdassa Muut.</p>
            </div>
          </div>

          <PlateEditor
            label="Ohje"
            height={360}
            value={form.content}
            onChange={content => setForm(prev => ({ ...prev, content }))}
            imageUpload
          />

          <div className="flex items-center gap-2">
            <Checkbox
              id="instruction-staff-only"
              checked={form.audience === 'STAFF'}
              onCheckedChange={checked => setForm(prev => ({ ...prev, audience: checked === true ? 'STAFF' : 'ALL' }))}
            />
            <Label htmlFor="instruction-staff-only" className="font-normal">Vain henkilökunnalle (opiskelijat eivät näe ohjetta)</Label>
          </div>

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>{saving ? 'Tallennetaan...' : 'Tallenna'}</Button>
            <Button type="button" variant="outline" onClick={() => navigate(back)} disabled={saving}>Peruuta</Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

export default function InstructionEditor() {
  const { id } = useParams();
  const { canReview, loading: roleLoading } = useTeacherRole();
  const { data, loading, error } = useQuery<{ instruction: { success: boolean; message: string | null; instruction: Instruction | null } }>(
    GET_INSTRUCTION, { variables: { id }, skip: !id, fetchPolicy: 'network-only' });

  if (roleLoading) return null;
  if (!canReview) return <p role="alert" className="mx-auto max-w-4xl text-sm text-destructive">Vain pääkäyttäjät ja opettajat voivat muokata ohjeita.</p>;
  if (!id) return <InstructionForm instruction={null} />;
  if (loading) return <p className="mx-auto max-w-4xl text-sm text-muted-foreground">Haetaan ohjetta...</p>;
  const instruction = data?.instruction?.instruction;
  if (error || !instruction) {
    return <p role="alert" className="mx-auto max-w-4xl text-sm text-destructive">Ohjeen haku epäonnistui: {error?.message ?? data?.instruction?.message ?? 'Ohjetta ei löytynyt.'}</p>;
  }
  return <InstructionForm key={instruction.id} instruction={instruction} />;
}
