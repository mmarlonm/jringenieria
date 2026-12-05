import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { NotificationsService } from './notifications.service';
import { Notification } from './notifications.types';
import { AvisosModuloComponent, folioDeAviso } from './avisos-modulo.component';

describe('AvisosModuloComponent', () => {
    let fixture: ComponentFixture<AvisosModuloComponent>;
    let avisos$: BehaviorSubject<Notification[]>;
    let servicio: { notifications$: any; markAsReadApi: jasmine.Spy };
    let router: { url: string; events: Subject<any>; navigateByUrl: jasmine.Spy };

    const aviso = (id: string, tipo: string, link: string, referenciaId: number, read = false): Notification =>
        ({ id, tipo, link, referenciaId, read, view: true, description: 'Mensaje ' + id, time: '2026-12-05T10:00:00Z' });

    function crear(url: string, lista: Notification[]): void {
        avisos$ = new BehaviorSubject(lista);
        servicio = { notifications$: avisos$.asObservable(), markAsReadApi: jasmine.createSpy('markAsReadApi').and.returnValue(of({})) };
        router = { url, events: new Subject(), navigateByUrl: jasmine.createSpy('navigateByUrl') };
        TestBed.configureTestingModule({
            imports: [AvisosModuloComponent, MatIconTestingModule],
            providers: [
                { provide: NotificationsService, useValue: servicio },
                { provide: Router, useValue: router }
            ]
        });
        fixture = TestBed.createComponent(AvisosModuloComponent);
        fixture.detectChanges();
    }

    const el = (): HTMLElement => fixture.nativeElement;

    it('en Pedidos muestra solo los avisos sin leer de Pedidos con su folio', () => {
        crear('/crm/pedidos', [
            aviso('1', 'Pedido', '/crm/pedidos/12', 12),
            aviso('2', 'Pedido', '/crm/pedidos/13', 13, true),
            aviso('3', 'Lead', '/crm/leads', 4)
        ]);
        const folios = Array.from(el().querySelectorAll('[data-testid="aviso-folio"]')).map(e => e.textContent?.trim());
        expect(folios).toEqual(['Pedido #12']);
    });

    it('fuera de los módulos comerciales e Ingeniería no muestra nada', () => {
        crear('/dashboards/tasks', [aviso('1', 'Tarea', '/dashboards/tasks?id=1', 1)]);
        expect(el().querySelector('[data-testid="avisos-modulo"]')).toBeNull();
    });

    it('al abrir un aviso lo marca leído y abre el registro', () => {
        crear('/crm/pedidos', [aviso('1', 'Pedido', '/crm/pedidos/12', 12)]);
        (el().querySelector('[data-testid="aviso-1"]') as HTMLButtonElement).click();
        expect(servicio.markAsReadApi).toHaveBeenCalledWith('1');
        expect(router.navigateByUrl).toHaveBeenCalledWith('/crm/pedidos/12');
    });

    it('marcar como leídos marca todos los del módulo', () => {
        crear('/engineering/solicitud-cliente', [
            aviso('1', 'Cotizacion1', '/engineering/solicitud-cliente', 10),
            aviso('2', 'Cotizacion1', '/engineering/solicitud-cliente', 11)
        ]);
        (el().querySelector('[data-testid="avisos-marcar-todos"]') as HTMLButtonElement).click();
        expect(servicio.markAsReadApi.calls.allArgs()).toEqual([['1'], ['2']]);
    });

    it('nombra el folio según el tipo', () => {
        expect(folioDeAviso(aviso('1', 'CotizacionPdf', '/dashboards/quote-products', 10))).toBe('Caso #10');
        expect(folioDeAviso(aviso('1', 'CotProducto', '/dashboards/quote-products/5', 5))).toBe('Cotización #5');
        expect(folioDeAviso(aviso('1', 'Requerimiento', '/crm/requerimientos', 8))).toBe('Req. #8');
    });
});
