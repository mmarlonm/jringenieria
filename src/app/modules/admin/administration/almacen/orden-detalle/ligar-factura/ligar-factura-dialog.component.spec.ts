import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { facturaDetalleFixture, ordenDetalleFixture } from '../../almacen.fixtures';
import { AlmacenService } from '../../almacen.service';
import { FacturaDetalle, OrdenDetalle } from '../../almacen.types';
import {
    LigarFacturaDialogComponent,
    LigarFacturaDialogData,
    LigarFacturaDialogResult
} from './ligar-factura-dialog.component';

describe('LigarFacturaDialogComponent (F3)', () => {
    let servicio: jasmine.SpyObj<AlmacenService>;
    let dialogRef: jasmine.SpyObj<MatDialogRef<LigarFacturaDialogComponent, LigarFacturaDialogResult>>;

    async function montar(
        factura: FacturaDetalle,
        orden: OrdenDetalle = ordenDetalleFixture()
    ): Promise<ComponentFixture<LigarFacturaDialogComponent>> {
        servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', [
            'obtenerFactura',
            'ligarFactura'
        ]);
        servicio.obtenerFactura.and.returnValue(of(factura));

        dialogRef = jasmine.createSpyObj<MatDialogRef<LigarFacturaDialogComponent, LigarFacturaDialogResult>>(
            'MatDialogRef',
            ['close']
        );

        const data: LigarFacturaDialogData = { orden, idFactura: factura.idFactura };

        await TestBed.configureTestingModule({
            imports: [LigarFacturaDialogComponent, NoopAnimationsModule],
            providers: [
                { provide: AlmacenService, useValue: servicio },
                { provide: MatDialogRef, useValue: dialogRef },
                { provide: MAT_DIALOG_DATA, useValue: data }
            ]
        }).compileComponents();

        const fixture = TestBed.createComponent(LigarFacturaDialogComponent);
        fixture.detectChanges();
        return fixture;
    }

    it('El_dialogo_de_ligar_envia_las_ligas_de_esta_OC_a_la_factura_existente', async () => {
        const facturaConDisponible = facturaDetalleFixture({
            idFactura: 88,
            conceptos: [
                {
                    ...facturaDetalleFixture().conceptos[0],
                    idConcepto: 201,
                    cantidad: 10,
                    cantidadLigada: 6,
                    cantidadDisponible: 4
                },
                {
                    ...facturaDetalleFixture().conceptos[1],
                    idConcepto: 202,
                    cantidad: 1,
                    cantidadLigada: 1,
                    cantidadDisponible: 0
                }
            ]
        });
        const fixture = await montar(facturaConDisponible);
        const cmp = fixture.componentInstance;

        expect(servicio.obtenerFactura).toHaveBeenCalledOnceWith(88);
        expect(cmp.lineas.length).toBe(1);
        expect(cmp.lineas[0].concepto.idConcepto).toBe(201);
        expect(cmp.lineas[0].cantidad).toBe(4);

        cmp.lineas[0].idOcPartida = 11;
        cmp.lineas[0].cantidad = 3;

        const actualizada = facturaDetalleFixture({ idFactura: 88 });
        servicio.ligarFactura.and.returnValue(of(actualizada));

        cmp.guardar();

        expect(servicio.ligarFactura).toHaveBeenCalledOnceWith(1234, 88, {
            ligas: [{ idConcepto: 201, idOcPartida: 11, cantidad: 3 }],
            importeAplicado: null
        });
        expect(dialogRef.close).toHaveBeenCalledWith(
            jasmine.objectContaining({ recargar: true, factura: actualizada })
        );
    });

    it('Un_concepto_Sin_ligar_no_viaja_en_las_ligas', async () => {
        const base = facturaDetalleFixture();
        const factura = facturaDetalleFixture({
            idFactura: 90,
            conceptos: [
                { ...base.conceptos[0], idConcepto: 201, cantidad: 5, cantidadLigada: 0, cantidadDisponible: 5 },
                { ...base.conceptos[1], idConcepto: 202, cantidad: 2, cantidadLigada: 0, cantidadDisponible: 2 }
            ]
        });
        const fixture = await montar(factura);
        const cmp = fixture.componentInstance;
        expect(cmp.lineas.length).toBe(2);

        cmp.lineas[0].idOcPartida = 11; // el segundo concepto se queda en «Sin ligar»
        servicio.ligarFactura.and.returnValue(of(factura));
        cmp.guardar();

        const cuerpo = servicio.ligarFactura.calls.mostRecent().args[2];
        expect(cuerpo.ligas).toEqual([{ idConcepto: 201, idOcPartida: 11, cantidad: 5 }]);
        expect(cuerpo.ligas.every((l) => l.idOcPartida !== null)).toBeTrue();
    });

    it('Ligar_anticipo_envia_el_importe_aplicado_y_valida_disponible', async () => {
        const anticipo = facturaDetalleFixture({
            idFactura: 89,
            tipo: 'Anticipo',
            total: 5000,
            ordenes: [
                {
                    ...facturaDetalleFixture().ordenes[0],
                    idSolicitud: 999,
                    folioOC: 'OC-0999',
                    importeAplicado: 2000,
                    ligas: []
                }
            ]
        });
        const fixture = await montar(anticipo);
        const cmp = fixture.componentInstance;

        expect(cmp.esPorImporte).toBeTrue();
        expect(cmp.importeDisponible).toBe(3000);
        expect(cmp.importeAplicado).toBe(3000);

        cmp.importeAplicado = 3500;
        cmp.guardar();
        expect(servicio.ligarFactura).not.toHaveBeenCalled();

        cmp.importeAplicado = 1500;
        servicio.ligarFactura.and.returnValue(of(anticipo));
        cmp.guardar();

        expect(servicio.ligarFactura).toHaveBeenCalledOnceWith(1234, 89, {
            ligas: [],
            importeAplicado: 1500
        });
    });

    it('Un_error_409_al_ligar_muestra_el_mensaje_sin_cerrar', async () => {
        const facturaConDisponible = facturaDetalleFixture({
            idFactura: 88,
            conceptos: [
                {
                    ...facturaDetalleFixture().conceptos[0],
                    idConcepto: 201,
                    cantidad: 10,
                    cantidadLigada: 6,
                    cantidadDisponible: 4
                }
            ]
        });
        const fixture = await montar(facturaConDisponible);
        const cmp = fixture.componentInstance;
        cmp.lineas[0].idOcPartida = 11;

        servicio.ligarFactura.and.returnValue(
            throwError(
                () =>
                    new HttpErrorResponse({
                        status: 409,
                        error: { mensaje: 'Esta OC ya tiene ligas con esa factura.', faltantes: null }
                    })
            )
        );

        cmp.guardar();
        fixture.detectChanges();

        expect(dialogRef.close).not.toHaveBeenCalled();
        expect(cmp.errorMensaje).toBe('Esta OC ya tiene ligas con esa factura.');
    });
});
