import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { devolucionFixture, ordenDetalleFixture } from '../almacen.fixtures';
import { AlmacenService } from '../almacen.service';
import { OrdenDetalle } from '../almacen.types';
import { DevolucionDialogData, DevolucionDialogResult } from '../devolucion-dialog/devolucion-dialog.component';
import {
    NuevaDevolucionDialogData,
    NuevaDevolucionDialogResult
} from '../nueva-devolucion-dialog/nueva-devolucion-dialog.component';
import { OrdenDetalleComponent } from './orden-detalle.component';

/** Recepción con una línea dañada (101) y otra buena (102). */
function ordenConLineaDanada(parcial: Partial<OrdenDetalle> = {}): OrdenDetalle {
    const base = ordenDetalleFixture();
    const rec = base.recepciones[0];
    return ordenDetalleFixture({
        recepciones: [
            {
                ...rec,
                partidas: [
                    { ...rec.partidas[0], estadoFisico: 'Danado', observaciones: 'Carcasa rota' },
                    rec.partidas[1]
                ]
            }
        ],
        ...parcial
    });
}

describe('OrdenDetalleComponent · devoluciones (G1)', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;

    async function montar(orden: OrdenDetalle): Promise<ComponentFixture<OrdenDetalleComponent>> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', ['obtenerOrden']);
        servicio.obtenerOrden.and.returnValue(of(orden));

        await TestBed.configureTestingModule({
            imports: [OrdenDetalleComponent, NoopAnimationsModule],
            providers: [
                provideRouter([]),
                {
                    provide: ActivatedRoute,
                    useValue: {
                        paramMap: of(convertToParamMap({ idSolicitud: '1234' })),
                        snapshot: { paramMap: convertToParamMap({ idSolicitud: '1234' }) }
                    }
                },
                { provide: AlmacenService, useValue: servicio }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(OrdenDetalleComponent);
        fixture.detectChanges();
        return fixture;
    }

    function texto(fixture: ComponentFixture<OrdenDetalleComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    function boton(fixture: ComponentFixture<OrdenDetalleComponent>, testid: string): HTMLButtonElement | null {
        return (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${testid}"]`);
    }

    function espiarDialogo<R>(fixture: ComponentFixture<OrdenDetalleComponent>, resultado: R): jasmine.Spy {
        return spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => of(resultado)
        } as MatDialogRef<unknown, R>);
    }

    it('Muestra_las_devoluciones_de_la_orden_con_estatus_motivo_y_cantidad', async () => {
        const fixture = await montar(
            ordenDetalleFixture({
                devoluciones: [
                    devolucionFixture({ idDevolucion: 9, estatus: 'EnviadaProveedor', motivo: 'Calidad', cantidad: 3 }),
                    devolucionFixture({ idDevolucion: 7 })
                ]
            })
        );

        const t = texto(fixture);
        expect(t).toContain('Devoluciones (2)');
        expect(t).toContain('Devolución #9');
        expect(t).toContain('Enviada al proveedor');
        expect(t).toContain('Calidad');
        expect(t).toContain('Devolución #7');
    });

    it('Sin_devoluciones_lo_dice', async () => {
        const fixture = await montar(ordenDetalleFixture());

        expect(texto(fixture)).toContain('Esta orden no tiene devoluciones registradas.');
    });

    it('El_boton_Registrar_devolucion_exige_permiso_partidas_copiadas_sin_heredada_y_neta_mayor_a_cero', async () => {
        const base = ordenDetalleFixture();
        const casos: Array<[string, OrdenDetalle, boolean]> = [
            ['con todo', base, true],
            ['sin permiso', ordenDetalleFixture({ permisos: { ...base.permisos, devoluciones: false } }), false],
            ['sin partidas copiadas', ordenDetalleFixture({ partidasCopiadas: false, requiereSincronizar: true }), false],
            [
                'con recepción heredada',
                ordenDetalleFixture({ recepcionHeredada: { idRecepcion: 3, fechaRecepcion: '2026-11-30' }, puedeRecibir: false }),
                false
            ],
            [
                'sin cantidad neta',
                ordenDetalleFixture({
                    partidas: base.partidas.map((p) => ({ ...p, cantidadRecibida: 0, cantidadNeta: 0 }))
                }),
                false
            ]
        ];

        for (const [nombre, orden, visible] of casos) {
            TestBed.resetTestingModule();
            const fixture = await montar(orden);
            expect(boton(fixture, 'btn-registrar-devolucion') !== null).withContext(nombre).toBe(visible);
        }
    });

    it('Registrar_devolucion_abre_el_dialogo_y_al_guardar_recarga_la_orden_con_el_aviso', async () => {
        const fixture = await montar(ordenDetalleFixture());
        const abrir = espiarDialogo<NuevaDevolucionDialogResult>(fixture, {
            recargar: true,
            mensaje: 'Devolución #9 registrada.',
            devolucion: devolucionFixture({ idDevolucion: 9 })
        });
        servicio.obtenerOrden.calls.reset();

        boton(fixture, 'btn-registrar-devolucion')?.click();
        fixture.detectChanges();

        const data = abrir.calls.mostRecent().args[1]?.data as NuevaDevolucionDialogData;
        expect(data.orden.idSolicitud).toBe(1234);
        expect(data.idOcPartida).toBeNull();
        expect(data.idRecepcionPartida).toBeNull();
        expect(servicio.obtenerOrden).toHaveBeenCalledOnceWith(1234);
        expect(texto(fixture)).toContain('Devolución #9 registrada.');
        expect(fixture.componentInstance.avisoTipo).toBe('ok');
    });

    it('Un_409_del_dialogo_recarga_la_orden_y_avisa_como_alerta', async () => {
        const fixture = await montar(ordenDetalleFixture());
        espiarDialogo<NuevaDevolucionDialogResult>(fixture, { recargar: true, mensaje: 'La OC tiene recepción heredada.' });
        servicio.obtenerOrden.calls.reset();

        fixture.componentInstance.abrirNuevaDevolucion();
        fixture.detectChanges();

        expect(servicio.obtenerOrden).toHaveBeenCalledTimes(1);
        expect(texto(fixture)).toContain('La OC tiene recepción heredada.');
        expect(fixture.componentInstance.avisoTipo).toBe('alerta');
    });

    it('Si_se_cancela_el_dialogo_no_recarga', async () => {
        const fixture = await montar(ordenDetalleFixture());
        espiarDialogo<NuevaDevolucionDialogResult | undefined>(fixture, undefined);
        servicio.obtenerOrden.calls.reset();

        fixture.componentInstance.abrirNuevaDevolucion();

        expect(servicio.obtenerOrden).not.toHaveBeenCalled();
    });

    it('Devolver_aparece_solo_en_lineas_danadas_o_incompletas_aceptadas_de_recepciones_vigentes', async () => {
        const fixture = await montar(ordenConLineaDanada());
        expect(fixture.nativeElement.querySelectorAll('[data-testid="btn-devolver-linea"]').length).toBe(1);

        TestBed.resetTestingModule();
        const base = ordenConLineaDanada();
        const anulada = await montar({ ...base, recepciones: [{ ...base.recepciones[0], anulada: true }] });
        expect(anulada.nativeElement.querySelectorAll('[data-testid="btn-devolver-linea"]').length).toBe(0);

        TestBed.resetTestingModule();
        const sinDanos = await montar(ordenDetalleFixture());
        expect(sinDanos.nativeElement.querySelectorAll('[data-testid="btn-devolver-linea"]').length).toBe(0);

        TestBed.resetTestingModule();
        const rec = base.recepciones[0];
        const pendiente = await montar({
            ...base,
            recepciones: [
                { ...rec, partidas: [{ ...rec.partidas[0], estatus: 'PendienteAutorizacion', esExceso: true }, rec.partidas[1]] }
            ]
        });
        expect(pendiente.nativeElement.querySelectorAll('[data-testid="btn-devolver-linea"]').length).toBe(0);
    });

    it('Devolver_desde_una_linea_abre_el_dialogo_con_esa_partida_y_esa_linea', async () => {
        const fixture = await montar(ordenConLineaDanada());
        const abrir = espiarDialogo<NuevaDevolucionDialogResult | undefined>(fixture, undefined);

        boton(fixture, 'btn-devolver-linea')?.click();

        const data = abrir.calls.mostRecent().args[1]?.data as NuevaDevolucionDialogData;
        expect(data.idOcPartida).toBe(11);
        expect(data.idRecepcionPartida).toBe(101);
    });

    it('Ver_detalle_abre_la_devolucion_con_el_permiso_del_usuario_y_recarga_al_cambiarla', async () => {
        const fixture = await montar(ordenDetalleFixture({ devoluciones: [devolucionFixture()] }));
        const abrir = espiarDialogo<DevolucionDialogResult>(fixture, {
            recargar: true,
            mensaje: 'Devolución #7 actualizada: Cancelada.',
            devolucion: devolucionFixture({ estatus: 'Cancelada' })
        });
        servicio.obtenerOrden.calls.reset();

        boton(fixture, 'btn-ver-devolucion')?.click();
        fixture.detectChanges();

        const data = abrir.calls.mostRecent().args[1]?.data as DevolucionDialogData;
        expect(data.devolucion.idDevolucion).toBe(7);
        expect(data.puedeGestionar).toBeTrue();
        expect(servicio.obtenerOrden).toHaveBeenCalledTimes(1);
        expect(texto(fixture)).toContain('Devolución #7 actualizada: Cancelada.');
    });

    it('Sin_permiso_de_devoluciones_el_detalle_se_abre_sin_poder_gestionar', async () => {
        const base = ordenDetalleFixture();
        const fixture = await montar(
            ordenDetalleFixture({
                permisos: { ...base.permisos, devoluciones: false },
                devoluciones: [devolucionFixture()]
            })
        );
        const abrir = espiarDialogo<DevolucionDialogResult | undefined>(fixture, undefined);

        boton(fixture, 'btn-ver-devolucion')?.click();

        expect((abrir.calls.mostRecent().args[1]?.data as DevolucionDialogData).puedeGestionar).toBeFalse();
    });
});
