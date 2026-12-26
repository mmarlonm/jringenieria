import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { ordenDetalleFixture } from '../almacen.fixtures';
import { AlmacenService } from '../almacen.service';
import { Almacen, AlmacenPermisos, PendienteReflejar, RecepcionDetalle } from '../almacen.types';
import { MotivoDialogData, MotivoDialogResult } from '../motivo-dialog/motivo-dialog.component';
import { PendientesReflejarComponent } from './pendientes-reflejar.component';

function pendiente(parcial: Partial<PendienteReflejar> = {}): PendienteReflejar {
    return {
        idRecepcion: 55,
        idSolicitud: 1234,
        folioOC: 'OC-1234',
        proveedor: 'Proveedor Ficticio SA de CV',
        sucursal: 'Querétaro',
        razonSocial: 'Empresa Ficticia SA de CV',
        fechaRecepcionUtc: '2026-12-22T16:30:00Z',
        recibioNombre: 'Usuario Ficticio',
        diasPendiente: 4,
        sinFactura: true,
        ...parcial
    };
}

const PERMISOS: AlmacenPermisos = {
    registrar: true,
    autorizar: false,
    compromisos: false,
    devoluciones: false,
    reflejo: true,
    alertas: false,
    catalogo: false,
    facturasRegistrar: false,
    facturasRevisar: false,
    importar: false
};

const ALMACENES: Almacen[] = [{ idAlmacen: 3, codigoContpaq: 3, nombre: 'El Carmen', sucursal: 'Monterrey', activo: true }];

