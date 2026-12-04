// The address other systems send external tasks' results to (#80): VITE_EXTERNAL_RESULTS_URL
// when set; in development the gateway's own address; in production /api/external/results of
// the site, which nginx passes to the gateway.
export function externalResultsUrl() {
  const configured = import.meta.env.VITE_EXTERNAL_RESULTS_URL as string | undefined;
  if (configured) return configured;
  const graphql = (import.meta.env.VITE_GRAPHQL_URL as string | undefined) ?? '';
  if (/^https?:\/\/localhost(:\d+)?\//.test(graphql)) return graphql.replace(/\/graphql\/?$/, '/external/results');
  return `${window.location.origin}/api/external/results`;
}
