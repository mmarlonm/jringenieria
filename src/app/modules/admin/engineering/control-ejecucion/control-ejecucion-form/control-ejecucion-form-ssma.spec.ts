import { ControlEjecucionFormComponent } from './control-ejecucion-form.component';
import { FormBuilder } from '@angular/forms';
import Swal from 'sweetalert2';

describe('ControlEjecucionFormComponent - Seguridad, salud y medio ambiente y Plan de trabajo', () => {
    let component: ControlEjecucionFormComponent;
    let chat: { setContext: jasmine.Spy; clearContext: jasmine.Spy };

    const SSMA_SUBCARPETAS = ['Permisos de trabajo', 'Checklist', 'Registro de incidentes', 'Plática de seguridad de 5 min'];

    function crear(conChat = true) {
        chat = { setContext: jasmine.createSpy('setContext'), clearContext: jasmine.createSpy('clearContext') };
        const cdr = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges', 'markForCheck']);
        component = new ControlEjecucionFormComponent(
            { snapshot: { paramMap: { get: () => '10' } } } as any,
            jasmine.createSpyObj('Router', ['navigate']) as any,
            new FormBuilder(),
            jasmine.createSpyObj('MatDialog', ['open']),
            jasmine.createSpyObj('EngineeringService', ['descargarArchivoEjecucion', 'getToken']),
            jasmine.createSpyObj('UsersService', ['getUsers']),
            jasmine.createSpyObj('SubcontratacionService', ['getPersonal', 'getEquiposDisponibles']),
            cdr,
            (conChat ? chat : undefined) as any
        );
        component.idSeguimiento = 10;
        component.apartados = [
            { id: 1, nombre: 'AST', label: "AST's", esEditable: false, subcarpetasPredeterminadas: [] },
            { id: 12, nombre: 'PlanTrabajo', label: 'Plan de trabajo', esEditable: false, subcarpetasPredeterminadas: [] },
            { id: 13, nombre: 'SSMA', label: 'Seguridad, salud y medio ambiente', esEditable: false, subcarpetasPredeterminadas: SSMA_SUBCARPETAS }
        ];
        component.archivos = [];
    }

    beforeEach(() => crear());

    describe('subcarpetas predeterminadas', () => {
        it('SSMA_muestra_sus_cuatro_carpetas_en_orden_aunque_no_tengan_archivos', () => {
            expect(component.getSubcarpetasByCategory('SSMA')).toEqual(SSMA_SUBCARPETAS);
        });

        it('Las_carpetas_creadas_por_archivos_van_despues_de_las_predeterminadas_sin_duplicarse', () => {
            component.archivos = [
                { nombreArchivo: 'Checklist/lista-1.pdf', tipo: 'SSMA' },
                { nombreArchivo: 'Simulacros/acta.pdf', tipo: 'SSMA' },
                { nombreArchivo: 'Auditorías/2026.pdf', tipo: 'SSMA' },
                { nombreArchivo: 'suelto.pdf', tipo: 'SSMA' }
            ];
            expect(component.getSubcarpetasByCategory('SSMA')).toEqual([...SSMA_SUBCARPETAS, 'Auditorías', 'Simulacros']);
        });

        it('Un_apartado_sin_predeterminadas_sigue_mostrando_solo_las_de_sus_archivos', () => {
            component.archivos = [{ nombreArchivo: 'Revision/a.pdf', tipo: 'AST' }];
            expect(component.getSubcarpetasByCategory('AST')).toEqual(['Revision']);
            expect(component.getSubcarpetasByCategory('PlanTrabajo')).toEqual([]);
        });

        it('Si_el_API_todavia_no_manda_el_campo_no_truena', () => {
            component.apartados = [{ id: 13, nombre: 'SSMA', label: 'SSMA' }];
            expect(component.getSubcarpetasByCategory('SSMA')).toEqual([]);
            component.apartados = null as any;
            expect(component.getSubcarpetasByCategory('SSMA')).toEqual([]);
        });
    });

    describe('Registro de incidentes', () => {
        it('Solo_es_registro_la_subcarpeta_Registro_de_incidentes_de_SSMA', () => {
            expect(component.esRegistroIncidentes('SSMA')).toBeFalse();
            component.activeSubcarpetas['SSMA'] = 'Checklist';
            expect(component.esRegistroIncidentes('SSMA')).toBeFalse();
            component.activeSubcarpetas['SSMA'] = 'Registro de incidentes';
            expect(component.esRegistroIncidentes('SSMA')).toBeTrue();
            component.activeSubcarpetas['AST'] = 'Registro de incidentes';
            expect(component.esRegistroIncidentes('AST')).toBeFalse();
        });

        it('No_se_suben_archivos_sueltos_al_registro_y_se_explica_como_adjuntar', () => {
            component.activeSubcarpetas['SSMA'] = 'Registro de incidentes';
            const fire = spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ isConfirmed: true } as any));
            const clic = jasmine.createSpy('click');
            spyOn(document, 'getElementById').and.returnValue({ click: clic } as any);
            const alSeleccionar = spyOn(component, 'onFileSelected');

            component.triggerFileInput('SSMA');
            component.onFileDropped({
                preventDefault: () => {}, stopPropagation: () => {},
                dataTransfer: { files: [new File(['x'], 'a.pdf')] }
            } as any, 'SSMA');

            expect(clic).not.toHaveBeenCalled();
            expect(alSeleccionar).not.toHaveBeenCalled();
            expect(fire).toHaveBeenCalledTimes(2);
            expect(fire.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ title: 'Registra el incidente' }));
        });

        it('En_las_demas_carpetas_de_SSMA_si_se_suben_archivos', () => {
            component.activeSubcarpetas['SSMA'] = 'Checklist';
            const clic = jasmine.createSpy('click');
            spyOn(document, 'getElementById').and.returnValue({ click: clic } as any);
            component.triggerFileInput('SSMA');
            expect(clic).toHaveBeenCalled();
        });
    });

    describe('Rayito (chat con IA)', () => {
        it('Al_cargar_el_proyecto_le_da_el_contexto_sin_datos_de_mas', () => {
            component.ejecucion = {
                idEjecucion: 1, idSeguimiento: 10, tituloProyecto: 'Subestación Norte', empresa: 'Industrias Alfa', actividad: 'Suministro',
                tipo: 'Construcción', utilidadEsperada: 999999, montoTotalEstimado: 123456
            } as any;

            component.actualizarContextoIa();

            const [modulo, datos] = chat.setContext.calls.mostRecent().args;
            expect(modulo).toBe('Seguimiento de Proyectos');
            expect(datos.proyecto).toEqual({ idSeguimiento: 10, titulo: 'Subestación Norte', empresa: 'Industrias Alfa', actividad: 'Suministro', tipo: 'Construcción' });
            expect(JSON.stringify(datos)).not.toContain('999999'); // utilidades y montos no se mandan
            expect(JSON.stringify(datos)).not.toContain('123456');
        });

        it('Al_salir_de_la_pantalla_limpia_el_contexto', () => {
            component.ngOnDestroy();
            expect(chat.clearContext).toHaveBeenCalled();
        });

        it('Sin_servicio_de_chat_todo_sigue_funcionando', () => {
            crear(false);
            expect(() => component.actualizarContextoIa()).not.toThrow();
            expect(() => component.ngOnDestroy()).not.toThrow();
        });
    });

    it('El_nombre_del_proyecto_junta_titulo_y_empresa_o_cae_al_numero', () => {
        component.ejecucion = { tituloProyecto: 'Subestación Norte', empresa: 'Industrias Alfa' } as any;
        expect(component.nombreProyecto).toBe('Subestación Norte · Industrias Alfa');
        component.ejecucion = {} as any;
        expect(component.nombreProyecto).toBe('Proyecto #10');
    });
});