describe('PendientesReflejarComponent', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;

    async function montar(
        filas: PendienteReflejar[] = [pendiente()],
        opciones: { error?: HttpErrorResponse; permisos?: AlmacenPermisos; catalogoFalla?: boolean } = {}
    ): Promise<{ fixture: ComponentFixture<PendientesReflejarComponent>; cmp: PendientesReflejarComponent }> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', [
            'listarPendientesReflejar',
            'marcarReflejado',
            'misPermisos',
            'sucursalesAlmacen'
        ]);
        servicio.listarPendientesReflejar.and.returnValue(opciones.error ? throwError(() => opciones.error) : of(filas));
        servicio.misPermisos.and.returnValue(of(opciones.permisos ?? PERMISOS));
        servicio.sucursalesAlmacen.and.returnValue(
            opciones.catalogoFalla
                ? throwError(() => new HttpErrorResponse({ status: 500 }))
                : of(ALMACENES.flatMap((a) => (a.sucursal ? [a.sucursal] : [])))
        );

        await TestBed.configureTestingModule({
            imports: [PendientesReflejarComponent, NoopAnimationsModule],
            providers: [provideRouter([]), { provide: AlmacenService, useValue: servicio }]
        }).compileComponents();

        const fixture = TestBed.createComponent(PendientesReflejarComponent);
        fixture.detectChanges();
        return { fixture, cmp: fixture.componentInstance };
    }

    function texto(fixture: ComponentFixture<PendientesReflejarComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    function espiarDialogo(
        fixture: ComponentFixture<PendientesReflejarComponent>,
        resultado: MotivoDialogResult | undefined
    ): jasmine.Spy {
        // El componente standalone importa MatDialogModule: su MatDialog es el del inyector del fixture.
        return spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => of(resultado)
        } as MatDialogRef<unknown, MotivoDialogResult | undefined>);
    }

    it('Carga_al_iniciar_y_muestra_folio_dias_y_sin_factura', async () => {
        const { fixture } = await montar([pendiente(), pendiente({ idRecepcion: 56, folioOC: 'OC-1300', diasPendiente: 9, sinFactura: false })]);

        expect(servicio.listarPendientesReflejar).toHaveBeenCalledOnceWith({
            sucursal: undefined,
            desde: undefined,
            hasta: undefined
        });
        const t = texto(fixture);
        expect(t).toContain('OC-1234');
        expect(t).toContain('OC-1300');
        expect(t).toContain('Sin factura');
        expect(t).toContain('9 días');
        expect(t).toContain('4 días');
    });

    it('Un_dia_se_escribe_en_singular', async () => {
        const { fixture } = await montar([pendiente({ diasPendiente: 1 })]);

        expect(texto(fixture)).toContain('1 día');
        expect(texto(fixture)).not.toContain('1 días');
    });

    it('Filtra_por_sucursal_y_por_fechas', async () => {
        const { cmp } = await montar();
        servicio.listarPendientesReflejar.calls.reset();
        servicio.listarPendientesReflejar.and.returnValue(of([]));

        cmp.filtroSucursal = 'Querétaro';
        cmp.filtroDesde = '2026-12-01';
        cmp.filtroHasta = '2026-12-31';
        cmp.aplicarFiltros();

        expect(servicio.listarPendientesReflejar).toHaveBeenCalledOnceWith({
            sucursal: 'Querétaro',
            desde: '2026-12-01',
            hasta: '2026-12-31'
        });
    });

    it('Un_rango_de_fechas_invertido_no_consulta_y_avisa', async () => {
        const { cmp } = await montar();
        servicio.listarPendientesReflejar.calls.reset();

        cmp.filtroDesde = '2026-12-31';
        cmp.filtroHasta = '2026-12-01';
        cmp.aplicarFiltros();

        expect(servicio.listarPendientesReflejar).not.toHaveBeenCalled();
        expect(cmp.errorAccion).toContain('fecha inicial');
    });

    it('Las_sucursales_salen_del_catalogo_y_de_las_filas_cargadas', async () => {
        const { cmp } = await montar([pendiente({ sucursal: 'Querétaro' }), pendiente({ idRecepcion: 9, sucursal: 'querétaro' })]);

        expect(cmp.opcionesSucursal).toEqual(['Monterrey', 'Querétaro']);
    });

    it('Si_falla_el_catalogo_las_sucursales_salen_solo_de_las_filas_y_la_lista_sigue', async () => {
        const { cmp } = await montar([pendiente({ sucursal: 'Querétaro' })], { catalogoFalla: true });

        expect(cmp.errorMensaje).toBeNull();
        expect(cmp.pendientes.length).toBe(1);
        expect(cmp.opcionesSucursal).toEqual(['Querétaro']);
    });

    it('Limpiar_quita_los_filtros_y_vuelve_a_consultar', async () => {
        const { cmp } = await montar();
        cmp.filtroSucursal = 'x';
        cmp.filtroDesde = '2026-12-01';
        cmp.filtroHasta = '2026-12-02';
        servicio.listarPendientesReflejar.calls.reset();
        servicio.listarPendientesReflejar.and.returnValue(of([]));

        cmp.limpiarFiltros();

        expect(servicio.listarPendientesReflejar).toHaveBeenCalledOnceWith({
            sucursal: undefined,
            desde: undefined,
            hasta: undefined
        });
    });

    it('Muestra_el_estado_vacio', async () => {
        const { fixture } = await montar([]);

        expect(texto(fixture)).toContain('No hay recepciones pendientes de reflejar');
    });

    it('Muestra_el_error_del_API_y_Reintentar_vuelve_a_consultar', async () => {
        const { fixture, cmp } = await montar([], {
            error: new HttpErrorResponse({ status: 500, error: { mensaje: 'No se pudo consultar el tablero.' } })
        });
        expect(texto(fixture)).toContain('No se pudo consultar el tablero.');

        servicio.listarPendientesReflejar.calls.reset();
        servicio.listarPendientesReflejar.and.returnValue(of([pendiente()]));
        cmp.cargar();

        expect(cmp.errorMensaje).toBeNull();
        expect(cmp.pendientes.length).toBe(1);
    });

    it('Marcar_pide_el_folio_opcional_llama_al_API_y_quita_la_fila_sin_recargar', async () => {
        const { fixture, cmp } = await montar([pendiente(), pendiente({ idRecepcion: 56, folioOC: 'OC-1300' })]);
        const abrir = espiarDialogo(fixture, { confirmado: true, texto: 'COM-12345' });
        servicio.marcarReflejado.and.returnValue(of(ordenDetalleFixture().recepciones[0] as RecepcionDetalle));
        servicio.listarPendientesReflejar.calls.reset();

        cmp.marcar(cmp.pendientes[0]);
        fixture.detectChanges();

        const data = abrir.calls.mostRecent().args[1]?.data as MotivoDialogData;
        expect(data.requerido).toBeFalse();
        expect(data.maxCaracteres).toBe(50);
        expect(servicio.marcarReflejado).toHaveBeenCalledOnceWith(55, 'COM-12345');
        expect(cmp.pendientes.map((p) => p.idRecepcion)).toEqual([56]);
        expect(servicio.listarPendientesReflejar).not.toHaveBeenCalled();
        expect(texto(fixture)).toContain('Recepción #55 marcada como reflejada en CONTPAQi.');
    });

    it('Marcar_sin_folio_manda_null', async () => {
        const { fixture, cmp } = await montar();
        espiarDialogo(fixture, { confirmado: true, texto: '' });
        servicio.marcarReflejado.and.returnValue(of(ordenDetalleFixture().recepciones[0]));

        cmp.marcar(cmp.pendientes[0]);

        expect(servicio.marcarReflejado).toHaveBeenCalledOnceWith(55, null);
    });

    it('Si_se_cancela_el_dialogo_no_llama_al_API', async () => {
        const { fixture, cmp } = await montar();
        espiarDialogo(fixture, undefined);

        cmp.marcar(cmp.pendientes[0]);

        expect(servicio.marcarReflejado).not.toHaveBeenCalled();
        expect(cmp.pendientes.length).toBe(1);
    });

    it('Un_409_muestra_el_mensaje_y_recarga_la_lista', async () => {
        const { fixture, cmp } = await montar();
        espiarDialogo(fixture, { confirmado: true, texto: '' });
        servicio.marcarReflejado.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 409, error: { mensaje: 'La recepción ya estaba marcada.' } }))
        );
        servicio.listarPendientesReflejar.calls.reset();
        servicio.listarPendientesReflejar.and.returnValue(of([]));

        cmp.marcar(cmp.pendientes[0]);
        fixture.detectChanges();

        expect(servicio.listarPendientesReflejar).toHaveBeenCalledTimes(1);
        expect(texto(fixture)).toContain('La recepción ya estaba marcada.');
    });

    it('Otro_error_muestra_el_mensaje_y_conserva_la_fila', async () => {
        const { fixture, cmp } = await montar();
        espiarDialogo(fixture, { confirmado: true, texto: '' });
        servicio.marcarReflejado.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 500, error: { mensaje: 'No se pudo guardar.' } }))
        );

        cmp.marcar(cmp.pendientes[0]);
        fixture.detectChanges();

        expect(texto(fixture)).toContain('No se pudo guardar.');
        expect(cmp.pendientes.length).toBe(1);
        expect(cmp.marcando.size).toBe(0);
    });

    it('Un_error_al_marcar_limpia_el_aviso_de_exito_anterior', async () => {
        const { fixture, cmp } = await montar([pendiente(), pendiente({ idRecepcion: 56, folioOC: 'OC-1300' })]);
        espiarDialogo(fixture, { confirmado: true, texto: '' });
        servicio.marcarReflejado.and.returnValues(
            of(ordenDetalleFixture().recepciones[0] as RecepcionDetalle),
            throwError(() => new HttpErrorResponse({ status: 500, error: { mensaje: 'No se pudo guardar.' } }))
        );

        cmp.marcar(cmp.pendientes[0]);
        fixture.detectChanges();
        expect(texto(fixture)).toContain('Recepción #55 marcada como reflejada en CONTPAQi.');

        cmp.marcar(cmp.pendientes[0]);
        fixture.detectChanges();

        expect(cmp.avisoMensaje).toBeNull();
        expect(texto(fixture)).toContain('No se pudo guardar.');
        expect(texto(fixture)).not.toContain('marcada como reflejada en CONTPAQi.');
    });

    it('Un_404_al_marcar_muestra_el_mensaje_y_recarga_la_lista', async () => {
        const { fixture, cmp } = await montar();
        espiarDialogo(fixture, { confirmado: true, texto: '' });
        servicio.marcarReflejado.and.returnValue(
            throwError(() => new HttpErrorResponse({ status: 404, error: { mensaje: 'La recepción ya no existe.' } }))
        );
        servicio.listarPendientesReflejar.calls.reset();
        servicio.listarPendientesReflejar.and.returnValue(of([]));

        cmp.marcar(cmp.pendientes[0]);
        fixture.detectChanges();

        expect(servicio.listarPendientesReflejar).toHaveBeenCalledTimes(1);
        expect(texto(fixture)).toContain('La recepción ya no existe.');
    });

    it('El_doble_clic_marca_una_sola_vez', async () => {
        const { fixture, cmp } = await montar();
        espiarDialogo(fixture, { confirmado: true, texto: '' });
        servicio.marcarReflejado.and.returnValue(new Subject<RecepcionDetalle>());

        cmp.marcar(cmp.pendientes[0]);
        cmp.marcar(cmp.pendientes[0]);

        expect(servicio.marcarReflejado).toHaveBeenCalledTimes(1);
    });

    it('Sin_el_permiso_de_reflejo_no_se_ofrece_marcar', async () => {
        const { fixture } = await montar([pendiente()], { permisos: { ...PERMISOS, reflejo: false } });

        expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid="btn-marcar-reflejada"]')).toBeNull();
    });

    it('Con_el_permiso_se_ofrece_marcar_en_escritorio_y_en_movil', async () => {
        const { fixture } = await montar();

        expect((fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="btn-marcar-reflejada"]').length).toBe(1);
        expect(
            (fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="btn-marcar-reflejada-movil"]').length
        ).toBe(1);
    });

    it('Abrir_la_OC_navega_a_su_detalle', async () => {
        const { cmp } = await montar();
        const navegar = spyOn(TestBed.inject(Router), 'navigate').and.returnValue(Promise.resolve(true));

        cmp.abrirOrden(cmp.pendientes[0]);

        expect(navegar).toHaveBeenCalledOnceWith(['/administration/almacen/orden', 1234]);
    });

    it('El_color_de_los_dias_crece_con_la_antiguedad', async () => {
        const { cmp } = await montar();

        expect(cmp.claseDias(1)).not.toBe(cmp.claseDias(3));
        expect(cmp.claseDias(3)).not.toBe(cmp.claseDias(7));
        expect(cmp.claseDias(2)).toBe(cmp.claseDias(0));
        expect(cmp.claseDias(30)).toBe(cmp.claseDias(7));
    });
});
