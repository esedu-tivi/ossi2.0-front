// A service's setup instructions for its maker: the values for the service's settings, how OSSI
// opens it, what the launch token holds and how to check it, with example code. The token is
// signed with OSSI's key (ES256); the service needs only the public key, no secret.
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { launchPath } from './launch';

export interface ServiceSetup {
  issuer: string;
  algorithm: string;
  jwksUrl: string;
  ossiUrl: string;
  publicKeyPem: string;
  publicJwk: string;
}

// Values wrap so the dialog needs no sideways scrolling; code examples keep their lines.
function Copyable({ label, value, code = false }: { label: string; value: string; code?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard?.writeText(value).then(() => {
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, () => undefined);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <Button variant="ghost" size="sm" onClick={copy} aria-label={`Kopioi: ${label}`}>
          {copied ? <Check /> : <Copy />} {copied ? 'Kopioitu' : 'Kopioi'}
        </Button>
      </div>
      <pre className={`rounded-md border bg-muted p-2 text-xs ${code ? 'overflow-x-auto whitespace-pre' : 'whitespace-pre-wrap break-all'}`}>{value}</pre>
    </div>
  );
}

const nodeExample = (slug: string, issuer: string) => `// npm install jsonwebtoken
import jwt from 'jsonwebtoken';
import { createPublicKey } from 'node:crypto';

// OSSIn julkinen avain palvelun asetuksista (OSSI_PUBLIC_KEY = yllä oleva JWK yhdellä rivillä)
const key = createPublicKey({ key: JSON.parse(process.env.OSSI_PUBLIC_KEY), format: 'jwk' });
const used = new Set(); // tuotannossa tietokantaan: jti ja vanhenemisaika

/** Kirjautumislinkin token → OSSI-käyttäjä. Heittää virheen, jos token ei kelpaa. */
export function verifyLaunch(token) {
  const c = jwt.verify(token, key, { algorithms: ['ES256'], issuer: '${issuer}', audience: '${slug}' });
  if (used.has(c.jti)) throw new Error('Kirjautumislinkki on jo käytetty');
  used.add(c.jti);
  return { ossiId: c.sub, name: c.name, role: c.role, group: c.group ?? null };
}`;

const pythonExample = (slug: string, issuer: string) => `# pip install "pyjwt[crypto]"
import json, os, jwt

key = jwt.PyJWK(json.loads(os.environ["OSSI_PUBLIC_KEY"])).key
used = set()  # tuotannossa tietokantaan: jti ja vanhenemisaika

def verify_launch(token: str) -> dict:
    """Kirjautumislinkin token -> OSSI-käyttäjä. Heittää virheen, jos token ei kelpaa."""
    c = jwt.decode(token, key, algorithms=["ES256"], issuer="${issuer}", audience="${slug}")
    if c["jti"] in used:
        raise ValueError("Kirjautumislinkki on jo käytetty")
    used.add(c["jti"])
    return {"ossi_id": c["sub"], "name": c["name"], "role": c["role"], "group": c.get("group")}`;

const CLAIMS: [string, string][] = [
  ['iss', 'Aina "ossi".'],
  ['aud', 'Palvelun tunniste. Hylkää token, jos se on jonkin muun palvelun.'],
  ['sub', 'Käyttäjän OSSI-tunniste (numero merkkijonona). Pysyy samana: tallenna käyttäjän tiedot sen alle.'],
  ['name', 'Käyttäjän nimi.'],
  ['role', '"teacher" (henkilökunta) tai "student".'],
  ['group', 'Opiskelijan ryhmä, esim. TVT24. Puuttuu henkilökunnalta ja ryhmättömältä.'],
  ['iat, exp', 'Voimassa 60 sekuntia.'],
  ['jti', 'Yksilöllinen tunniste: hyväksy sama token vain kerran.'],
];

export default function SetupInstructions({ slug, launchUrl, setup }: { slug: string; launchUrl: string; setup: ServiceSetup }) {
  const loginUrl = `${setup.ossiUrl}${launchPath(slug)}`;
  return (
    <div className="min-w-0 space-y-6 text-sm">
      <section className="space-y-3">
        <h3 className="text-base font-semibold">1. Arvot palvelun asetuksiin</h3>
        <p className="text-muted-foreground">
          Palvelu tarvitsee vain OSSIn julkisen avaimen; salaisuuksia ei jaeta. Julkisen avaimen voi näyttää kenelle tahansa.
        </p>
        <Copyable label="Valmiit asetusrivit (esim. .env tai /etc/<palvelu>/env)" value={[
          `OSSI_URL=${setup.ossiUrl}`,
          `OSSI_PUBLIC_KEY='${setup.publicJwk}'`,
          `OSSI_SERVICE_ID=${slug}`,
        ].join('\n')} />
        <p className="text-muted-foreground">
          Avain on heittomerkeissä, koska siinä on lainausmerkkejä. Samat arvot erikseen:
        </p>
        <Copyable label="OSSIn osoite" value={setup.ossiUrl} />
        <Copyable label="Palvelun tunniste (aud)" value={slug} />
        <Copyable label="Julkaisija (iss)" value={setup.issuer} />
        <Copyable label="Julkinen avain (JWK, yksi rivi)" value={setup.publicJwk} />
        <details>
          <summary className="cursor-pointer text-muted-foreground">Sama avain PEM-muodossa tai haettavana osoitteesta</summary>
          <div className="mt-2 space-y-3">
            <Copyable label="Julkinen avain (PEM)" value={setup.publicKeyPem.trim()} />
            <Copyable label="JWKS-osoite" value={setup.jwksUrl} />
            <p className="text-muted-foreground">
              JWKS-osoitteesta haettu avain pysyy ajan tasalla, jos OSSIn avain vaihdetaan. Valitse avain tokenin otsakkeen kid-kentällä.
            </p>
          </div>
        </details>
      </section>

      <section className="space-y-2">
        <h3 className="text-base font-semibold">2. Kirjautuminen</h3>
        <ul className="ml-5 list-disc space-y-1">
          <li>OSSI avaa käyttäjän selaimessa osoitteen <code className="break-all">{launchUrl}</code>, jossa <code>{'{token}'}</code> on kirjautumistoken.</li>
          <li>Palvelu tarkistaa tokenin, kirjaa käyttäjän sisään omalla istunnollaan ja poistaa tokenin osoitteesta.</li>
          <li>Palvelun oma kirjautumispainike vie osoitteeseen <code className="break-all">{loginUrl}</code>. OSSI kirjaa käyttäjän tarvittaessa ensin OSSIin ja palaa palveluun.</li>
          <li>Pidä token osoitteen #-osassa (kuten yllä), niin se ei päädy palvelimen lokeihin.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="text-base font-semibold">3. Token</h3>
        <p>JWT, allekirjoitus {setup.algorithm} (otsakkeessa kid = avaimen tunniste). Sisältö:</p>
        <table className="w-full text-left">
          <tbody>
            {CLAIMS.map(([claim, meaning]) => (
              <tr key={claim} className="border-b align-top last:border-0">
                <th className="py-1 pr-3 font-mono font-medium">{claim}</th>
                <td className="py-1">{meaning}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-muted-foreground">
          Hyväksy vain {setup.algorithm}-allekirjoitus OSSIn avaimella, tarkista iss, aud ja exp, ja hyväksy sama jti vain kerran.
        </p>
      </section>

      <section className="space-y-3">
        <h3 className="text-base font-semibold">4. Esimerkkikoodi</h3>
        <Copyable label="Node.js" value={nodeExample(slug, setup.issuer)} code />
        <Copyable label="Python" value={pythonExample(slug, setup.issuer)} code />
      </section>
    </div>
  );
}
