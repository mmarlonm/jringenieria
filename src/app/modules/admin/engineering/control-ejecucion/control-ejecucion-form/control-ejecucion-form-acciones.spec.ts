import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ControlEjecucionFormComponent } from './control-ejecucion-form.component';
import { ChatIaService } from 'app/core/services/chat-ia.service';
import { EngineeringService } from '../../engineering.service';
import { SubcontratacionService } from '../../subcontratacion.service';
import { UsersService } from 'app/modules/admin/security/users/users.service';
import { SsmaRegistroResumenComponent } from './ssma/ssma-registro-resumen.component';
import { MaterialesTrazabilidadComponent } from './materiales-trazabilidad/materiales-trazabilidad.component';
import { FinanzasKpiSalidasComponent } from './finanzas-kpi-salidas/finanzas-kpi-salidas.component';
import { EvidenciasEtapasComponent } from '../../cotizacion-etapas/evidencias-etapas/evidencias-etapas.component';
import { OnlyOfficeEditorComponent } from '@fuse/components/only-office-editor/only-office-editor.component';

/**
 * Cancelar y Guardar de la edición de un proyecto (control de ejecución) viven en un bloque
 * flotante abajo a la derecha: con un nombre de proyecto largo en el encabezado se perdían.
 */
describe('ControlEjecucionFormComponent - acciones flotantes', () => {
    let fixture: ComponentFixture<ControlEjecucionFormComponent>;
    let component: ControlEjecucionFormComponent;
    let guardar: jasmine.Spy;

    const NOMBRE_LARGO =
        'FLETE DE TRES TRANSFORMADORES, EUIPO LOW BOY DE 3000/3750 kVA, 3 FASES DE VOLTRAN A BLUE TISUE';

    /** Servicio de mentira: cualquier método responde una lista vacía; la ejecución trae el nombre largo. */
    function servicioFalso(sobrescribe: Record<string, unknown> = {}): any {
        return new Proxy({ ...sobrescribe }, {
            get: (destino: any, nombre: string | symbol) => {
                if (nombre in destino) return destino[nombre];
                if (nombre === 'then' || typeof nombre === 'symbol') return undefined;
                return () => of([]);
            }
        });
    }

    function montar(): HTMLElement {
        TestBed.configureTestingModule({
            imports: [ControlEjecucionFormComponent, NoopAnimationsModule, MatIconTestingModule],
            providers: [
                provideRouter([]),
                { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '120' } } } },
                {
                    provide: EngineeringService,
                    useValue: servicioFalso({
                        getSeguimientoEjecucionById: () => of({
                            idEjecucion: 1,
                            idSeguimiento: 120,
                            actividad: NOMBRE_LARGO,
                            tituloProyecto: 'FLETE DE TRES TRANSFORMADORES DE VOLTRAN',
                            nombreSolicitante: 'David Zarazua',
                            empresa: 'WEG',
                            tipo: 'Gestiones y trámites'
                        })
                    })
                },
                { provide: ChatIaService, useValue: { setContext: () => {}, clearContext: () => {} } },
                { provide: UsersService, useValue: servicioFalso() },
                { provide: SubcontratacionService, useValue: servicioFalso() }
            ]
        });
        TestBed.overrideComponent(ControlEjecucionFormComponent, {
            remove: {
                imports: [
                    SsmaRegistroResumenComponent,
                    MaterialesTrazabilidadComponent,
                    FinanzasKpiSalidasComponent,
                    EvidenciasEtapasComponent,
                    OnlyOfficeEditorComponent
                ]
            },
            add: { schemas: [NO_ERRORS_SCHEMA] }
        });

        fixture = TestBed.createComponent(ControlEjecucionFormComponent);
        component = fixture.componentInstance;
        guardar = spyOn(component, 'saveGeneralInfo');
        fixture.detectChanges();
        return fixture.nativeElement as HTMLElement;
    }

    function consulta<T extends HTMLElement = HTMLElement>(el: HTMLElement, testId: string): T | null {
        return el.querySelector<T>(`[data-testid="${testId}"]`);
    }

    afterEach(() => {
        localStorage.removeItem('gantt_selected_tab_idx_120');
    });

    it('Cancelar y Guardar ya no están en el encabezado donde el nombre largo los empujaba fuera de la pantalla', () => {
        const el = montar();
        fixture.detectChanges();

        const encabezado = el.querySelector('h1')!.closest('div.border-b') as HTMLElement;
        expect(encabezado).not.toBeNull();
        expect(consulta(encabezado, 'btn-guardar')).toBeNull();
        expect(consulta(encabezado, 'btn-cancelar')).toBeNull();
        // Solo queda «Volver»: ningún botón de acción (los de guardar/cancelar eran mat-raised-button).
        expect(encabezado.querySelector('button')).toBeNull();
        expect(encabezado.querySelector('[mat-raised-button]')).toBeNull();
        expect(encabezado.textContent).not.toContain('Guardar');
    });

    it('los dos botones van en un bloque flotante abajo a la derecha', () => {
        const el = montar();
        fixture.detectChanges();

        const bloque = consulta(el, 'acciones-flotantes')!;
        expect(bloque).not.toBeNull();
        const clases = Array.from(bloque.classList);
        expect(clases).toContain('fixed');
        expect(clases.some(c => c.startsWith('bottom-'))).toBeTrue();
        expect(clases.some(c => c.startsWith('right-') || c.startsWith('lg:right-'))).toBeTrue();
        expect(consulta(bloque, 'btn-cancelar')).not.toBeNull();
        expect(consulta(bloque, 'btn-guardar')).not.toBeNull();
    });

    it('Cancelar lleva a la lista de control de ejecución y se llama Cancelar', () => {
        const el = montar();
        fixture.detectChanges();

        const cancelar = consulta<HTMLAnchorElement>(el, 'btn-cancelar')!;
        expect(cancelar.textContent).toContain('Cancelar');
        expect(cancelar.getAttribute('href')).toBe('/engineering/control-ejecucion');
    });

    it('Guardar llama al guardado de la información general', () => {
        const el = montar();
        fixture.detectChanges();

        const boton = consulta<HTMLButtonElement>(el, 'btn-guardar')!;
        expect(boton.textContent).toContain('Guardar');
        boton.click();

        expect(guardar).toHaveBeenCalledTimes(1);
    });

    it('Guardar se bloquea y avisa mientras guarda', () => {
        const el = montar();
        fixture.detectChanges();
        const boton = consulta<HTMLButtonElement>(el, 'btn-guardar')!;
        expect(boton.disabled).toBeFalse();

        component.isSaving = true;
        fixture.detectChanges();

        expect(boton.disabled).toBeTrue();
        expect(boton.textContent).toContain('Guardando');
    });

    it('Guardar se bloquea si el formulario es inválido', () => {
        const el = montar();
        fixture.detectChanges();

        component.form.get('utilidadEsperada')!.setValue(-5);
        fixture.detectChanges();

        expect(component.form.invalid).toBeTrue();
        expect(consulta<HTMLButtonElement>(el, 'btn-guardar')!.disabled).toBeTrue();
    });

    it('el nombre largo se recorta con puntos suspensivos y se puede leer completo al pasar el cursor', () => {
        const el = montar();
        fixture.detectChanges();

        const titulo = el.querySelector('h1')!;
        expect(titulo.classList).toContain('truncate');
        expect(titulo.getAttribute('title')).toContain(NOMBRE_LARGO);
        expect(titulo.getAttribute('title')).toContain('FLETE DE TRES TRANSFORMADORES DE VOLTRAN');
        // El contenedor del título puede encogerse; sin min-w-0 el texto se sale de la pantalla.
        expect(titulo.parentElement!.classList).toContain('min-w-0');
        expect(titulo.parentElement!.parentElement!.classList).toContain('min-w-0');
    });
});
