/** Paquete inicial de stickers: SVG propios en `src/assets/stickers/{clave}.svg`. Se envían como `base:{clave}`. */
export const STICKERS_BASE: ReadonlyArray<{ clave: string; nombre: string }> = [
    { clave: 'listo', nombre: '¡Listo!' },
    { clave: 'gracias', nombre: 'Gracias' },
    { clave: 'revisando', nombre: 'Revisando' },
    { clave: 'en-camino', nombre: 'En camino' },
    { clave: 'autorizado', nombre: 'Autorizado' },
    { clave: 'urgente', nombre: 'Urgente' },
    { clave: 'buen-trabajo', nombre: 'Buen trabajo' },
    { clave: 'va', nombre: 'Va' },
    { clave: 'llamada', nombre: 'Llamada' },
    { clave: 'en-junta', nombre: 'En junta' },
    { clave: 'enviado', nombre: 'Enviado' },
    { clave: 'ok', nombre: 'Ok' }
];

/** Mismo patrón que el API: `base:listo` → `listo`; cualquier otra cosa → null (nunca se arma una ruta con ella). */
export function claveBase(contenido: string | null | undefined): string | null {
    const m = /^base:([a-z0-9-]{1,40})$/.exec(contenido ?? '');
    return m ? m[1] : null;
}

/** Ruta relativa (sin `/` inicial, por GitHub Pages) del SVG de un sticker base. */
export const rutaStickerBase = (clave: string): string => `assets/stickers/${clave}.svg`;
