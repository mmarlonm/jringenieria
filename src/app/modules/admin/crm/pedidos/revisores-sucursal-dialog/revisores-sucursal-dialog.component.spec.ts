import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { of, throwError } from 'rxjs';
import Swal from 'sweetalert2';
import { RevisoresSucursalDialogComponent } from './revisores-sucursal-dialog.component';
import { PedidosService } from '../pedidos.service';
import { RevisoresPedidos } from '../pedidos.types';

describe('RevisoresSucursalDialogComponent', () => {
    const datos: RevisoresPedidos = {
        sucursales: [
            { unidadId: 1, nombre: 'Querétaro', revisores: [{ id: 5, usuarioId: 20, nombre: 'Ana', email: 'ana@jr.com', areas: ['Sucursal'] }] },
            { unidadId: 2, nombre: 'Celaya', revisores: [] }
        ],
        candidatos: [
            { usuarioId: 20, nombre: 'Ana', email: 'ana@jr.com', areas: ['Sucursal'] },
            { usuarioId: 21, nombre: 'Beto', email: null, areas: ['Administración'] }
        ]
    };

    function crear(servicio: jasmine.SpyObj<PedidosService>) {
        TestBed.configureTestingModule({
            imports: [RevisoresSucursalDialogComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [{ provide: PedidosService, useValue: servicio }]
        });
        const fixture = TestBed.createComponent(RevisoresSucursalDialogComponent);
        fixture.detectChanges();
        return { fixture, component: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
    }

    function servicio() {
        const s = jasmine.createSpyObj<PedidosService>('PedidosService', ['obtenerRevisores', 'agregarRevisor', 'quitarRevisor']);
        s.obtenerRevisores.and.returnValue(of(datos));
        return s;
    }

    it('Muestra_cada_sucursal_y_avisa_la_que_no_tiene_revisores', () => {
        const { el } = crear(servicio());

        expect(el.querySelector('[data-testid="sucursal-1"]')?.textContent).toContain('Ana');
        expect(el.querySelector('[data-testid="sucursal-2"]')?.textContent).toContain('a nadie');
    });

    it('Agregar_manda_usuario_y_sucursal_y_pinta_lo_que_responde_el_API', () => {
        const s = servicio();
        const nuevo: RevisoresPedidos = {
            ...datos,
            sucursales: [datos.sucursales[0], { unidadId: 2, nombre: 'Celaya', revisores: [{ id: 6, usuarioId: 21, nombre: 'Beto', email: null, areas: ['Administración'] }] }]
        };
        s.agregarRevisor.and.returnValue(of(nuevo));
        const { fixture, component, el } = crear(s);

        component.usuarioId = 21;
        component.unidadId = 2;
        component.agregar();
        fixture.detectChanges();

        expect(s.agregarRevisor).toHaveBeenCalledWith(21, 2);
        expect(component.usuarioId).toBeNull();
        expect(el.querySelector('[data-testid="sucursal-2"]')?.textContent).toContain('sin correo');
    });

    it('Quitar_pide_confirmacion', async () => {
        const s = servicio();
        s.quitarRevisor.and.returnValue(of({ ...datos, sucursales: [{ ...datos.sucursales[0], revisores: [] }, datos.sucursales[1]] }));
        spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ isConfirmed: true } as any));
        const { component } = crear(s);

        await component.quitar(datos.sucursales[0], datos.sucursales[0].revisores[0]);

        expect(s.quitarRevisor).toHaveBeenCalledWith(5);
    });

    it('Sin_permiso_muestra_el_mensaje_del_API', () => {
        const s = servicio();
        s.obtenerRevisores.and.returnValue(throwError(() => ({ error: { mensaje: 'Solo administradores' } })));
        const { el } = crear(s);

        expect(el.querySelector('[data-testid="error-revisores"]')?.textContent).toContain('Solo administradores');
    });
});
