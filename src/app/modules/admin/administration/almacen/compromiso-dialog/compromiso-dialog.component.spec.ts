import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, Subject, throwError } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import { OrdenDetalle, ResultadoCompromiso } from '../almacen.types';
import {
    CompromisoDialogComponent,
    CompromisoDialogData,
    CompromisoDialogResult
} from './compromiso-dialog.component';

/** JSON exacto del contrato §4 (v1.2). */
function ordenDetalleContrato(parcial: Partial<OrdenDetalle> = {}): OrdenDetalle {
    return {
        idSolicitud: 1234,
        folioOC: 'OC-1234',
        proveedor: 'Proveedor Ficticio SA de CV',
        sucursal: 'Querétaro',
        razonSocial: 'Empresa Ficticia SA de CV',
        moneda: 'MXN',
        proyectoCliente: 'Cliente Ficticio',
        fechaEmisionOc: '2026-12-01',
        estatusEntrega: 'Parcial',
        partidasCopiadas: true,
        partidasTotal: 2,
        partidasPendientes: 1,
        fechaCompromisoMasProxima: '2026-12-28',
        partidasSinCompromiso: 0,
        excesosPorAutorizar: 0,
        sinFactura: true,
        tieneRecepcionHeredada: false,
        facturasPorRevisar: 0,
        origenContpaq: false,
        empresaContpaq: null,
        requiereSincronizar: false,
        puedeRecibir: true,
        recepcionHeredada: null,
        permisos: {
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
        },
        partidas: [
            {
                idOcPartida: 11,
                numeroPartida: 1,
                codigoProducto: 'INT-0001',
                descripcion: 'Interruptor termomagnético 3P 63A',
                unidad: 'PZA',
                empresa: 'Fisica',
                cantidadSolicitada: 10,
                precioUnitario: 250.5,
                importeTotal: 2505,
                cantidadRecibida: 6,
                cantidadDevuelta: 0,
                cantidadNeta: 6,
                cantidadPendiente: 4,
                cantidadPorAutorizar: 0,
                saldoCerrado: 0,
                cerrada: false,
                cierreMotivo: null,
                fechaCompromiso: '2026-12-28',
                estatus: 'Parcial',
                cantidadFacturada: 0,
                cantidadPendienteFacturar: 10,
                estatusFacturacion: 'SinFacturar'
            },
            {
                idOcPartida: 12,
                numeroPartida: 2,
                codigoProducto: 'CAB-0007',
                descripcion: 'Cable THW 12 AWG rojo (rollo 100 m)',
                unidad: 'ROL',
                empresa: 'Fisica',
                cantidadSolicitada: 2,
                precioUnitario: 1800,
                importeTotal: 3600,
                cantidadRecibida: 2,
                cantidadDevuelta: 0,
                cantidadNeta: 2,
                cantidadPendiente: 0,
                cantidadPorAutorizar: 0,
                saldoCerrado: 0,
                cerrada: false,
                cierreMotivo: null,
                fechaCompromiso: '2026-12-28',
                estatus: 'Completa',
                cantidadFacturada: 0,
                cantidadPendienteFacturar: 2,
                estatusFacturacion: 'SinFacturar'
            }
        ],
        recepciones: [],
        devoluciones: [],
        facturas: [],
        ...parcial
    };
}

