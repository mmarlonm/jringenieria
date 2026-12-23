import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, Subject, throwError } from 'rxjs';
import { AlmacenService } from '../almacen.service';
import {
    Almacen,
    OrdenDetalle,
    ResultadoRegistrarRecepcion
} from '../almacen.types';
import {
    RegistrarRecepcionDialogComponent,
    RegistrarRecepcionDialogData,
    RegistrarRecepcionDialogResult
} from './registrar-recepcion-dialog.component';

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

const ALMACENES_ACTIVOS: Almacen[] = [
    { idAlmacen: 3, codigoContpaq: 3, nombre: 'El Carmen', sucursal: 'Querétaro', activo: true },
    { idAlmacen: 6, codigoContpaq: 6, nombre: 'Puebla', sucursal: 'Puebla', activo: true }
];

describe('RegistrarRecepcionDialogComponent', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;
    let dialogRef: jasmine.SpyObj<MatDialogRef<RegistrarRecepcionDialogComponent, RegistrarRecepcionDialogResult>>;

    async function montar(
        orden: OrdenDetalle = ordenDetalleContrato(),
        almacenes: Almacen[] = ALMACENES_ACTIVOS
    ): Promise<ComponentFixture<RegistrarRecepcionDialogComponent>> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', [
            'catalogoAlmacenes',
            'registrarRecepcion'
        ]);
        servicio.catalogoAlmacenes.and.returnValue(of(almacenes));

        dialogRef = jasmine.createSpyObj<MatDialogRef<RegistrarRecepcionDialogComponent, RegistrarRecepcionDialogResult>>(
            'MatDialogRef',
            ['close']
        );

        const data: RegistrarRecepcionDialogData = { orden };

        await TestBed.configureTestingModule({
            imports: [RegistrarRecepcionDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AlmacenService, useValue: servicio },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: data }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(RegistrarRecepcionDialogComponent);
        fixture.detectChanges();
        return fixture;
    }

    function texto(fixture: ComponentFixture<RegistrarRecepcionDialogComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    it('Precarga_la_cantidad_pendiente_de_cada_partida', async () => {
        const fixture = await montar();
        const comp = fixture.componentInstance;

        expect(comp.lineas.length).toBe(2);
        expect(comp.lineas[0].partida.idOcPartida).toBe(11);
        expect(comp.lineas[0].cantidadRecibida).toBe(4);
        expect(comp.lineas[1].partida.idOcPartida).toBe(12);
        expect(comp.lineas[1].cantidadRecibida).toBe(0);
    });

    it('Solo_envia_las_partidas_con_cantidad_mayor_a_cero', async () => {
        const ordenActualizada = ordenDetalleContrato({ estatusEntrega: 'Completa', partidasPendientes: 0 });
        const respuesta: ResultadoRegistrarRecepcion = {
            idRecepcion: 56,
            idsLineasConExceso: [],
            estatusEntrega: 'Completa',
            orden: ordenActualizada
        };
        const fixture = await montar();
        servicio.registrarRecepcion.and.returnValue(of(respuesta));

        const comp = fixture.componentInstance;
        comp.idAlmacen = 3;
        comp.facturaReferencia = 'FAC-100';
        comp.observaciones = 'Entrega completa';
        // Partida 11 = 4 (precargado), Partida 12 = 0 (precargado)
        comp.registrar();

        expect(servicio.registrarRecepcion).toHaveBeenCalledTimes(1);
        const [idSol, cuerpo] = servicio.registrarRecepcion.calls.mostRecent().args;
        expect(idSol).toBe(1234);
        expect(cuerpo.idAlmacen).toBe(3);
        expect(cuerpo.facturaReferencia).toBe('FAC-100');
        expect(cuerpo.observaciones).toBe('Entrega completa');
        expect(cuerpo.fechaRecepcionUtc).toMatch(/Z$/);
        expect(cuerpo.partidas).toEqual([
            {
                idOcPartida: 11,
                cantidadRecibida: 4,
                estadoFisico: 'Bueno',
                observaciones: null
            }
        ]);
    });

    it('Avisa_el_exceso_sobre_el_pendiente', async () => {
        const fixture = await montar();
        const comp = fixture.componentInstance;

        comp.lineas[0].cantidadRecibida = 6.5;
        fixture.detectChanges();

        const aviso = fixture.nativeElement.querySelector('[data-testid="aviso-exceso-11"]') as HTMLElement | null;
        expect(aviso).not.toBeNull();
        expect(aviso?.textContent).toContain('Excede lo pendiente en 2.5');
        expect(aviso?.textContent).toContain('requerirá autorización');
    });

    it('Exige_observacion_si_el_estado_no_es_Bueno', async () => {
        const fixture = await montar();
        const comp = fixture.componentInstance;

        comp.lineas[0].estadoFisico = 'Danado';
        comp.lineas[0].observaciones = '   ';
        comp.registrar();
        fixture.detectChanges();

        expect(servicio.registrarRecepcion).not.toHaveBeenCalled();
        expect(texto(fixture)).toContain('observaciones');
    });

    it('Avisa_que_se_marcara_sin_factura_cuando_no_hay_referencia', async () => {
        const fixture = await montar();
        const comp = fixture.componentInstance;

        expect(fixture.nativeElement.querySelector('[data-testid="aviso-sin-factura"]')).not.toBeNull();
        expect(texto(fixture)).toContain('Sin referencia de factura: se marcará como recibida sin factura');

        comp.facturaReferencia = 'FAC-500';
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[data-testid="aviso-sin-factura"]')).toBeNull();
    });

    it('No_permite_cantidades_con_mas_de_4_decimales', async () => {
        const fixture = await montar();
        const comp = fixture.componentInstance;

        comp.lineas[0].cantidadRecibida = 1.12345;
        comp.registrar();
        fixture.detectChanges();

        expect(servicio.registrarRecepcion).not.toHaveBeenCalled();
        expect(texto(fixture)).toContain('4 decimales');
    });

    it('El_doble_clic_envia_una_sola_vez', async () => {
        const pendiente$ = new Subject<ResultadoRegistrarRecepcion>();
        const fixture = await montar();
        servicio.registrarRecepcion.and.returnValue(pendiente$.asObservable());

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-confirmar-recepcion"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();
        expect(btn.disabled).toBeTrue();

        btn.click();
        fixture.componentInstance.registrar();

        expect(servicio.registrarRecepcion).toHaveBeenCalledTimes(1);
    });

    it('Un_409_cierra_el_dialogo_y_pide_recargar', async () => {
        const err409 = new HttpErrorResponse({
            status: 409,
            error: { mensaje: 'La partida 1 está cerrada.', faltantes: null }
        });
        const fixture = await montar();
        servicio.registrarRecepcion.and.returnValue(throwError(() => err409));

        fixture.componentInstance.registrar();

        expect(dialogRef.close).toHaveBeenCalledWith({
            recargar: true,
            mensaje: 'La partida 1 está cerrada.'
        });
    });

    it('Un_400_muestra_el_mensaje_sin_cerrar', async () => {
        const err400 = new HttpErrorResponse({
            status: 400,
            error: { mensaje: 'El almacén seleccionado está inactivo.', faltantes: null }
        });
        const fixture = await montar();
        servicio.registrarRecepcion.and.returnValue(throwError(() => err400));

        fixture.componentInstance.registrar();
        fixture.detectChanges();

        expect(dialogRef.close).not.toHaveBeenCalled();
        expect(fixture.componentInstance.enviando).toBeFalse();
        expect(texto(fixture)).toContain('El almacén seleccionado está inactivo.');
    });

    it('Cierra_con_exito_y_devuelve_la_OC_actualizada', async () => {
        const ordenActualizada = ordenDetalleContrato({ estatusEntrega: 'Completa', partidasPendientes: 0 });
        const respuesta: ResultadoRegistrarRecepcion = {
            idRecepcion: 56,
            idsLineasConExceso: [],
            estatusEntrega: 'Completa',
            orden: ordenActualizada
        };
        const fixture = await montar();
        servicio.registrarRecepcion.and.returnValue(of(respuesta));

        fixture.componentInstance.registrar();

        expect(dialogRef.close).toHaveBeenCalledWith({
            orden: ordenActualizada,
            resultado: respuesta
        });
    });

    it('Una_fecha_de_recepcion_futura_no_se_envia', async () => {
        const fixture = await montar();
        const comp = fixture.componentInstance;

        const manana = new Date(Date.now() + 24 * 60 * 60 * 1000);
        const pad = (n: number): string => String(n).padStart(2, '0');
        comp.fechaRecepcionLocal = `${manana.getFullYear()}-${pad(manana.getMonth() + 1)}-${pad(manana.getDate())}T${pad(manana.getHours())}:${pad(manana.getMinutes())}`;
        comp.registrar();
        fixture.detectChanges();

        expect(servicio.registrarRecepcion).not.toHaveBeenCalled();
        expect(texto(fixture)).toContain('no puede ser futura');
    });
});
