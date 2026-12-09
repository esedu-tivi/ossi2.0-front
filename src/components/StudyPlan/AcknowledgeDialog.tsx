// Acknowledging osaamiset or a whole unit for a student (issue #39): the method (recognition
// of earlier competence, or an internship) and its grounds.

import { useEffect, useState } from 'react';
import { useQuery } from '@apollo/client';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { GET_STUDENT_INTERNSHIPS } from '@/graphql/GetStudentInternships';

export type AcknowledgeMethod = 'RECOGNITION' | 'WORKPLACE';

export interface AcknowledgeValue {
  method: AcknowledgeMethod;
  description: string | null;
  internshipId: string | null;
}

interface Internship {
  id: string;
  info: string | null;
  startDate: string | null;
  endDate: string | null;
  workplace: { name: string } | null;
}

const date = (value: string | null) => (value ? new Date(value).toLocaleDateString('fi-FI') : '');

const AcknowledgeDialog = ({ open, studentId, title, description, initial, onConfirm, onClose, saving }: {
  open: boolean;
  /** E.g. the internship whose job supervisor marked the osaamiset. */
  initial?: { method: AcknowledgeMethod; internshipId: string | null };
  studentId: string;
  title: string;
  /** What is acknowledged, e.g. "3 osaamista" or the unit's name. */
  description: string;
  onConfirm: (value: AcknowledgeValue) => void;
  onClose: () => void;
  saving: boolean;
}) => {
  const [method, setMethod] = useState<AcknowledgeMethod>('RECOGNITION');
  const [grounds, setGrounds] = useState('');
  const [internshipId, setInternshipId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data } = useQuery<{ internships: { internships: Internship[] | null } | null }>(GET_STUDENT_INTERNSHIPS, {
    variables: { studentId },
    skip: !open,
  });
  const internships = data?.internships?.internships ?? [];

  useEffect(() => {
    if (!open) return;
    setMethod(initial?.method ?? 'RECOGNITION');
    setGrounds('');
    setInternshipId(initial?.internshipId ?? '');
    setError(null);
    // Only when opened: a changed suggestion does not reset what the teacher chose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const confirm = () => {
    if (method === 'RECOGNITION' && !grounds.trim()) {
      return setError('Kirjoita tunnistamisen peruste, esim. missä ja milloin osaaminen on hankittu.');
    }
    if (method === 'WORKPLACE' && !internshipId) return setError('Valitse harjoittelujakso.');
    onConfirm({ method, description: grounds.trim() || null, internshipId: method === 'WORKPLACE' ? internshipId : null });
  };

  return (
    <Dialog open={open} onOpenChange={next => { if (!next && !saving) onClose(); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-1">
          <Label htmlFor="acknowledge-method">Miten osaaminen on osoitettu</Label>
          <Select value={method} onValueChange={value => { setMethod(value as AcknowledgeMethod); setError(null); }}>
            <SelectTrigger id="acknowledge-method" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="RECOGNITION">Tunnistaminen (aiemmin hankittu osaaminen)</SelectItem>
              <SelectItem value="WORKPLACE">Työpaikka (harjoittelujakso)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {method === 'WORKPLACE' && (
          <div className="space-y-1">
            <Label htmlFor="acknowledge-internship">Harjoittelujakso</Label>
            {internships.length === 0
              ? <p className="text-sm text-muted-foreground">Opiskelijalla ei ole harjoittelujaksoja.</p>
              : (
                <Select value={internshipId} onValueChange={value => { setInternshipId(value); setError(null); }}>
                  <SelectTrigger id="acknowledge-internship" className="w-full"><SelectValue placeholder="Valitse harjoittelujakso" /></SelectTrigger>
                  <SelectContent>
                    {internships.map(internship => (
                      <SelectItem key={internship.id} value={String(internship.id)}>
                        {internship.workplace?.name ?? 'Työpaikka'} {date(internship.startDate)}–{date(internship.endDate)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
          </div>
        )}

        <div className="space-y-1">
          <Label htmlFor="acknowledge-description">{method === 'RECOGNITION' ? 'Peruste' : 'Lisätietoja (vapaaehtoinen)'}</Label>
          <Textarea
            id="acknowledge-description"
            value={grounds}
            onChange={e => { setGrounds(e.target.value); setError(null); }}
            placeholder={method === 'RECOGNITION' ? 'Esim. Suoritettu Oppilaitos X:ssä 2025' : ''}
            rows={3}
          />
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>Peruuta</Button>
          <Button onClick={confirm} disabled={saving}>{saving ? 'Kuitataan...' : 'Kuittaa'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AcknowledgeDialog;
