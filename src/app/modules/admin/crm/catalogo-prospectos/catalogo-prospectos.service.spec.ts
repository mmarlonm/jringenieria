import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { environment } from 'environments/environment';
import { CatalogoProspectosService } from './catalogo-prospectos.service';

describe('CatalogoProspectosService', () => {
    let servicio: CatalogoProspectosService;
    let http: HttpTestingController;
    const base = `${environment.apiUrl}/CatalogoProspectos`;

    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
        servicio = TestBed.inject(CatalogoProspectosService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    it('Listar_manda_solo_los_filtros_con_valor', () => {
        servicio.listar({ texto: '  norte ', estatus: 'Activo', asesorUsuarioId: null, origen: '', soloVencidos: true, page: 2, size: 25 }).subscribe();
        const r = http.expectOne((x) => x.url === base);
        expect(r.request.method).toBe('GET');
        expect(r.request.params.get('texto')).toBe('norte');
        expect(r.request.params.get('estatus')).toBe('Activo');
        expect(r.request.params.get('soloVencidos')).toBe('true');
        expect(r.request.params.get('page')).toBe('2');
        expect(r.request.params.has('asesorUsuarioId')).toBeFalse();
        expect(r.request.params.has('origen')).toBeFalse();
        r.flush({ items: [], total: 0, page: 2, size: 25 });
    });

    it('Listar_manda_el_nombre_de_la_expo', () => {
        servicio.listar({ origen: 'Expo', nombreExpo: 'Expo Pack' }).subscribe();
        const r = http.expectOne((x) => x.url === base);
        expect(r.request.params.get('origen')).toBe('Expo');
        expect(r.request.params.get('nombreExpo')).toBe('Expo Pack');
        r.flush({ items: [], total: 0, page: 1, size: 25 });
    });

    it('Listar_sin_filtros_no_manda_parametros_y_soloVencidos_falso_se_omite', () => {
        servicio.listar({ soloVencidos: false }).subscribe();
        const r = http.expectOne((x) => x.url === base);
        expect(r.request.params.keys().length).toBe(0);
        r.flush({ items: [], total: 0, page: 1, size: 25 });
    });

    it('Resumen_manda_el_asesor_solo_si_hay', () => {
        servicio.resumen().subscribe();
        http.expectOne(`${base}/resumen`).flush({});
        servicio.resumen(7).subscribe();
        http.expectOne(`${base}/resumen?asesorUsuarioId=7`).flush({});
    });

    it('Las_acciones_usan_las_rutas_del_API', () => {
        servicio.obtener(5).subscribe();
        expect(http.expectOne(`${base}/5`).request.method).toBe('GET');

        const ficha = { empresa: 'E', nombreContacto: 'C', origen: 'Expo', unidadNegocioInteres: 'Servicios', asesorUsuarioId: 1 };
        servicio.crear(ficha).subscribe();
        const alta = http.expectOne(base);
        expect(alta.request.method).toBe('POST');
        expect(alta.request.body).toEqual(ficha);

        servicio.actualizar(5, ficha).subscribe();
        expect(http.expectOne(`${base}/5`).request.method).toBe('PUT');

        servicio.agregarSeguimiento(5, { medio: 'Llamada', resultado: 'ok' }).subscribe();
        expect(http.expectOne(`${base}/5/seguimientos`).request.method).toBe('POST');

        servicio.descartar(5, 'sin presupuesto').subscribe();
        const d = http.expectOne(`${base}/5/descartar`);
        expect(d.request.body).toEqual({ motivo: 'sin presupuesto' });

        servicio.reactivar(5).subscribe();
        expect(http.expectOne(`${base}/5/reactivar`).request.method).toBe('POST');

        servicio.convertirALead(5, { necesidadInicial: 'x', sucursalQueRecibe: 'Pachuca' }).subscribe();
        const c = http.expectOne(`${base}/5/convertir-a-lead`);
        expect(c.request.body).toEqual({ necesidadInicial: 'x', sucursalQueRecibe: 'Pachuca' });

        [alta, d, c].forEach((r) => r.flush({}));
        http.match(() => true).forEach((r) => r.flush({}));
    });

    it('No_hay_ningun_metodo_para_borrar_ni_editar_seguimientos', () => {
        const metodos = Object.getOwnPropertyNames(Object.getPrototypeOf(servicio));
        expect(metodos.filter((m) => /borrar|eliminar|delete/i.test(m))).toEqual([]);
        expect(metodos).not.toContain('actualizarSeguimiento');
    });
});