describe('CompromisoDialogComponent', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;
    let dialogRef: jasmine.SpyObj<MatDialogRef<CompromisoDialogComponent, CompromisoDialogResult>>;

    async function montar(
        orden: OrdenDetalle = ordenDetalleContrato(),
        hoy = '2026-12-21'
    ): Promise<ComponentFixture<CompromisoDialogComponent>> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', ['fijarCompromiso']);
        dialogRef = jasmine.createSpyObj<MatDialogRef<CompromisoDialogComponent, CompromisoDialogResult>>(
            'MatDialogRef',
            ['close']
        );

        const data: CompromisoDialogData = { orden, hoy };

        await TestBed.configureTestingModule({
            imports: [CompromisoDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AlmacenService, useValue: servicio },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: data }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(CompromisoDialogComponent);
        fixture.detectChanges();
        return fixture;
    }

    function texto(fixture: ComponentFixture<CompromisoDialogComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    it('El_compromiso_se_aplica_a_todas_o_a_las_partidas_marcadas', async () => {
        const ordenActualizada = ordenDetalleContrato();
        const respuesta: ResultadoCompromiso = { omitidas: [], orden: ordenActualizada };

        // Caso 1: todas las partidas (idsOcPartida = null)
        const fixtureTodas = await montar();
        servicio.fijarCompromiso.and.returnValue(of(respuesta));
        const compTodas = fixtureTodas.componentInstance;
        compTodas.alcance = 'todas';
        compTodas.fecha = '2026-12-30';
        compTodas.observacion = 'Confirmado por proveedor';
        compTodas.guardar();

        expect(servicio.fijarCompromiso).toHaveBeenCalledWith(1234, {
            fecha: '2026-12-30',
            idsOcPartida: null,
            observacion: 'Confirmado por proveedor'
        });
        expect(dialogRef.close).toHaveBeenCalledWith({
            orden: ordenActualizada,
            omitidas: [],
            limpiada: false
        });

        // Caso 2: solo las partidas marcadas
        TestBed.resetTestingModule();
        const fixtureMarcadas = await montar();
        servicio.fijarCompromiso.and.returnValue(of(respuesta));
        const compMarcadas = fixtureMarcadas.componentInstance;
        compMarcadas.alcance = 'seleccionadas';
        compMarcadas.alternarPartida(11, true);
        compMarcadas.fecha = '2026-12-31';
        compMarcadas.guardar();

        expect(servicio.fijarCompromiso).toHaveBeenCalledWith(1234, {
            fecha: '2026-12-31',
            idsOcPartida: [11],
            observacion: null
        });
    });

    it('No_permite_fechas_anteriores_a_hoy', async () => {
        const fixture = await montar(ordenDetalleContrato(), '2026-12-21');
        const comp = fixture.componentInstance;

        comp.fecha = '2026-12-20';
        comp.guardar();
        fixture.detectChanges();

        expect(servicio.fijarCompromiso).not.toHaveBeenCalled();
        expect(texto(fixture)).toContain('anterior a hoy');
    });

    it('Limpiar_envia_fecha_nula', async () => {
        const ordenActualizada = ordenDetalleContrato({ fechaCompromisoMasProxima: null });
        const respuesta: ResultadoCompromiso = { omitidas: [], orden: ordenActualizada };
        const fixture = await montar();
        servicio.fijarCompromiso.and.returnValue(of(respuesta));

        const comp = fixture.componentInstance;
        comp.alcance = 'todas';
        comp.limpiar();

        expect(servicio.fijarCompromiso).toHaveBeenCalledWith(1234, {
            fecha: null,
            idsOcPartida: null,
            observacion: null
        });
        expect(dialogRef.close).toHaveBeenCalledWith({
            orden: ordenActualizada,
            omitidas: [],
            limpiada: true
        });
    });

    it('Deshabilita_botones_mientras_envia_y_evita_doble_envio', async () => {
        const pendiente$ = new Subject<ResultadoCompromiso>();
        const fixture = await montar();
        servicio.fijarCompromiso.and.returnValue(pendiente$.asObservable());

        const comp = fixture.componentInstance;
        comp.fecha = '2026-12-29';
        comp.guardar();
        fixture.detectChanges();

        const btnGuardar = fixture.nativeElement.querySelector('[data-testid="btn-guardar-compromiso"]') as HTMLButtonElement;
        expect(btnGuardar.disabled).toBeTrue();
        comp.guardar();
        expect(servicio.fijarCompromiso).toHaveBeenCalledTimes(1);
    });

    it('Un_409_cierra_el_dialogo_y_pide_recargar', async () => {
        const err409 = new HttpErrorResponse({
            status: 409,
            error: { mensaje: 'La orden cambió antes de guardar el compromiso.', faltantes: null }
        });
        const fixture = await montar();
        servicio.fijarCompromiso.and.returnValue(throwError(() => err409));

        const comp = fixture.componentInstance;
        comp.fecha = '2026-12-29';
        comp.guardar();

        expect(dialogRef.close).toHaveBeenCalledWith({
            recargar: true,
            mensaje: 'La orden cambió antes de guardar el compromiso.'
        });
    });
});
