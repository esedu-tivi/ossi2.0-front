// The only page for a teacher who waits for an admin's approval (issue #57).
import { Clock, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/utils/auth-context';
import { useLogout } from '@/hooks/useLogout';

const PendingApproval = () => {
  const { userEmail } = useAuth();
  const logout = useLogout();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Clock className="h-5 w-5" /> Odottaa hyväksyntää</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p>Tervetuloa OSSIin! Tunnuksesi {userEmail && <strong>{userEmail}</strong>} on luotu, mutta OSSIn pääkäyttäjän pitää vielä hyväksyä se ja antaa sinulle rooli (opettaja, opo tai pääkäyttäjä).</p>
          <p className="text-sm text-muted-foreground">Kun tunnuksesi on hyväksytty, kirjaudu uudelleen tai päivitä sivu.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => window.location.reload()}>Päivitä</Button>
            <Button variant="outline" onClick={logout}><LogOut className="h-4 w-4" /> Kirjaudu ulos</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PendingApproval;
