// "Ohjeet" (/instructions): general instructions for students and staff, e.g. how to connect
// to the VPN, by category. Admins and teachers write them; an instruction for staff only is
// not shown to students.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { Plus, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { GET_INSTRUCTIONS } from '@/graphql/Instructions';
import { useTeacherRole } from '@/hooks/useTeacherRole';
import { richTextPreview } from '@/lib/rich-text';
import { byCategory, searchInstructions, type Instruction } from './instruction-types';

export default function InstructionsPage() {
  const navigate = useNavigate();
  const { canReview } = useTeacherRole();
  const [search, setSearch] = useState('');
  const { data, loading, error } = useQuery<{ instructions: { success: boolean; message: string | null; instructions: Instruction[] | null } }>(
    GET_INSTRUCTIONS, { fetchPolicy: 'cache-and-network' });

  const failed = error?.message ?? (data?.instructions && !data.instructions.success ? data.instructions.message ?? 'Haku epäonnistui.' : null);
  const instructions = data?.instructions?.instructions ?? [];
  const groups = byCategory(searchInstructions(instructions, search));

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">Ohjeet</h1>
          <p className="text-sm text-muted-foreground">Ohjeita yleisiin asioihin, esimerkiksi VPN-yhteyden muodostamiseen.</p>
        </div>
        {canReview && (
          <Button onClick={() => navigate('/instructions/new')}>
            <Plus className="size-4" /> Uusi ohje
          </Button>
        )}
      </div>

      {instructions.length > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Hae ohjeista..."
            aria-label="Hae ohjeista"
            className="pl-9"
          />
        </div>
      )}

      {failed && <p role="alert" className="text-sm text-destructive">Ohjeiden haku epäonnistui: {failed}</p>}
      {loading && !data && <p className="text-sm text-muted-foreground">Haetaan ohjeita...</p>}
      {data && !failed && instructions.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Ohjeita ei ole vielä kirjoitettu.{canReview && ' Lisää ensimmäinen painamalla "Uusi ohje".'}
        </p>
      )}
      {instructions.length > 0 && groups.length === 0 && (
        <p className="text-sm text-muted-foreground">Haulla ei löytynyt ohjeita.</p>
      )}

      {groups.map(({ category, items }) => (
        <Card key={category} className="gap-2 py-4">
          <CardHeader className="px-4">
            <CardTitle className="text-base">
              <h2>{category}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-2">
            <ul className="divide-y" aria-label={category}>
              {items.map(instruction => {
                const preview = richTextPreview(instruction.content);
                return (
                  <li key={instruction.id}>
                    <Link
                      to={`/instructions/${instruction.id}`}
                      className="block rounded-md px-2 py-2 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-primary">{instruction.title}</span>
                        {instruction.audience === 'STAFF' && <Badge variant="secondary">Vain henkilökunnalle</Badge>}
                      </span>
                      {preview && <span className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">{preview}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
