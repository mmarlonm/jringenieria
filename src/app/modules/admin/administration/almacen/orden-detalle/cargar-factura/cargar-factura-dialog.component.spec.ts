import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, Subject, throwError } from 'rxjs';
import {
    facturaDetalleFixture,
    facturaPropuestaFixture,
    ordenDetalleFixture
} from '../../almacen.fixtures';
import { AlmacenService } from '../../almacen.service';
import { FacturaDetalle, FacturaPropuesta, OrdenDetalle } from '../../almacen.types';
import {
    CargarFacturaDialogComponent,
    CargarFacturaDialogData,
    CargarFacturaDialogResult
} from './cargar-factura-dialog.component';

function crearXmlValido(nombre = 'cfdi.xml'): File {
    return new File(['<cfdi:Comprobante Version="4.0"/>'], nombre, { type: 'application/xml' });
}

describe('CargarFacturaDialogComponent (F3)', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;
    let dialogRef: jasmine.SpyObj<MatDialogRef<CargarFacturaDialogComponent, CargarFacturaDialogResult>>;

    async function montar(
        orden: OrdenDetalle = ordenDetalleFixture()
    ): Promise<ComponentFixture<CargarFacturaDialogComponent>> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', [
            'propuestaFactura',
            'crearFactura'
        ]);
        dialogRef = jasmine.createSpyObj<MatDialogRef<CargarFacturaDialogComponent, CargarFacturaDialogResult>>(
            'MatDialogRef',
            ['close']
        );

        const data: CargarFacturaDialogData = { orden };

        await TestBed.configureTestingModule({
            imports: [CargarFacturaDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AlmacenService, useValue: servicio },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: data }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(CargarFacturaDialogComponent);
        fixture.detectChanges();
        return fixture;
    }

    function texto(fixture: ComponentFixture<CargarFacturaDialogComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    function cargarPropuestaEnPaso2(
        fixture: ComponentFixture<CargarFacturaDialogComponent>,
        propuesta: FacturaPropuesta = facturaPropuestaFixture()
    ): void {
        servicio.propuestaFactura.and.returnValue(of(propuesta));
        const cmp = fixture.componentInstance;
        cmp.seleccionarXml(crearXmlValido());
        cmp.analizarXml();
        fixture.detectChanges();
    }

    it('El_paso_1_exige_un_xml', async () => {
        const fixture = await montar();
        const cmp = fixture.componentInstance;

        cmp.analizarXml();
        fixture.detectChanges();

        expect(servicio.propuestaFactura).not.toHaveBeenCalled();
        expect(cmp.paso).toBe(1);
        expect(texto(fixture)).toContain('XML');
    });

    it('Un_archivo_que_no_es_xml_o_pesa_mas_de_2_MB_se_rechaza_antes_de_enviar', async () => {
        const fixture = await montar();
        const cmp = fixture.componentInstance;

        cmp.seleccionarXml(new File(['hola'], 'factura.txt', { type: 'text/plain' }));
        fixture.detectChanges();
        expect(cmp.archivoXml).toBeNull();
        expect(texto(fixture)).toContain('.xml');

        const grande = { name: 'grande.xml', size: 2 * 1024 * 1024 + 1 } as File;
        cmp.seleccionarXml(grande);
        fixture.detectChanges();
        expect(cmp.archivoXml).toBeNull();
        expect(texto(fixture)).toContain('2 MB');

        expect(servicio.propuestaFactura).not.toHaveBeenCalled();
    });

    it('El_paso_2_precarga_la_cantidad_de_cada_concepto', async () => {
        const fixture = await montar();
        cargarPropuestaEnPaso2(fixture);
        const cmp = fixture.componentInstance;

        expect(cmp.paso).toBe(2);
        expect(cmp.lineas.length).toBe(2);
        expect(cmp.lineas[0].cantidad).toBe(10);
        expect(cmp.lineas[1].cantidad).toBe(1);
    });

    it('La_sugerencia_del_API_preselecciona_la_partida', async () => {
        const fixture = await montar();
        cargarPropuestaEnPaso2(fixture, facturaPropuestaFixture({
            sugerencias: [{ indiceConcepto: 1, idOcPartida: 11, motivo: 'MismoCodigo' }]
        }));
        const cmp = fixture.componentInstance;

        expect(cmp.lineas[0].idOcPartida).toBe(11);
        expect(cmp.lineas[1].idOcPartida).toBeNull();
    });

    it('Sin_sugerencia_la_partida_queda_vacia_y_no_se_envia_ese_concepto', async () => {
        const fixture = await montar();
        cargarPropuestaEnPaso2(fixture, facturaPropuestaFixture({ sugerencias: [] }));
        const cmp = fixture.componentInstance;

        expect(cmp.lineas[0].idOcPartida).toBeNull();
        expect(cmp.lineas[1].idOcPartida).toBeNull();

        cmp.lineas[0].idOcPartida = 11;
        cmp.irAPaso3();
        fixture.detectChanges();
        expect(cmp.paso).toBe(3);

        servicio.crearFactura.and.returnValue(of(facturaDetalleFixture()));
        cmp.confirmarCarga();

        expect(servicio.crearFactura).toHaveBeenCalledTimes(1);
        const datos = servicio.crearFactura.calls.mostRecent().args[3];
        expect(datos.ligas).toEqual([{ indiceConcepto: 1, idOcPartida: 11, cantidad: 10 }]);
    });

    it('El_tipo_propuesto_se_puede_cambiar', async () => {
        const fixture = await montar();
        cargarPropuestaEnPaso2(fixture, facturaPropuestaFixture({ tipoPropuesto: 'Factura' }));
        const cmp = fixture.componentInstance;

        expect(cmp.tipoSeleccionado).toBe('Factura');
        cmp.alCambiarTipo('Anticipo');
        fixture.detectChanges();

        expect(cmp.tipoSeleccionado).toBe('Anticipo');
        expect(cmp.esPorImporte).toBeTrue();
    });

    it('Anticipo_pide_importe_y_no_pide_partidas', async () => {
        const fixture = await montar();
        cargarPropuestaEnPaso2(fixture, facturaPropuestaFixture({ tipoPropuesto: 'Anticipo', sugerencias: [] }));
        const cmp = fixture.componentInstance;

        expect(cmp.esPorImporte).toBeTrue();
        expect(fixture.nativeElement.querySelector('[data-testid="input-importe-aplicado"]')).not.toBeNull();
        expect(fixture.nativeElement.querySelector('[data-testid="lista-conceptos-carga"]')).toBeNull();

        cmp.importeAplicado = 1500;
        cmp.irAPaso3();
        fixture.detectChanges();
        expect(cmp.paso).toBe(3);

        servicio.crearFactura.and.returnValue(of(facturaDetalleFixture({ tipo: 'Anticipo' })));
        cmp.confirmarCarga();

        const datos = servicio.crearFactura.calls.mostRecent().args[3];
        expect(datos).toEqual({
            tipo: 'Anticipo',
            ligas: [],
            importeAplicado: 1500
        });
    });

    it('Nota_de_credito_avisa_que_resta_de_lo_facturado', async () => {
        const propuestaNc = facturaPropuestaFixture({
            tipoPropuesto: 'NotaCredito',
            cfdi: { ...facturaPropuestaFixture().cfdi, tipoComprobante: 'E' }
        });
        const fixture = await montar();
        cargarPropuestaEnPaso2(fixture, propuestaNc);

        const aviso = fixture.nativeElement.querySelector('[data-testid="aviso-nota-credito"]');
        expect(aviso).not.toBeNull();
        expect(aviso.textContent.toLowerCase()).toContain('restar');
    });

    it('No_permite_mas_cantidad_que_la_del_concepto_ni_mas_de_6_decimales', async () => {
        const fixture = await montar();
        cargarPropuestaEnPaso2(fixture);
        const cmp = fixture.componentInstance;

        cmp.lineas[0].idOcPartida = 11;
        cmp.lineas[0].cantidad = 11; // concepto trae 10
        cmp.irAPaso3();
        fixture.detectChanges();
        expect(cmp.paso).toBe(2);
        expect(cmp.errorMensaje).toContain('10');

        cmp.lineas[0].cantidad = '1.1234567';
        cmp.irAPaso3();
        fixture.detectChanges();
        expect(cmp.paso).toBe(2);
        expect(cmp.errorMensaje).toContain('6 decimales');

        cmp.lineas[0].cantidad = '1.123456';
        cmp.irAPaso3();
        fixture.detectChanges();
        expect(cmp.paso).toBe(3);
    });

    it('El_doble_clic_envia_una_sola_vez', async () => {
        const fixture = await montar();
        cargarPropuestaEnPaso2(fixture);
        const cmp = fixture.componentInstance;
        cmp.lineas[0].idOcPartida = 11;
        cmp.irAPaso3();
        fixture.detectChanges();

        const respuesta$ = new Subject<FacturaDetalle>();
        servicio.crearFactura.and.returnValue(respuesta$.asObservable());

        cmp.confirmarCarga();
        cmp.confirmarCarga();
        fixture.detectChanges();

        expect(servicio.crearFactura).toHaveBeenCalledTimes(1);
        expect(cmp.enviando).toBeTrue();

        respuesta$.next(facturaDetalleFixture());
        respuesta$.complete();
    });

    it('Una_factura_duplicada_con_disponibilidad_ofrece_ligar_a_la_existente', async () => {
        const fixture = await montar();
        const duplicadaPropuesta = facturaPropuestaFixture({
            duplicada: {
                idFactura: 88,
                tipo: 'Factura',
                estatus: 'Vigente',
                ordenes: [{ idSolicitud: 999, folioOC: 'OC-0999' }],
                disponible: true
            }
        });
        cargarPropuestaEnPaso2(fixture, duplicadaPropuesta);
        const cmp = fixture.componentInstance;

        expect(cmp.paso).toBe(1);
        expect(texto(fixture)).toContain('OC-0999');
        const btn = fixture.nativeElement.querySelector('[data-testid="btn-ligar-existente"]') as HTMLButtonElement | null;
        expect(btn).not.toBeNull();

        const dialog = fixture.debugElement.injector.get(MatDialog);
        const openSpy = spyOn(dialog, 'open').and.returnValue({
            afterClosed: () => of({ recargar: true, factura: facturaDetalleFixture({ idFactura: 88 }), mensaje: 'Ligada' })
        } as MatDialogRef<unknown, unknown>);

        btn?.click();

        expect(openSpy).toHaveBeenCalledTimes(1);
        expect(dialogRef.close).toHaveBeenCalledWith(jasmine.objectContaining({ recargar: true }));
    });

    it('Una_factura_duplicada_sin_disponibilidad_solo_informa', async () => {
        const fixture = await montar();
        const duplicadaPropuesta = facturaPropuestaFixture({
            duplicada: {
                idFactura: 88,
                tipo: 'Factura',
                estatus: 'Vigente',
                ordenes: [{ idSolicitud: 999, folioOC: 'OC-0999' }],
                disponible: false
            }
        });
        cargarPropuestaEnPaso2(fixture, duplicadaPropuesta);

        expect(fixture.componentInstance.paso).toBe(1);
        expect(texto(fixture)).toContain('OC-0999');
        expect(fixture.nativeElement.querySelector('[data-testid="btn-ligar-existente"]')).toBeNull();
    });

    it('Un_409_vuelve_al_paso_1_con_el_mensaje', async () => {
        const fixture = await montar();
        cargarPropuestaEnPaso2(fixture);
        const cmp = fixture.componentInstance;
        cmp.lineas[0].idOcPartida = 11;
        cmp.irAPaso3();
        fixture.detectChanges();

        servicio.crearFactura.and.returnValue(
            throwError(
                () =>
                    new HttpErrorResponse({
                        status: 409,
                        error: { mensaje: 'Esa factura ya está registrada (OC-0999).', faltantes: null }
                    })
            )
        );

        cmp.confirmarCarga();
        fixture.detectChanges();

        expect(cmp.paso).toBe(1);
        expect(dialogRef.close).not.toHaveBeenCalled();
        expect(texto(fixture)).toContain('Esa factura ya está registrada (OC-0999).');
    });

    it('Un_400_muestra_el_mensaje_sin_cerrar', async () => {
        const fixture = await montar();
        cargarPropuestaEnPaso2(fixture);
        const cmp = fixture.componentInstance;
        cmp.lineas[0].idOcPartida = 11;
        cmp.irAPaso3();
        fixture.detectChanges();

        servicio.crearFactura.and.returnValue(
            throwError(
                () =>
                    new HttpErrorResponse({
                        status: 400,
                        error: { mensaje: 'El archivo XML no tiene un timbre fiscal válido.', faltantes: null }
                    })
            )
        );

        cmp.confirmarCarga();
        fixture.detectChanges();

        expect(cmp.paso).toBe(3);
        expect(dialogRef.close).not.toHaveBeenCalled();
        expect(texto(fixture)).toContain('El archivo XML no tiene un timbre fiscal válido.');
    });

    it('Cierra_con_exito_y_recarga_la_OC', async () => {
        const fixture = await montar();
        cargarPropuestaEnPaso2(fixture);
        const cmp = fixture.componentInstance;
        cmp.lineas[0].idOcPartida = 11;
        cmp.irAPaso3();

        const creada = facturaDetalleFixture({ idFactura: 51 });
        servicio.crearFactura.and.returnValue(of(creada));

        cmp.confirmarCarga();

        expect(dialogRef.close).toHaveBeenCalledWith(
            jasmine.objectContaining({
                recargar: true,
                factura: creada
            })
        );
    });
});
