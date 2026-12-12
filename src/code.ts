/** Huishoudcode: 6 tot 12 cijfers, door de maker zelf gekozen. */
export const validCode = (c: unknown): c is string => typeof c === 'string' && /^\d{6,12}$/.test(c);
export const randomCode = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)).padStart(6, '0') +
  String(crypto.getRandomValues(new Uint32Array(1))[0] % 100).padStart(2, '0');

/** Maximaal aantal foute pogingen per IP-adres per tijdvak van 10 minuten. */
export const MAX_FAILS = 15;
export const BUCKET_MS = 10 * 60 * 1000;
