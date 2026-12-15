import { TestBed } from '@angular/core/testing';
import { FUSE_CONFIG } from '@fuse/services/config/config.constants';
import { FuseConfigService } from '@fuse/services/config/config.service';
import { take } from 'rxjs';

const CLAVE = 'jr.scheme';

function crear(inicial: any = { scheme: 'light', layout: 'classy' }): FuseConfigService {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: FUSE_CONFIG, useValue: inicial }] });
    return TestBed.inject(FuseConfigService);
}
function actual(s: FuseConfigService): any {
    let v: any;
    s.config$.pipe(take(1)).subscribe(c => (v = c));
    return v;
}

describe('FuseConfigService — recordar el modo claro/oscuro', () => {
    beforeEach(() => localStorage.removeItem(CLAVE));
    afterEach(() => localStorage.removeItem(CLAVE));

    it('Guarda_el_modo_elegido', () => {
        const s = crear();
        s.config = { scheme: 'dark' };
        expect(localStorage.getItem(CLAVE)).toBe('dark');
    });

    it('Arranca_con_el_modo_guardado', () => {
        localStorage.setItem(CLAVE, 'dark');
        const s = crear();
        expect(actual(s).scheme).toBe('dark');
    });

    it('Sin_nada_guardado_usa_el_modo_de_la_configuracion', () => {
        const s = crear({ scheme: 'light' });
        expect(actual(s).scheme).toBe('light');
    });

    it('Ignora_un_valor_guardado_invalido', () => {
        localStorage.setItem(CLAVE, 'morado');
        const s = crear({ scheme: 'light' });
        expect(actual(s).scheme).toBe('light');
    });

    it('Cambiar_otra_opcion_no_toca_lo_guardado', () => {
        localStorage.setItem(CLAVE, 'dark');
        const s = crear();
        s.config = { theme: 'theme-teal' };
        expect(localStorage.getItem(CLAVE)).toBe('dark');
        expect(actual(s).scheme).toBe('dark');
    });
});
