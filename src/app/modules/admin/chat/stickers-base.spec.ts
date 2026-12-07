import { claveBase, STICKERS_BASE } from './stickers-base';

describe('stickers-base', () => {
    it('claveBase_acepta_solo_claves_del_patron', () => {
        expect(claveBase('base:listo')).toBe('listo');
        expect(claveBase('base:en-camino')).toBe('en-camino');
        expect(claveBase('base:../x')).toBeNull();
        expect(claveBase('base:Listo')).toBeNull();
        expect(claveBase('hola')).toBeNull();
        expect(claveBase('')).toBeNull();
    });

    it('son_12_con_clave_valida_y_unica', () => {
        expect(STICKERS_BASE.length).toBe(12);
        expect(STICKERS_BASE.every(s => claveBase('base:' + s.clave) === s.clave && !!s.nombre)).toBeTrue();
        expect(new Set(STICKERS_BASE.map(s => s.clave)).size).toBe(12);
    });
});
