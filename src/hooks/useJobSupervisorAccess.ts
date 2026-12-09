// A teacher sends a job supervisor the one-time login link (harjoittelujakso) or ends the
// supervisor's sessions. The link starts a session of at most 7 days.
import { useCallback } from 'react';
import { useMutation } from '@apollo/client';
import { REQUEST_MAGIC_LINK } from '@/graphql/RequestMagicLink';
import { REVOKE_JOB_SUPERVISOR_ACCESS } from '@/graphql/JobSupervisorAccess';
import { useAlerts } from '@/context/use-alerts';

type Confirm = (options: { title: string, description?: string, confirmText?: string }) => Promise<boolean>;

export function useJobSupervisorAccess(confirm: Confirm) {
  const { addAlert } = useAlerts();
  const [requestMagicLink] = useMutation(REQUEST_MAGIC_LINK);
  const [revokeAccess] = useMutation(REVOKE_JOB_SUPERVISOR_ACCESS);

  const sendLink = useCallback(async (supervisor: { email?: string | null, firstName: string, lastName: string }) => {
    if (!supervisor.email) {
      addAlert('Työpaikkaohjaajalla ei ole sähköpostiosoitetta.', 'error');
      return;
    }
    const confirmed = await confirm({
      title: 'Kirjautumislinkki',
      description: `Lähetetäänkö työpaikkaohjaajalle ${supervisor.firstName} ${supervisor.lastName} (${supervisor.email}) kirjautumislinkki? Linkillä hän näkee ohjaamiensa opiskelijoiden harjoittelujaksot viikon ajan. Aiemmin lähetetty, avaamaton linkki lakkaa toimimasta.`,
      confirmText: 'Lähetä',
    });
    if (!confirmed) return;
    try {
      const { data } = await requestMagicLink({ variables: { email: supervisor.email } });
      if (data?.requestMagicLink?.ok) addAlert('Kirjautumislinkki lähetetty.', 'success');
      else addAlert(data?.requestMagicLink?.message || 'Linkin lähettäminen epäonnistui.', 'error', true);
    } catch {
      addAlert('Linkin lähettäminen epäonnistui.', 'error', true);
    }
  }, [confirm, addAlert, requestMagicLink]);

  const revoke = useCallback(async (supervisor: { id: string | number, firstName: string, lastName: string }) => {
    const confirmed = await confirm({
      title: 'Katkaise kirjautumiset',
      description: `Katkaistaanko työpaikkaohjaajan ${supervisor.firstName} ${supervisor.lastName} kirjautumiset? Hän ei pääse OSSIin ennen kuin pyytää uuden koodin tai saa uuden linkin.`,
      confirmText: 'Katkaise',
    });
    if (!confirmed) return;
    try {
      const { data } = await revokeAccess({ variables: { jobSupervisorId: String(supervisor.id) } });
      const count = data?.revokeJobSupervisorAccess?.revokedSessions ?? 0;
      addAlert(count > 0 ? `Kirjautumiset katkaistu (${count}).` : 'Ohjaajalla ei ollut voimassa olevia kirjautumisia.', 'success');
    } catch {
      addAlert('Kirjautumisten katkaiseminen epäonnistui.', 'error', true);
    }
  }, [confirm, addAlert, revokeAccess]);

  return { sendLink, revoke };
}
