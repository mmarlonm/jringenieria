import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { facturaResumenFixture, ordenDetalleFixture } from '../../almacen.fixtures';
import { FacturaResumen, OrdenDetalle } from '../../almacen.types';
import { FacturasTabComponent } from './facturas-tab.component';

describe('FacturasTabComponent (F2)', () => {
    async function montar(orden: OrdenDetalle): Promise<ComponentFixture<FacturasTabComponent>> {
        await TestBed.configureTestingModule({
            imports: [FacturasTabComponent, NoopAnimationsModule]
        }).compileComponents();

        const fixture = TestBed.createComponent(FacturasTabComponent);
        fixture.componentInstance.orden = orden;
        fixture.detectChanges();
        return fixture;
    }

    function texto(fixture: ComponentFixture<FacturasTabComponent>): string {
        return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
    }

    it('Muestra_una_fila_por_factura_con_sus_chips', async () => {
        const facturas: FacturaResumen[] = [
            facturaResumenFixture({
                idFactura: 31,
                serie: 'A',
                folio: '1042',
                uuid: '11111111-2222-3333-4444-555555555555',
                tipo: 'Factura',
                fechaCfdi: '2026-12-20',
                total: 3601.8,
                moneda: 'MXN',
                estatus: 'PendienteRevision',
                tieneDiferencias: true,
                diferenciasPendientes: true
            }),
            facturaResumenFixture({
                idFactura: 32,
                serie: 'B',
                folio: '205',
                uuid: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
                tipo: 'Anticipo',
                fechaCfdi: '2026-12-19',
                total: 1500,
                moneda: 'MXN',
                estatus: 'Vigente',
                tieneDiferencias: false,
                diferenciasPendientes: false
            })
        ];
        const fixture = await montar(ordenDetalleFixture({ facturas }));

        const filas = fixture.nativeElement.querySelectorAll('[data-testid="fila-factura"]');
        expect(filas.length).toBe(2);
        expect(filas[0].textContent).toContain('A-1042');
        expect(filas[0].textContent).toContain('11111111');
        expect(filas[0].textContent).toContain('Factura');
        expect(filas[0].textContent).toContain('Con diferencias');
        expect(filas[1].textContent).toContain('B-205');
        expect(filas[1].textContent).toContain('aaaaaaaa');
        expect(filas[1].textContent).toContain('Anticipo');
        expect(filas[1].textContent).toContain('Vigente');
    });

    it('El_boton_Equivalencias_de_codigo_esta_siempre_y_avisa_al_padre', async () => {
        const base = ordenDetalleFixture();
        const orden = ordenDetalleFixture({ facturas: [], permisos: { ...base.permisos, facturasRegistrar: false } });
        const fixture = await montar(orden);
        const avisos: number[] = [];
        fixture.componentInstance.verEquivalencias.subscribe(() => avisos.push(1));

        const boton = fixture.nativeElement.querySelector('[data-testid="btn-equivalencias"]') as HTMLButtonElement;
        expect(boton).not.toBeNull();
        expect(boton.className).toContain('min-h-[48px]');
        boton.click();

        expect(avisos.length).toBe(1);
    });

    it('Las_anuladas_se_muestran_tachadas_pero_se_pueden_abrir_para_consultar_el_motivo', async () => {
        const anulada = facturaResumenFixture({
            idFactura: 40,
            serie: 'A',
            folio: '999',
            estatus: 'Anulada',
            tieneDiferencias: false,
            diferenciasPendientes: false
        });
        const vigente = facturaResumenFixture({
            idFactura: 41,
            serie: 'A',
            folio: '1000',
            estatus: 'Vigente',
            tieneDiferencias: false,
            diferenciasPendientes: false
        });
        const fixture = await montar(ordenDetalleFixture({ facturas: [anulada, vigente] }));
        const emitSpy = spyOn(fixture.componentInstance.verFactura, 'emit');

        const filas = fixture.nativeElement.querySelectorAll('[data-testid="fila-factura"]') as NodeListOf<HTMLElement>;
        expect(filas.length).toBe(2);
        expect(filas[0].className).toContain('line-through');
        expect(filas[0].textContent).toContain('Anulada');
        expect(filas[0].querySelector('[data-testid="btn-ver-factura"]')).not.toBeNull();
        filas[0].click();
        expect(emitSpy).toHaveBeenCalledOnceWith(anulada);

        expect(filas[1].className).not.toContain('line-through');
        expect(filas[1].querySelector('[data-testid="btn-ver-factura"]')).not.toBeNull();
    });

    it('Cargar_factura_solo_aparece_con_permiso_de_registrar', async () => {
        const conPermiso = await montar(
            ordenDetalleFixture({
                permisos: { ...ordenDetalleFixture().permisos, facturasRegistrar: true }
            })
        );
        expect(conPermiso.nativeElement.querySelector('[data-testid="btn-cargar-factura"]')).not.toBeNull();

        TestBed.resetTestingModule();

        const sinPermiso = await montar(
            ordenDetalleFixture({
                permisos: { ...ordenDetalleFixture().permisos, facturasRegistrar: false }
            })
        );
        expect(sinPermiso.nativeElement.querySelector('[data-testid="btn-cargar-factura"]')).toBeNull();
    });

    it('Clic_en_una_factura_abre_su_detalle', async () => {
        const factura = facturaResumenFixture({ idFactura: 31, estatus: 'PendienteRevision' });
        const fixture = await montar(ordenDetalleFixture({ facturas: [factura] }));
        const emitSpy = spyOn(fixture.componentInstance.verFactura, 'emit');

        const fila = fixture.nativeElement.querySelector('[data-testid="fila-factura"]') as HTMLElement;
        fila.click();

        expect(emitSpy).toHaveBeenCalledOnceWith(factura);
    });

    it('Sin_facturas_muestra_el_estado_vacio', async () => {
        const fixture = await montar(ordenDetalleFixture({ facturas: [] }));

        expect(fixture.nativeElement.querySelector('[data-testid="facturas-vacio"]')).not.toBeNull();
        expect(texto(fixture)).toContain('no tiene facturas');
    });

    it('Las_fechas_de_calendario_no_se_corren_un_dia', async () => {
        const factura = facturaResumenFixture({ fechaCfdi: '2026-12-01' });
        const dateSpy = spyOn(window, 'Date').and.callThrough();
        const fixture = await montar(ordenDetalleFixture({ facturas: [factura] }));

        expect(texto(fixture)).toContain('01/12/2026');
        const llamadasConFecha = dateSpy.calls.allArgs().filter((args) => args.some((a) => String(a).includes('2026-12-01')));
        expect(llamadasConFecha.length).toBe(0);
    });
});
