import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { EMPTY, Subject, of, throwError } from 'rxjs';
import { facturaDetalleFixture } from '../../almacen.fixtures';
import { AlmacenService } from '../../almacen.service';
import { FacturaDetalle, VerificacionContpaq } from '../../almacen.types';
import { MotivoDialogResult } from '../../motivo-dialog/motivo-dialog.component';
import {
    FacturaDetalleDialogComponent,
    FacturaDetalleDialogData,
    FacturaDetalleDialogResult
} from './factura-detalle-dialog.component';

describe('FacturaDetalleDialogComponent (F4)', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;
    let dialogRef: jasmine.SpyObj<MatDialogRef<FacturaDetalleDialogComponent, FacturaDetalleDialogResult>>;

    async function montar(
        factura: FacturaDetalle = facturaDetalleFixture(),
        opciones: {
            idSolicitudActual?: number | null;
            facturasRegistrar?: boolean;
            facturasRevisar?: boolean;
        } = {}
    ): Promise<ComponentFixture<FacturaDetalleDialogComponent>> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', [
            'obtenerFactura',
            'aceptarDiferencias',
            'desligarFactura',
            'anularFactura',
            'descargarFactura',
            'verificarContpaq'
        ]);
        servicio.obtenerFactura.and.returnValue(of(factura));

        dialogRef = jasmine.createSpyObj<MatDialogRef<FacturaDetalleDialogComponent, FacturaDetalleDialogResult>>(
            'MatDialogRef',
            ['close', 'backdropClick', 'keydownEvents']
        );
        dialogRef.backdropClick.and.returnValue(EMPTY);
        dialogRef.keydownEvents.and.returnValue(EMPTY);

        const data: FacturaDetalleDialogData = {
            idFactura: factura.idFactura,
            idSolicitudActual: opciones.idSolicitudActual ?? 1234,
            permisos: {
                facturasRegistrar: opciones.facturasRegistrar ?? true,
                facturasRevisar: opciones.facturasRevisar ?? true
            }
        };

        await TestBed.configureTestingModule({
            imports: [FacturaDetalleDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AlmacenService, useValue: servicio },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: data }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(FacturaDetalleDialogComponent);
        fixture.detectChanges();
        return fixture;
    }

    function texto(fixture: ComponentFixture<FacturaDetalleDialogComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    /** La misma factura ligada a dos órdenes: solo así «Desligar OC» tiene sentido (con una sola, el API pide anular). */
    function conDosOrdenes(): FacturaDetalle {
        const base = facturaDetalleFixture();
        return { ...base, ordenes: [base.ordenes[0], { ...base.ordenes[0], idSolicitud: 1235, folioOC: 'OC-1235', ligas: [] }] };
    }

    it('Muestra_los_conceptos_con_lo_ligado_y_lo_disponible', async () => {
        const factura = facturaDetalleFixture({
            conceptos: [
                {
                    ...facturaDetalleFixture().conceptos[0],
                    cantidad: 10,
                    cantidadLigada: 6,
                    cantidadDisponible: 4
                },
                {
                    ...facturaDetalleFixture().conceptos[1],
                    cantidad: 1,
                    cantidadLigada: 1,
                    cantidadDisponible: 0
                }
            ]
        });
        const fixture = await montar(factura);

        const filas = fixture.nativeElement.querySelectorAll('[data-testid="fila-concepto-detalle"]');
        expect(filas.length).toBe(2);
        expect(filas[0].textContent).toContain('Interruptor termomagnético 3P 63A');
        expect(filas[0].textContent).toContain('6');
        expect(filas[0].textContent).toContain('4');
        expect(filas[1].textContent).toContain('Cable THW 12 AWG rojo');
    });

    it('Muestra_las_ligas_por_OC_con_sus_diferencias', async () => {
        const fixture = await montar(facturaDetalleFixture());

        const t = texto(fixture);
        expect(t).toContain('OC-1234');
        expect(t).toContain('INT-0001');
        expect(t).toContain('CAB-0007');
        expect(t).toContain('RFC');
        expect(t).toContain('Precio');
        expect(t).toContain('600.00');
        expect(t).toContain('1,800.00');
    });

    it('Aceptar_diferencias_solo_con_permiso_de_revisar', async () => {
        const conPermiso = await montar(facturaDetalleFixture(), { facturasRevisar: true });
        expect(conPermiso.nativeElement.querySelector('[data-testid="btn-aceptar-diferencias"]')).not.toBeNull();

        TestBed.resetTestingModule();

        const sinPermiso = await montar(facturaDetalleFixture(), { facturasRevisar: false });
        expect(sinPermiso.nativeElement.querySelector('[data-testid="btn-aceptar-diferencias"]')).toBeNull();
    });

    it('Aceptar_diferencias_pide_motivo_y_recarga', async () => {
        const fixture = await montar(facturaDetalleFixture(), { facturasRevisar: true });
        servicio.obtenerFactura.calls.reset();
        const vigente = facturaDetalleFixture({
            estatus: 'Vigente',
            ordenes: [{ ...facturaDetalleFixture().ordenes[0], diferenciasAceptadas: true, aceptadaMotivo: 'Aprobado por compras' }]
        });
        servicio.aceptarDiferencias.and.returnValue(of(vigente));
        servicio.obtenerFactura.and.returnValue(of(vigente));

        const dialog = fixture.debugElement.injector.get(MatDialog);
        spyOn(dialog, 'open').and.returnValue({
            afterClosed: () => of({ confirmado: true, texto: 'Aprobado por compras' } as MotivoDialogResult)
        } as MatDialogRef<unknown, MotivoDialogResult>);

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-aceptar-diferencias"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(servicio.aceptarDiferencias).toHaveBeenCalledOnceWith(31, 'Aprobado por compras', 1234);
        expect(servicio.obtenerFactura).toHaveBeenCalledOnceWith(31);
        expect(fixture.componentInstance.factura?.estatus).toBe('Vigente');
    });

    it('Desligar_pide_confirmacion_y_recarga', async () => {
        const fixture = await montar(conDosOrdenes(), { facturasRegistrar: true, idSolicitudActual: 1234 });
        servicio.obtenerFactura.calls.reset();
        const actualizada = facturaDetalleFixture();
        servicio.desligarFactura.and.returnValue(of(actualizada));
        servicio.obtenerFactura.and.returnValue(of(actualizada));

        const dialog = fixture.debugElement.injector.get(MatDialog);
        const openSpy = spyOn(dialog, 'open').and.returnValue({
            afterClosed: () => of({ confirmado: true, texto: '' } as MotivoDialogResult)
        } as MatDialogRef<unknown, MotivoDialogResult>);

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-desligar-oc"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(openSpy).toHaveBeenCalledTimes(1);
        expect(servicio.desligarFactura).toHaveBeenCalledOnceWith(1234, 31);
        expect(servicio.obtenerFactura).toHaveBeenCalledOnceWith(31);
    });

    it('Anular_pide_motivo_y_recarga', async () => {
        const fixture = await montar(facturaDetalleFixture(), { facturasRevisar: true });
        servicio.obtenerFactura.calls.reset();
        const anulada = facturaDetalleFixture({
            estatus: 'Anulada',
            anuladaMotivo: 'Factura cargada por error',
            anuladaPorNombre: 'Usuario Ficticio',
            anuladaEnUtc: '2026-12-22T18:00:00Z'
        });
        servicio.anularFactura.and.returnValue(of(anulada));
        servicio.obtenerFactura.and.returnValue(of(anulada));

        const dialog = fixture.debugElement.injector.get(MatDialog);
        spyOn(dialog, 'open').and.returnValue({
            afterClosed: () => of({ confirmado: true, texto: 'Factura cargada por error' } as MotivoDialogResult)
        } as MatDialogRef<unknown, MotivoDialogResult>);

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-anular-factura"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(servicio.anularFactura).toHaveBeenCalledOnceWith(31, 'Factura cargada por error');
        expect(servicio.obtenerFactura).toHaveBeenCalledOnceWith(31);
        expect(fixture.componentInstance.factura?.estatus).toBe('Anulada');
    });

    it('Un_403_al_anular_muestra_el_mensaje', async () => {
        const fixture = await montar(facturaDetalleFixture(), { facturasRegistrar: true, facturasRevisar: false });
        servicio.anularFactura.and.returnValue(
            throwError(
                () =>
                    new HttpErrorResponse({
                        status: 403,
                        error: { mensaje: 'Solo quien revisa facturas puede anular esta factura.', faltantes: null }
                    })
            )
        );

        const dialog = fixture.debugElement.injector.get(MatDialog);
        spyOn(dialog, 'open').and.returnValue({
            afterClosed: () => of({ confirmado: true, texto: 'Intento de anulación' } as MotivoDialogResult)
        } as MatDialogRef<unknown, MotivoDialogResult>);

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-anular-factura"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(texto(fixture)).toContain('Solo quien revisa facturas puede anular esta factura.');
    });

    it('Un_409_recarga_el_detalle', async () => {
        const fixture = await montar(conDosOrdenes(), { facturasRegistrar: true });
        servicio.obtenerFactura.calls.reset();
        servicio.obtenerFactura.and.returnValue(of(facturaDetalleFixture()));
        servicio.desligarFactura.and.returnValue(
            throwError(
                () =>
                    new HttpErrorResponse({
                        status: 409,
                        error: { mensaje: 'Anula la factura en lugar de desligarla.', faltantes: null }
                    })
            )
        );

        const dialog = fixture.debugElement.injector.get(MatDialog);
        spyOn(dialog, 'open').and.returnValue({
            afterClosed: () => of({ confirmado: true, texto: '' } as MotivoDialogResult)
        } as MatDialogRef<unknown, MotivoDialogResult>);

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-desligar-oc"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(servicio.obtenerFactura).toHaveBeenCalledOnceWith(31);
        expect(texto(fixture)).toContain('Anula la factura en lugar de desligarla.');
    });

    it('Desligar_OC_no_se_ofrece_si_la_factura_tiene_una_sola_orden', async () => {
        const fixture = await montar(facturaDetalleFixture(), { facturasRegistrar: true });

        expect(fixture.nativeElement.querySelector('[data-testid="btn-desligar-oc"]')).toBeNull();
        expect(fixture.componentInstance.puedeDesligarOrden()).toBeFalse();
    });

    it('Desligar_OC_se_ofrece_una_vez_por_orden_cuando_hay_dos_o_mas', async () => {
        const fixture = await montar(conDosOrdenes(), { facturasRegistrar: true });

        expect(fixture.nativeElement.querySelectorAll('[data-testid="btn-desligar-oc"]').length).toBe(2);
    });

    it('No_se_cierra_mientras_corre_Anular_y_se_cierra_al_terminar', async () => {
        const fixture = await montar(facturaDetalleFixture(), { facturasRevisar: true });
        const enCurso = new Subject<FacturaDetalle>();
        servicio.anularFactura.and.returnValue(enCurso);
        const anulada = facturaDetalleFixture({ estatus: 'Anulada', anuladaMotivo: 'Factura cargada por error' });
        servicio.obtenerFactura.and.returnValue(of(anulada));
        spyOn(fixture.debugElement.injector.get(MatDialog), 'open').and.returnValue({
            afterClosed: () => of({ confirmado: true, texto: 'Factura cargada por error' } as MotivoDialogResult)
        } as MatDialogRef<unknown, MotivoDialogResult>);

        (fixture.nativeElement.querySelector('[data-testid="btn-anular-factura"]') as HTMLButtonElement).click();
        fixture.detectChanges();
        expect(fixture.componentInstance.accionEnCurso).toBeTrue();

        fixture.componentInstance.cerrar();
        expect(dialogRef.close).not.toHaveBeenCalled();

        enCurso.next(anulada);
        enCurso.complete();
        fixture.detectChanges();
        fixture.componentInstance.cerrar();

        expect(dialogRef.close).toHaveBeenCalledOnceWith(jasmine.objectContaining({ recargar: true }));
    });

    it('No_se_cierra_mientras_se_descarga_un_archivo', async () => {
        const fixture = await montar(facturaDetalleFixture({ tieneXml: true, tienePdf: true }));
        const descarga = new Subject<Blob>();
        servicio.descargarFactura.and.returnValue(descarga);
        spyOn(URL, 'createObjectURL').and.returnValue('blob:espera');
        spyOn(URL, 'revokeObjectURL');
        spyOn(HTMLAnchorElement.prototype, 'click');

        (fixture.nativeElement.querySelector('[data-testid="btn-descargar-xml"]') as HTMLButtonElement).click();
        fixture.componentInstance.cerrar();
        expect(dialogRef.close).not.toHaveBeenCalled();

        descarga.next(new Blob(['<cfdi/>']));
        descarga.complete();
        fixture.componentInstance.cerrar();

        expect(dialogRef.close).toHaveBeenCalledTimes(1);
    });

    it('Verificar_en_CONTPAQi_sin_empresa_no_deja_parentesis_vacios', async () => {
        const fixture = await montar(facturaDetalleFixture());
        const respuesta: VerificacionContpaq = {
            disponible: true,
            mensaje: null,
            ordenes: [{ idSolicitud: 1234, folioOC: 'OC-1234', empresa: null, facturas: [] }]
        };
        servicio.verificarContpaq.and.returnValue(of(respuesta));

        (fixture.nativeElement.querySelector('[data-testid="btn-verificar-contpaq"]') as HTMLButtonElement).click();
        fixture.detectChanges();

        const panel = fixture.nativeElement.querySelector('[data-testid="contpaq-resultado"]') as HTMLElement;
        expect(panel.textContent).toContain('OC-1234');
        expect(panel.textContent).not.toContain('()');
        expect(panel.textContent).not.toContain('null');
    });

    it('Descargar_xml_usa_blob_y_no_un_enlace', async () => {
        const fixture = await montar(facturaDetalleFixture({ tieneXml: true, tienePdf: true }));

        expect(fixture.nativeElement.querySelector('a[href]')).toBeNull();
        const blob = new Blob(['<cfdi/>'], { type: 'application/xml' });
        servicio.descargarFactura.and.returnValue(of(blob));
        const createSpy = spyOn(URL, 'createObjectURL').and.returnValue('blob:test-xml');
        const revokeSpy = spyOn(URL, 'revokeObjectURL');
        const clickSpy = spyOn(HTMLAnchorElement.prototype, 'click');
        jasmine.clock().install();

        try {
            const btn = fixture.nativeElement.querySelector('[data-testid="btn-descargar-xml"]') as HTMLButtonElement;
            btn.click();

            expect(servicio.descargarFactura).toHaveBeenCalledOnceWith(31, 'xml');
            expect(createSpy).toHaveBeenCalledOnceWith(blob);
            expect(clickSpy).toHaveBeenCalled();
            // Safari/iOS cancela la descarga si la URL se suelta en el mismo instante del clic.
            expect(revokeSpy).not.toHaveBeenCalled();
            jasmine.clock().tick(1);
            expect(revokeSpy).toHaveBeenCalledOnceWith('blob:test-xml');
        } finally {
            jasmine.clock().uninstall();
        }
    });

    it('Verificar_en_CONTPAQi_no_disponible_muestra_el_mensaje', async () => {
        const fixture = await montar(facturaDetalleFixture());
        const noDisponible: VerificacionContpaq = {
            disponible: false,
            mensaje: 'No se pudo consultar CONTPAQi.',
            ordenes: []
        };
        servicio.verificarContpaq.and.returnValue(of(noDisponible));

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-verificar-contpaq"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        expect(servicio.verificarContpaq).toHaveBeenCalledOnceWith(31);
        const panel = fixture.nativeElement.querySelector('[data-testid="contpaq-no-disponible"]');
        expect(panel).not.toBeNull();
        expect(panel.textContent).toContain('No se pudo consultar CONTPAQi.');
    });

    it('Verificar_en_CONTPAQi_marca_la_fila_que_coincide_por_UUID', async () => {
        const fixture = await montar(facturaDetalleFixture());
        const respuesta: VerificacionContpaq = {
            disponible: true,
            mensaje: null,
            ordenes: [
                {
                    idSolicitud: 1234,
                    folioOC: 'OC-1234',
                    empresa: 'Fisica',
                    facturas: [
                        {
                            folioFiscalUuid: '11111111-2222-3333-4444-555555555555',
                            folioProveedor: '1042',
                            totalFactura: 3601.8,
                            saldoPendiente: 3601.8,
                            coincideUuid: true
                        },
                        {
                            folioFiscalUuid: '99999999-8888-7777-6666-555555555555',
                            folioProveedor: '1043',
                            totalFactura: 500,
                            saldoPendiente: 0,
                            coincideUuid: false
                        }
                    ]
                }
            ]
        };
        servicio.verificarContpaq.and.returnValue(of(respuesta));

        const btn = fixture.nativeElement.querySelector('[data-testid="btn-verificar-contpaq"]') as HTMLButtonElement;
        btn.click();
        fixture.detectChanges();

        const coincidencias = fixture.nativeElement.querySelectorAll('[data-testid="contpaq-coincide"]');
        expect(coincidencias.length).toBe(1);
        expect(texto(fixture)).toContain('1042');
        expect(texto(fixture)).toContain('1043');
    });

    it('Una_factura_anulada_no_muestra_acciones', async () => {
        const anulada = facturaDetalleFixture({
            estatus: 'Anulada',
            anuladaMotivo: 'Cancelada ante el SAT',
            anuladaPorNombre: 'Usuario Ficticio',
            anuladaEnUtc: '2026-12-22T18:00:00Z'
        });
        const fixture = await montar(anulada, { facturasRegistrar: true, facturasRevisar: true });

        expect(fixture.nativeElement.querySelector('[data-testid="btn-aceptar-diferencias"]')).toBeNull();
        expect(fixture.nativeElement.querySelector('[data-testid="btn-desligar-oc"]')).toBeNull();
        expect(fixture.nativeElement.querySelector('[data-testid="btn-anular-factura"]')).toBeNull();
        expect(texto(fixture)).toContain('Cancelada ante el SAT');
    });

    it('Los_importes_aplicados_solo_aparecen_en_anticipos_y_ajustes', async () => {
        const facturaNormal = facturaDetalleFixture({ tipo: 'Factura' });
        const fixtureNormal = await montar(facturaNormal);
        expect(fixtureNormal.nativeElement.querySelector('[data-testid="importe-aplicado-oc"]')).toBeNull();

        TestBed.resetTestingModule();

        const anticipo = facturaDetalleFixture({
            tipo: 'Anticipo',
            ordenes: [
                {
                    ...facturaDetalleFixture().ordenes[0],
                    importeAplicado: 1500,
                    ligas: []
                }
            ]
        });
        const fixtureAnticipo = await montar(anticipo);
        const bloque = fixtureAnticipo.nativeElement.querySelector('[data-testid="importe-aplicado-oc"]');
        expect(bloque).not.toBeNull();
        expect(bloque.textContent).toContain('1,500.00');
    });
});
