// The user's profile photo from Microsoft 365 (the same as in Teams), read from Microsoft
// Graph with the login's User.Read permission. It is kept in the tab (sessionStorage, cleared
// at logout), so it is fetched once per login. A dev login or a user without a photo has
// none, and the initials are shown.
import { useEffect, useState } from 'react';
import { useMsal } from '@azure/msal-react';

const PHOTO_URL = 'https://graph.microsoft.com/v1.0/me/photos/96x96/$value';

const readCache = (key: string) => {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
};

const toDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

export function useProfilePhoto(): string | null {
  const { instance, accounts } = useMsal();
  const account = instance.getActiveAccount?.() ?? accounts[0] ?? null;
  const key = account ? `ossi:photo:${account.homeAccountId}` : null;
  const [photo, setPhoto] = useState<string | null>(() => (key ? readCache(key) : null));

  useEffect(() => {
    if (!account || !key) return;
    const cached = readCache(key);
    if (cached) {
      setPhoto(cached);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const { accessToken } = await instance.acquireTokenSilent({ scopes: ['User.Read'], account });
        const response = await fetch(PHOTO_URL, { headers: { Authorization: `Bearer ${accessToken}` } });
        if (!response.ok) return; // 404: no photo
        const dataUrl = await toDataUrl(await response.blob());
        if (cancelled) return;
        try {
          sessionStorage.setItem(key, dataUrl);
        } catch {
          // Not kept; fetched again on the next page.
        }
        setPhoto(dataUrl);
      } catch {
        // No photo: the initials are shown.
      }
    })();
    return () => { cancelled = true; };
  }, [instance, account, key]);

  return photo;
}
