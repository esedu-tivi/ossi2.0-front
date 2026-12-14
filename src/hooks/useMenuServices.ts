// The external services in the user's menu (Ylläpito > Ulkoiset palvelut), for their role.
import { useQuery } from '@apollo/client';
import { GET_MENU_SERVICES } from '@/graphql/ExternalServices';

export interface MenuService { id: string; slug: string; name: string; description: string | null; icon: string }

export function useMenuServices(): MenuService[] {
  const { data } = useQuery<{ externalServices: { success: boolean; services: MenuService[] | null } }>(GET_MENU_SERVICES, { fetchPolicy: 'cache-and-network' });
  return data?.externalServices?.services ?? [];
}
