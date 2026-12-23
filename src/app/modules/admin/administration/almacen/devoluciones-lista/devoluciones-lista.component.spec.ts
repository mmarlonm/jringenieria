import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { devolucionFixture } from '../almacen.fixtures';
import { AlmacenService } from '../almacen.service';
import { AlmacenPermisos, Devolucion, PaginaAlmacen } from '../almacen.types';
import { DevolucionDialogData, DevolucionDialogResult } from '../devolucion-dialog/devolucion-dialog.component';
import { DevolucionesListaComponent } from './devoluciones-lista.component';

function pagina(items: Devolucion[], total = items.length, pag = 1, tam = 25): PaginaAlmacen<Devolucion> {
    return { total, pagina: pag, tam, items };
}

const PERMISOS: AlmacenPermisos = {
    registrar: true,
    autorizar: false,
    compromisos: true,
    devoluciones: true,
    reflejo: false,
    alertas: false,
    catalogo: false,
    facturasRegistrar: false,
    facturasRevisar: false,
    importar: false
};

describe('DevolucionesListaComponent', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;

    async function montar(
        respuesta: PaginaAlmacen<Devolucion> = pagina([devolucionFixture()]),
        opciones: { error?: HttpErrorResponse; permisos?: AlmacenPermisos | HttpErrorResponse } = {}
    ): Promise<{ fixture: ComponentFixture<DevolucionesListaComponent>; cmp: DevolucionesListaComponent }> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', ['listarDevoluciones', 'misPermisos']);
        servicio.listarDevoluciones.and.returnValue(opciones.error ? throwError(() => opciones.error) : of(respuesta));
        const permisos = opciones.permisos ?? PERMISOS;
        servicio.misPermisos.and.returnValue(
            permisos instanceof HttpErrorResponse ? throwError(() => permisos) : of(permisos)
        );

        await TestBed.configureTestingModule({
            imports: [DevolucionesListaComponent, NoopAnimationsModule],
            providers: [{ provide: AlmacenService, useValue: servicio }]
        }).compileComponents();

        const fixture = TestBed.createComponent(DevolucionesListaComponent);
        fixture.detectChanges();
        return { fixture, cmp: fixture.componentInstance };
    }

    function texto(fixture: ComponentFixture<DevolucionesListaComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    it('Carga_la_primera_pagina_al_iniciar_y_muestra_las_devoluciones', async () => {
        const { fixture } = await montar(
            pagina([devolucionFixture(), devolucionFixture({ idDevolucion: 8, motivo: 'Calidad', estatus: 'EnviadaProveedor' })])
        );

        expect(servicio.listarDevoluciones).toHaveBeenCalledOnceWith({
            estatus: undefined,
            proveedor: undefined,
            pagina: 1,
            tam: 25
        });
        const t = texto(fixture);
        expect(t).toContain('OC-1234');
        expect(t).toContain('INT-0001');
        expect(t).toContain('Mercancía dañada');
        expect(t).toContain('Enviada al proveedor');
    });

    it('Filtrar_por_estatus_y_proveedor_vuelve_a_la_pagina_1', async () => {
        const { cmp } = await montar(pagina([devolucionFixture()], 80, 3, 25));
        servicio.listarDevoluciones.calls.reset();
        servicio.listarDevoluciones.and.returnValue(of(pagina([])));

        cmp.filtroEstatus = 'Abierta';
        cmp.filtroProveedor = '  Ficticio ';
        cmp.aplicarFiltros();

        expect(servicio.listarDevoluciones).toHaveBeenCalledOnceWith({
            estatus: 'Abierta',
            proveedor: 'Ficticio',
            pagina: 1,
            tam: 25
        });
    });

    it('Limpiar_quita_los_filtros', async () => {
        const { cmp } = await montar();
        cmp.filtroEstatus = 'Resuelta';
        cmp.filtroProveedor = 'x';
        servicio.listarDevoluciones.calls.reset();
        servicio.listarDevoluciones.and.returnValue(of(pagina([])));

        cmp.limpiarFiltros();

        expect(cmp.filtroEstatus).toBe('');
        expect(cmp.filtroProveedor).toBe('');
        expect(servicio.listarDevoluciones).toHaveBeenCalledOnceWith({
            estatus: undefined,
            proveedor: undefined,
            pagina: 1,
            tam: 25
        });
    });

    it('Cambiar_de_pagina_pide_esa_pagina_con_su_tamano', async () => {
        const { cmp } = await montar(pagina([devolucionFixture()], 80, 1, 25));
        servicio.listarDevoluciones.calls.reset();
        servicio.listarDevoluciones.and.returnValue(of(pagina([], 80, 2, 10)));

        cmp.alCambiarPagina({ pageIndex: 1, pageSize: 10, length: 80 });

        expect(servicio.listarDevoluciones.calls.mostRecent().args[0]).toEqual({
            estatus: undefined,
            proveedor: undefined,
            pagina: 2,
            tam: 10
        });
    });

    it('Muestra_el_estado_vacio_cuando_no_hay_devoluciones', async () => {
        const { fixture } = await montar(pagina([]));

        expect(texto(fixture)).toContain('No se encontraron devoluciones');
    });

    it('Muestra_el_error_del_API_y_Reintentar_vuelve_a_pedir', async () => {
        const { fixture, cmp } = await montar(pagina([]), {
            error: new HttpErrorResponse({ status: 500, error: { mensaje: 'No se pudo consultar.' } })
        });
        expect(texto(fixture)).toContain('No se pudo consultar.');

        servicio.listarDevoluciones.calls.reset();
        servicio.listarDevoluciones.and.returnValue(of(pagina([devolucionFixture()])));
        cmp.cargar();

        expect(servicio.listarDevoluciones).toHaveBeenCalledTimes(1);
        expect(cmp.errorMensaje).toBeNull();
        expect(cmp.devoluciones.length).toBe(1);
    });

    it('Abrir_una_devolucion_abre_el_dialogo_con_el_permiso_del_usuario', async () => {
        const { fixture, cmp } = await montar();
        const abrir = spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => of(undefined)
        } as MatDialogRef<unknown, DevolucionDialogResult>);

        cmp.abrir(cmp.devoluciones[0]);

        const data = abrir.calls.mostRecent().args[1]?.data as DevolucionDialogData;
        expect(data.devolucion.idDevolucion).toBe(7);
        expect(data.puedeGestionar).toBeTrue();
    });

    it('Sin_el_permiso_de_devoluciones_el_dialogo_no_permite_gestionar', async () => {
        const { fixture, cmp } = await montar(pagina([devolucionFixture()]), { permisos: { ...PERMISOS, devoluciones: false } });
        const abrir = spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => of(undefined)
        } as MatDialogRef<unknown, DevolucionDialogResult>);

        cmp.abrir(cmp.devoluciones[0]);

        expect((abrir.calls.mostRecent().args[1]?.data as DevolucionDialogData).puedeGestionar).toBeFalse();
    });

    it('Si_no_se_pueden_leer_los_permisos_no_se_ofrece_gestionar', async () => {
        const { fixture, cmp } = await montar(pagina([devolucionFixture()]), {
            permisos: new HttpErrorResponse({ status: 403 })
        });
        const abrir = spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => of(undefined)
        } as MatDialogRef<unknown, DevolucionDialogResult>);

        cmp.abrir(cmp.devoluciones[0]);

        expect((abrir.calls.mostRecent().args[1]?.data as DevolucionDialogData).puedeGestionar).toBeFalse();
    });

    it('Tras_cambiar_el_estatus_recarga_la_lista_y_muestra_el_aviso', async () => {
        const { fixture, cmp } = await montar();
        spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () =>
                of({ recargar: true, mensaje: 'Devolución #7 actualizada: Resuelta.', devolucion: devolucionFixture({ estatus: 'Resuelta' }) })
        } as MatDialogRef<unknown, DevolucionDialogResult>);
        servicio.listarDevoluciones.calls.reset();

        cmp.abrir(cmp.devoluciones[0]);
        fixture.detectChanges();

        expect(servicio.listarDevoluciones).toHaveBeenCalledTimes(1);
        expect(cmp.avisoMensaje).toBe('Devolución #7 actualizada: Resuelta.');
        expect(cmp.avisoTipo).toBe('ok');
        const aviso = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="aviso-devoluciones"]')!;
        expect(aviso.className).toContain('emerald');
        expect(aviso.getAttribute('role')).toBe('status');
    });

    it('Un_409_desde_el_dialogo_muestra_el_aviso_como_alerta_y_no_como_exito', async () => {
        const { fixture, cmp } = await montar();
        spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => of({ recargar: true, mensaje: 'La devolución ya estaba cancelada.' })
        } as MatDialogRef<unknown, DevolucionDialogResult>);
        servicio.listarDevoluciones.calls.reset();

        cmp.abrir(cmp.devoluciones[0]);
        fixture.detectChanges();

        expect(servicio.listarDevoluciones).toHaveBeenCalledTimes(1);
        expect(cmp.avisoTipo).toBe('alerta');
        const aviso = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="aviso-devoluciones"]')!;
        expect(aviso.textContent).toContain('La devolución ya estaba cancelada.');
        expect(aviso.className).toContain('amber');
        expect(aviso.className).not.toContain('emerald');
        expect(aviso.getAttribute('role')).toBe('alert');
    });

    it('Si_se_cierra_el_dialogo_sin_cambios_no_recarga', async () => {
        const { fixture, cmp } = await montar();
        spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => of(undefined)
        } as MatDialogRef<unknown, DevolucionDialogResult>);
        servicio.listarDevoluciones.calls.reset();

        cmp.abrir(cmp.devoluciones[0]);

        expect(servicio.listarDevoluciones).not.toHaveBeenCalled();
    });
});
