import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PageEvent } from '@angular/material/paginator';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Observable, Subject, of, throwError } from 'rxjs';
import { facturaResumenFixture } from '../../almacen.fixtures';
import { AlmacenService } from '../../almacen.service';
import { Almacen, AlmacenPermisos, FacturaResumen, PaginaAlmacen } from '../../almacen.types';
import { FacturasPorRevisarComponent } from './facturas-por-revisar.component';

function pagina(items: FacturaResumen[], total = items.length, pag = 1, tam = 25): PaginaAlmacen<FacturaResumen> {
    return { total, pagina: pag, tam, items };
}

const PERMISOS: AlmacenPermisos = {
    registrar: true,
    autorizar: false,
    compromisos: false,
    devoluciones: false,
    reflejo: false,
    alertas: false,
    catalogo: false,
    facturasRegistrar: true,
    facturasRevisar: true,
    importar: false
};

const ALMACENES: Almacen[] = [
    { idAlmacen: 3, codigoContpaq: 3, nombre: 'El Carmen', sucursal: 'Querétaro', activo: true },
    { idAlmacen: 6, codigoContpaq: 6, nombre: 'Puebla', sucursal: 'Puebla', activo: true }
];

describe('FacturasPorRevisarComponent (F2)', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;

    async function montar(
        respuesta: PaginaAlmacen<FacturaResumen> = pagina([facturaResumenFixture()]),
        opciones: {
            error?: HttpErrorResponse;
            almacenes?: Almacen[];
            errorCatalogo?: HttpErrorResponse;
            permisos?: Observable<AlmacenPermisos>;
        } = {}
    ): Promise<ComponentFixture<FacturasPorRevisarComponent>> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', [
            'listarFacturas',
            'sucursalesAlmacen',
            'misPermisos'
        ]);
        servicio.listarFacturas.and.returnValue(opciones.error ? throwError(() => opciones.error) : of(respuesta));
        servicio.sucursalesAlmacen.and.returnValue(
            opciones.errorCatalogo
                ? throwError(() => opciones.errorCatalogo)
                : of((opciones.almacenes ?? ALMACENES).flatMap((a) => (a.sucursal ? [a.sucursal] : [])))
        );
        servicio.misPermisos.and.returnValue(opciones.permisos ?? of(PERMISOS));

        await TestBed.configureTestingModule({
            imports: [FacturasPorRevisarComponent, NoopAnimationsModule],
            providers: [{ provide: AlmacenService, useValue: servicio }]
        }).compileComponents();

        const fixture = TestBed.createComponent(FacturasPorRevisarComponent);
        fixture.detectChanges();
        return fixture;
    }

    function texto(fixture: ComponentFixture<FacturasPorRevisarComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    it('Abrir_el_detalle_espera_los_permisos_si_todavia_no_llegan', async () => {
        const permisos = new Subject<AlmacenPermisos>();
        const fixture = await montar(undefined, { permisos });
        const abrir = spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => of(undefined)
        } as MatDialogRef<unknown, unknown>);

        fixture.componentInstance.abrirDetalle(facturaResumenFixture());
        expect(abrir).not.toHaveBeenCalled();

        permisos.next({ ...PERMISOS, facturasRegistrar: true, facturasRevisar: true });

        expect(abrir).toHaveBeenCalledTimes(1);
        const data = abrir.calls.mostRecent().args[1]?.data as { permisos: { facturasRegistrar: boolean; facturasRevisar: boolean } };
        expect(data.permisos).toEqual({ facturasRegistrar: true, facturasRevisar: true });
    });

    it('Dos_clics_antes_de_que_lleguen_los_permisos_abren_un_solo_dialogo_con_la_ultima_factura', async () => {
        const permisos = new Subject<AlmacenPermisos>();
        const fixture = await montar(undefined, { permisos });
        const abrir = spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => of(undefined)
        } as MatDialogRef<unknown, unknown>);

        fixture.componentInstance.abrirDetalle(facturaResumenFixture({ idFactura: 31 }));
        fixture.componentInstance.abrirDetalle(facturaResumenFixture({ idFactura: 32 }));
        permisos.next({ ...PERMISOS, facturasRegistrar: true, facturasRevisar: true });

        expect(abrir).toHaveBeenCalledTimes(1);
        expect((abrir.calls.mostRecent().args[1]?.data as { idFactura: number }).idFactura).toBe(32);
    });

    it('Si_se_destruye_el_componente_antes_de_que_lleguen_los_permisos_no_se_abre_el_dialogo', async () => {
        const permisos = new Subject<AlmacenPermisos>();
        const fixture = await montar(undefined, { permisos });
        const abrir = spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => of(undefined)
        } as MatDialogRef<unknown, unknown>);

        fixture.componentInstance.abrirDetalle(facturaResumenFixture());
        fixture.destroy();
        permisos.next({ ...PERMISOS, facturasRegistrar: true, facturasRevisar: true });

        expect(abrir).not.toHaveBeenCalled();
    });

    it('Abrir_el_detalle_sin_permisos_del_servidor_abre_sin_botones_de_accion', async () => {
        const fixture = await montar(undefined, { permisos: throwError(() => new HttpErrorResponse({ status: 500 })) });
        const abrir = spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => of(undefined)
        } as MatDialogRef<unknown, unknown>);

        fixture.componentInstance.abrirDetalle(facturaResumenFixture());

        const data = abrir.calls.mostRecent().args[1]?.data as { permisos: { facturasRegistrar: boolean; facturasRevisar: boolean } };
        expect(data.permisos).toEqual({ facturasRegistrar: false, facturasRevisar: false });
    });

    it('La_pestana_de_facturas_por_revisar_llama_al_servicio_con_el_estatus', async () => {
        const fixture = await montar();

        expect(servicio.listarFacturas).toHaveBeenCalledOnceWith({
            estatus: 'PendienteRevision',
            texto: undefined,
            sucursal: undefined,
            pagina: 1,
            tam: 25
        });
        expect(texto(fixture)).toContain('A-1042');
        expect(texto(fixture)).toContain('Proveedor Ficticio SA de CV');
        expect(texto(fixture)).toContain('OC-1234');
    });

    it('Los_filtros_de_facturas_por_revisar_pasan_texto_y_sucursal', async () => {
        const fixture = await montar(pagina([facturaResumenFixture()], 80, 3, 25));
        servicio.listarFacturas.calls.reset();
        servicio.listarFacturas.and.returnValue(of(pagina([])));

        const cmp = fixture.componentInstance;
        cmp.filtroTexto = '  1042  ';
        cmp.filtroSucursal = 'Querétaro';
        cmp.aplicarFiltros();

        expect(servicio.listarFacturas).toHaveBeenCalledOnceWith({
            estatus: 'PendienteRevision',
            texto: '1042',
            sucursal: 'Querétaro',
            pagina: 1,
            tam: 25
        });
    });

    it('Cambiar_de_pagina_pide_la_pagina', async () => {
        const fixture = await montar(pagina([facturaResumenFixture()], 60, 1, 25));
        servicio.listarFacturas.calls.reset();
        servicio.listarFacturas.and.returnValue(of(pagina([facturaResumenFixture()], 60, 2, 25)));

        const evento: PageEvent = { pageIndex: 1, pageSize: 25, length: 60 };
        fixture.componentInstance.alCambiarPagina(evento);

        expect(servicio.listarFacturas).toHaveBeenCalledOnceWith({
            estatus: 'PendienteRevision',
            texto: undefined,
            sucursal: undefined,
            pagina: 2,
            tam: 25
        });
    });

    it('Las_fechas_de_calendario_no_se_corren_un_dia', async () => {
        const dateSpy = spyOn(window, 'Date').and.callThrough();
        const fixture = await montar(pagina([facturaResumenFixture({ fechaCfdi: '2026-12-01' })]));

        expect(texto(fixture)).toContain('01/12/2026');
        const llamadasConFecha = dateSpy.calls.allArgs().filter((args) => args.some((a) => String(a).includes('2026-12-01')));
        expect(llamadasConFecha.length).toBe(0);
    });

    it('Un_error_del_API_muestra_el_mensaje', async () => {
        const err = new HttpErrorResponse({
            status: 400,
            error: { mensaje: 'El estatus indicado no es válido.', faltantes: null }
        });
        const fixture = await montar(pagina([]), { error: err });

        expect(texto(fixture)).toContain('El estatus indicado no es válido.');
    });
});
