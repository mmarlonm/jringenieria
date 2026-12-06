import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { of } from 'rxjs';
import { QuoteListComponent } from './quotes-list.component';
import { QuotesService } from '../quotes-products.service';
import { ChatNotificationService } from 'app/shared/components/chat-notification/chat-notification.service';
import { PedidosService } from 'app/modules/admin/crm/pedidos/pedidos.service';
import { CotizacionEtapasService } from 'app/modules/admin/engineering/cotizacion-etapas/cotizacion-etapas.service';

registerLocaleData(localeEs);

/**
 * En el celular la lista de cotizaciones tiene un encabezado alto (título, búsqueda, fechas, filtros y KPIs) y la pantalla
 * entera no se podía bajar: la raíz era `overflow-hidden` y el contenido `flex-auto min-h-0`, así que se encogía hasta
 * quedar sin espacio y el paginador quedaba fuera de alcance.
 * Las pruebas de Karma no cargan Tailwind, así que aquí se vigilan las clases que hacen funcionar el scroll; el diseño real
 * se midió aparte (HTML renderizado + Tailwind + Chrome a 500 px): antes el paginador quedaba en 709 px de una pantalla de
 * 640, ahora se llega hasta él.
 */
describe('Cotizaciones: scroll en celular', () => {
    const filas = Array.from({ length: 12 }, (_, i) => ({
        cotizacionProductosId: 100 + i, nombreCliente: `Cliente ${i}`, unidadDeNegocio: { nombre: 'Matriz' },
        createdDate: '2026-11-14', requisitosEspeciales: false, total: 1000, estatus: 1
    }));

    beforeEach(async () => {
        const quotes = {
            getQuotesPorRango: () => of({ code: 200, data: JSON.parse(JSON.stringify(filas)), totalCount: filas.length }),
            getEstatus: () => of({ code: 200, data: [{ id: 1, nombre: 'Pendiente' }] }),
            resumenSgc: () => of([]),
            getKpis: () => of({ total: 10, informativas: 1, enProceso: 4, enviadas: 2, aprobadas: 2, rechazadas: 1, tasaConversionPorcentaje: null, seguimientoAtrasado: 1, montos: [] }),
            getUnidadesDeNegocio: () => of([{ unidadId: 1, nombre: 'Matriz' }]),
            getAlcanceSucursal: () => of({ verTodas: true, unidadId: 1, unidadNombre: 'Matriz' })
        };
        await TestBed.configureTestingModule({
            imports: [NoopAnimationsModule, MatIconTestingModule, QuoteListComponent],
            providers: [
                { provide: QuotesService, useValue: quotes },
                { provide: ChatNotificationService, useValue: jasmine.createSpyObj('Chat', ['showSuccess', 'showWarning', 'showError']) },
                { provide: Router, useValue: { url: '/admin/quotes', navigate: () => Promise.resolve(true) } },
                { provide: ActivatedRoute, useValue: {} },
                { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(null) }) } },
                { provide: PedidosService, useValue: jasmine.createSpyObj('PedidosService', ['convertirDesdeCotizacion']) },
                { provide: CotizacionEtapasService, useValue: jasmine.createSpyObj('CotizacionEtapasService', ['autorizacionCliente']) }
            ]
        }).compileComponents();
        localStorage.removeItem('cotizaciones.unidadId');
    });

    afterEach(() => {
        localStorage.removeItem('cotizaciones.vista');
        localStorage.removeItem('cotizaciones.unidadId');
    });

    const pintar = (vista: 'lista' | 'tablero') => {
        const f = TestBed.createComponent(QuoteListComponent);
        f.componentInstance.vista = vista;
        f.componentInstance.permisosDisponibles = ['btnAdd', 'btnEdit', 'btnDelete'];
        f.detectChanges();
        return f.nativeElement as HTMLElement;
    };
    const clases = (el: Element | null) => Array.from(el?.classList ?? []);

    it('La_raiz_hace_scroll_en_celular_y_solo_se_recorta_desde_sm', () => {
        const raiz = pintar('lista').firstElementChild!;
        expect(clases(raiz)).toContain('overflow-y-auto');
        expect(clases(raiz)).toContain('sm:overflow-hidden');
        expect(clases(raiz)).not.toContain('overflow-hidden');
    });

    it('El_contenido_no_se_encoge_en_celular_ni_en_la_lista_ni_en_el_tablero', () => {
        for (const vista of ['lista', 'tablero'] as const) {
            const host = pintar(vista);
            const contenido = host.querySelector(vista === 'lista' ? 'mat-paginator' : '[data-testid="tablero-cotizaciones"]')!;
            expect(contenido).not.toBeNull();
            // Ningún ancestro puede ser flex-auto/min-h-0 a secas ni recortar: eso es lo que dejaba el contenido sin altura.
            for (let el = contenido.parentElement; el && el !== host; el = el.parentElement) {
                const c = clases(el);
                expect(c).not.toContain('overflow-hidden', el.className);
                if (c.includes('flex-auto')) fail('flex-auto sin prefijo sm: en ' + el.className);
            }
        }
    });
});
