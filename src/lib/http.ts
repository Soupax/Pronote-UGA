/** Requête vers les serveurs de l'IUT et de l'UGA. Sur le téléphone : le fetch habituel. */
export const http = (url: string, init?: RequestInit): Promise<Response> => fetch(url, init);
