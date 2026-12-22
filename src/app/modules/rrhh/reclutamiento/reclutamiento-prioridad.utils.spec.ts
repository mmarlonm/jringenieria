import { infoPrioridad, PRIORIDADES, vacanteAbierta } from './reclutamiento-prioridad.utils';

describe('reclutamiento-prioridad.utils', () => {
    it('el semáforo va de Alta a Baja, en el orden en que se atienden', () => {
        expect(PRIORIDADES.map((p) => p.valor)).toEqual(['Alta', 'Media', 'Baja']);
    });

    it('cada prioridad tiene su color: Alta rojo, Media ámbar, Baja verde', () => {
        expect(infoPrioridad('Alta').punto).toContain('bg-red-500');
        expect(infoPrioridad('Media').punto).toContain('bg-amber-500');
        expect(infoPrioridad('Baja').punto).toContain('bg-emerald-500');
    });

    it('cada prioridad trae su etiqueta y una ayuda para el tooltip', () => {
        for (const p of PRIORIDADES) {
            expect(p.etiqueta).toBe(p.valor);
            expect(p.ayuda.length).toBeGreaterThan(10);
            expect(p.chip).toContain('dark:'); // legible también en modo oscuro
        }
    });

    it('un valor desconocido, vacío o nulo se muestra como Media', () => {
        expect(infoPrioridad(undefined).valor).toBe('Media');
        expect(infoPrioridad(null).valor).toBe('Media');
        expect(infoPrioridad('').valor).toBe('Media');
        expect(infoPrioridad('Urgente').valor).toBe('Media');
    });

    it('Borrador, EnAprobacion, Aprobada y Publicada están abiertas', () => {
        for (const estatus of ['Borrador', 'EnAprobacion', 'Aprobada', 'Publicada']) {
            expect(vacanteAbierta(estatus)).withContext(estatus).toBeTrue();
        }
    });

    it('Cubierta y Cancelada ya no se atienden', () => {
        expect(vacanteAbierta('Cubierta')).toBeFalse();
        expect(vacanteAbierta('Cancelada')).toBeFalse();
    });
});
