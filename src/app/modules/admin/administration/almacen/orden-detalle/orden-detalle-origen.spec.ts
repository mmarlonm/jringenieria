import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ordenDetalleFixture } from '../almacen.fixtures';
import { AlmacenService } from '../almacen.service';
import { OrdenDetalle } from '../almacen.types';
import { OrdenDetalleComponent } from './orden-detalle.component';

describe('OrdenDetalleComponent · origen CONTPAQi', () => {
    async function montar(orden: OrdenDetalle): Promise<ComponentFixture<OrdenDetalleComponent>> {
        const servicio = jasmine.createSpyObj<AlmacenService>('AlmacenService', ['obtenerOrden']);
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

    function marca(fixture: ComponentFixture<OrdenDetalleComponent>): HTMLElement | null {
        return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[data-testid="origen-contpaq"]');
    }

    it('Una_OC_importada_de_CONTPAQi_lleva_la_marca_junto_al_folio_con_su_empresa', async () => {
        const fixture = await montar(ordenDetalleFixture({ origenContpaq: true, empresaContpaq: 'Fisica' }));

        expect(marca(fixture)).not.toBeNull();
        expect(marca(fixture)!.textContent).toContain('CONTPAQi');
        expect(marca(fixture)!.getAttribute('title')).toBe('Se importó de CONTPAQi (persona física)');
    });

    it('Una_OC_registrada_en_la_aplicacion_no_lleva_la_marca', async () => {
        const fixture = await montar(ordenDetalleFixture());

        expect(marca(fixture)).toBeNull();
    });
});
