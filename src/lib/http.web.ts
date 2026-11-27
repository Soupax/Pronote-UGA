import { desktop } from './desktop';

/**
 * Sur ordinateur, la requête part d'Electron, comme depuis le téléphone : un navigateur la bloquerait
 * (CORS). Dans un simple navigateur (aperçu de développement), c'est le fetch habituel.
 */
export async function http(url: string, init: RequestInit = {}): Promise<Response> {
  if (!desktop) return fetch(url, init);
  const { signal } = init;
  signal?.throwIfAborted();
  const call = desktop.fetch({
    url,
    method: init.method ?? 'GET',
    headers: init.headers ? Object.fromEntries(new Headers(init.headers)) : undefined,
    body: typeof init.body === 'string' ? init.body : undefined,
  });
  call.catch(() => {}); // échec après l'abandon : déjà signalé à l'appelant
  // Le délai reste celui de l'appelant : la réponse arrivée trop tard est ignorée.
  const r = signal
    ? await Promise.race([call, new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }))])
    : await call;
  const empty = r.status === 204 || r.status === 205 || r.status === 304;
  return new Response(empty ? null : r.body, { status: r.status });
}
