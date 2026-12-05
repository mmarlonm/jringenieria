import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { UsersService } from 'app/modules/admin/security/users/users.service';
import { CatalogoProspecto, CatalogoProspectosCatalogos, CatalogoProspectosService } from '../catalogo-prospectos.service';
import { ProspectoFormDialogComponent } from './prospecto-form-dialog.component';
import { ProspectoSeguimientoDialogComponent } from './prospecto-seguimiento-dialog.component';
import { ProspectoConvertirDialogComponent } from './prospecto-convertir-dialog.component';

const catalogos: CatalogoProspectosCatalogos = {
    origenes: ['Expo', 'WhatsApp'], unidadesNegocio: ['Ingeniería', 'Servicios'], medios: ['Llamada', 'Visita'],
    estatus: ['Activo', 'Convertido', 'Descartado'], diasEntreSeguimientos: 30
};

const existente: CatalogoProspecto = {
    id: 4, empresa: 'Industrias Norte', nombreContacto: 'Luis Pérez', puesto: 'Gerente', telefono: '771', email: 'l@n.com', origen: 'Expo', nombreExpo: 'Expo Eléctrica 2026',
    fechaPrimerContacto: '2026-09-20T00:00:00', unidadNegocioInteres: 'Servicios', asesorUsuarioId: 3, asesorNombre: 'Ana', observaciones: 'obs',
    estatus: 'Activo', proximoSeguimiento: '2026-10-20T00:00:00', alarmaVencida: false, diasParaSeguimiento: 10, totalSeguimientos: 3,
    fechaRegistro: '2026-09-20T09:00:00'
};

function preparar(componente: any, data: unknown) {
    const servicio = jasmine.createSpyObj<CatalogoProspectosService>('CatalogoProspectosService', ['crear', 'actualizar', 'agregarSeguimiento', 'convertirALead', 'resumen']);
    servicio.resumen.and.returnValue(of({ activos: 0, vencidos: 0, proximosSieteDias: 0, convertidos: 0, descartados: 0,
        porExpo: [{ nombreExpo: 'Expo Eléctrica 2026', total: 3, convertidos: 1 }] }));
    const ref = jasmine.createSpyObj<MatDialogRef<any>>('MatDialogRef', ['close']);
    const usuarios = jasmine.createSpyObj<UsersService>('UsersService', ['getUsers']);
    usuarios.getUsers.and.returnValue(of([{ usuarioId: 3, nombreUsuario: 'Ana Asesora' }] as any));
    TestBed.configureTestingModule({
        imports: [componente, NoopAnimationsModule, MatIconTestingModule],
        providers: [
            { provide: CatalogoProspectosService, useValue: servicio },
            { provide: MatDialogRef, useValue: ref },
            { provide: MAT_DIALOG_DATA, useValue: data },
            { provide: UsersService, useValue: usuarios }
        ]
    });
    const fixture = TestBed.createComponent(componente);
    fixture.detectChanges();
    return { fixture, servicio, ref, c: fixture.componentInstance as any, html: fixture.nativeElement as HTMLElement };
}

describe('Catálogo de Prospectos: diálogo de la ficha', () => {
    it('El_alta_no_guarda_si_faltan_datos_obligatorios', () => {
        const { servicio, c } = preparar(ProspectoFormDialogComponent, { catalogos });
        c.guardar();
        expect(servicio.crear).not.toHaveBeenCalled();
        expect(c.form.get('empresa').touched).toBeTrue();
        expect(c.form.get('origen').invalid).toBeTrue();
        expect(c.form.get('asesorUsuarioId').invalid).toBeTrue();
    });

    it('El_alta_valida_manda_fechas_yyyy_MM_dd_y_textos_recortados', () => {
        const { servicio, ref, c } = preparar(ProspectoFormDialogComponent, { catalogos });
        servicio.crear.and.returnValue(of({ id: 9 } as any));
        c.form.patchValue({
            empresa: '  Industrias Norte ', nombreContacto: ' Luis ', puesto: '', telefono: ' 771 ', email: 'luis@norte.com', origen: 'Expo', nombreExpo: ' Expo Pack ',
            fechaPrimerContacto: new Date(2026, 10, 3, 23, 30), unidadNegocioInteres: 'Ingeniería', asesorUsuarioId: 3,
            proximoSeguimiento: new Date(2026, 11, 15), observaciones: ' quiere cotizar '
        });

        c.guardar();

        expect(servicio.crear).toHaveBeenCalledWith({
            empresa: 'Industrias Norte', nombreContacto: 'Luis', puesto: null, telefono: '771', email: 'luis@norte.com', origen: 'Expo', nombreExpo: 'Expo Pack',
            fechaPrimerContacto: '2026-11-03', unidadNegocioInteres: 'Ingeniería', asesorUsuarioId: 3, observaciones: 'quiere cotizar',
            proximoSeguimiento: '2026-12-15'
        });
        expect(ref.close).toHaveBeenCalledWith({ id: 9 } as any);
    });

    it('Un_correo_mal_escrito_no_deja_guardar', () => {
        const { servicio, c } = preparar(ProspectoFormDialogComponent, { catalogos });
        c.form.patchValue({ empresa: 'E', nombreContacto: 'C', email: 'sin-arroba', origen: 'Expo', unidadNegocioInteres: 'Servicios', asesorUsuarioId: 3 });
        c.guardar();
        expect(servicio.crear).not.toHaveBeenCalled();
    });

    it('Editar_precarga_la_ficha_y_no_manda_proximo_seguimiento', () => {
        const { servicio, ref, c } = preparar(ProspectoFormDialogComponent, { prospecto: existente, catalogos });
        servicio.actualizar.and.returnValue(of({ id: 4 } as any));
        expect(c.esEdicion).toBeTrue();
        expect(c.form.value.empresa).toBe('Industrias Norte');
        expect(c.form.value.fechaPrimerContacto.getDate()).toBe(20);

        c.form.patchValue({ puesto: 'Director' });
        c.guardar();

        const [id, dto] = servicio.actualizar.calls.mostRecent().args;
        expect(id).toBe(4);
        expect(dto.puesto).toBe('Director');
        expect(dto.fechaPrimerContacto).toBe('2026-09-20');
        expect('proximoSeguimiento' in dto).toBeFalse();
        expect(ref.close).toHaveBeenCalled();
    });

    it('Con_origen_Expo_aparece_y_se_exige_el_nombre_de_la_expo_con_sugerencias', () => {
        const { fixture, servicio, c, html } = preparar(ProspectoFormDialogComponent, { catalogos });
        servicio.crear.and.returnValue(of({ id: 9 } as any));
        expect(html.querySelector('[data-testid="campo-nombre-expo"]')).toBeNull();

        c.form.patchValue({ empresa: 'E', nombreContacto: 'C', origen: 'Expo', unidadNegocioInteres: 'Servicios', asesorUsuarioId: 3 });
        fixture.detectChanges();
        expect(html.querySelector('[data-testid="campo-nombre-expo"]')).not.toBeNull();
        expect(Array.from(html.querySelectorAll('#expos-prospectos option')).map((o: any) => o.value)).toEqual(['Expo Eléctrica 2026']);
        c.guardar();
        expect(servicio.crear).not.toHaveBeenCalled();
        expect(c.form.get('nombreExpo').invalid).toBeTrue();

        // con otro origen ya no se pide y no se manda lo que se haya escrito
        c.form.patchValue({ nombreExpo: 'Expo Pack', origen: 'WhatsApp' });
        fixture.detectChanges();
        expect(html.querySelector('[data-testid="campo-nombre-expo"]')).toBeNull();
        c.guardar();
        expect(servicio.crear.calls.mostRecent().args[0].nombreExpo).toBeNull();
    });

    it('Editar_precarga_el_nombre_de_la_expo', () => {
        const { c } = preparar(ProspectoFormDialogComponent, { prospecto: existente, catalogos });
        expect(c.form.value.nombreExpo).toBe('Expo Eléctrica 2026');
        expect(c.form.valid).toBeTrue();
    });

    it('Un_error_del_API_se_muestra_y_permite_reintentar', () => {
        const { fixture, servicio, ref, c, html } = preparar(ProspectoFormDialogComponent, { catalogos });
        servicio.crear.and.returnValue(throwError(() => ({ error: { mensaje: 'El asesor asignado no existe.' } })));
        c.form.patchValue({ empresa: 'E', nombreContacto: 'C', origen: 'Expo', nombreExpo: 'Expo Pack', unidadNegocioInteres: 'Servicios', asesorUsuarioId: 3 });

        c.guardar();
        fixture.detectChanges();

        expect(html.querySelector('[data-testid="error-form"]')!.textContent).toContain('El asesor asignado no existe.');
        expect(c.guardando).toBeFalse();
        expect(ref.close).not.toHaveBeenCalled();
    });
});

describe('Catálogo de Prospectos: diálogo de seguimiento', () => {
    const data = { prospecto: existente, catalogos };

    it('Propone_la_fecha_del_contacto_mas_30_dias_y_la_recalcula_al_cambiar_la_fecha', () => {
        const { c } = preparar(ProspectoSeguimientoDialogComponent, data);
        const hoy = new Date();
        const esperado = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 30);
        const p: Date = c.form.value.proximoSeguimiento;
        expect([p.getFullYear(), p.getMonth(), p.getDate()]).toEqual([esperado.getFullYear(), esperado.getMonth(), esperado.getDate()]);

        c.form.patchValue({ fechaSeguimiento: new Date(2026, 0, 10) });
        c.sugerirProximo();
        expect(c.form.value.proximoSeguimiento.getMonth()).toBe(1);   // 9 de febrero
        expect(c.form.value.proximoSeguimiento.getDate()).toBe(9);
        expect(c.minimoProximo.getDate()).toBe(11);
    });

    it('No_registra_sin_medio_ni_resultado', () => {
        const { servicio, c } = preparar(ProspectoSeguimientoDialogComponent, data);
        c.guardar();
        expect(servicio.agregarSeguimiento).not.toHaveBeenCalled();
        expect(c.form.get('medio').invalid).toBeTrue();
        expect(c.form.get('resultado').invalid).toBeTrue();
    });

    it('Registra_con_fechas_yyyy_MM_dd_y_cierra_con_el_prospecto_actualizado', () => {
        const { servicio, ref, c } = preparar(ProspectoSeguimientoDialogComponent, data);
        servicio.agregarSeguimiento.and.returnValue(of({ id: 4 } as any));
        c.form.patchValue({
            fechaSeguimiento: new Date(2026, 10, 3, 22, 0), medio: 'Visita', resultado: '  Visita a planta ', acuerdos: ' ', proximoSeguimiento: new Date(2099, 11, 3) // lejos: el mínimo del datepicker es «hoy + 1»
        });

        c.guardar();

        expect(servicio.agregarSeguimiento).toHaveBeenCalledWith(4, {
            fechaSeguimiento: '2026-11-03', medio: 'Visita', resultado: 'Visita a planta', acuerdos: null, proximoSeguimiento: '2099-12-03'
        });
        expect(ref.close).toHaveBeenCalledWith({ id: 4 } as any);
    });

    it('El_dialogo_avisa_que_lo_capturado_no_se_podra_editar', () => {
        const { html } = preparar(ProspectoSeguimientoDialogComponent, data);
        expect(html.textContent).toContain('no se podrá editar ni borrar');
    });

    it('Muestra_el_error_del_API', () => {
        const { fixture, servicio, c, html } = preparar(ProspectoSeguimientoDialogComponent, data);
        servicio.agregarSeguimiento.and.returnValue(throwError(() => ({ error: { mensaje: 'La fecha del seguimiento no puede ser futura.' } })));
        c.form.patchValue({ medio: 'Llamada', resultado: 'ok' });
        c.guardar();
        fixture.detectChanges();
        expect(html.querySelector('[data-testid="error-form"]')!.textContent).toContain('no puede ser futura');
    });
});

describe('Catálogo de Prospectos: diálogo de conversión a Lead', () => {
    const data = { prospecto: existente };

    it('Explica_que_el_historial_viaja_con_el_lead', () => {
        const { html } = preparar(ProspectoConvertirDialogComponent, data);
        expect(html.textContent).toContain('3');
        expect(html.textContent).toContain('seguimientos');
        expect(html.textContent).toContain('Lead');
    });

    it('Pide_necesidad_y_sucursal', () => {
        const { servicio, c } = preparar(ProspectoConvertirDialogComponent, data);
        c.convertir();
        expect(servicio.convertirALead).not.toHaveBeenCalled();
        expect(c.form.get('necesidadInicial').invalid).toBeTrue();
        expect(c.form.get('sucursalQueRecibe').invalid).toBeTrue();
    });

    it('Convierte_con_los_datos_recortados_y_cierra_con_el_resultado', () => {
        const { servicio, ref, c } = preparar(ProspectoConvertirDialogComponent, data);
        const resultado = { leadId: 12, yaExistia: false, mensaje: 'ok' };
        servicio.convertirALead.and.returnValue(of(resultado));
        c.form.patchValue({ necesidadInicial: '  Subestación 13.8 kV ', sucursalQueRecibe: 'Pachuca' });

        c.convertir();

        expect(servicio.convertirALead).toHaveBeenCalledWith(4, { necesidadInicial: 'Subestación 13.8 kV', sucursalQueRecibe: 'Pachuca' });
        expect(ref.close).toHaveBeenCalledWith(resultado);
    });

    it('Muestra_el_error_si_el_API_rechaza_la_conversion', () => {
        const { fixture, servicio, ref, c, html } = preparar(ProspectoConvertirDialogComponent, data);
        servicio.convertirALead.and.returnValue(throwError(() => ({ error: { mensaje: 'Un prospecto descartado no se convierte; reactívalo primero.' } })));
        c.form.patchValue({ necesidadInicial: 'x', sucursalQueRecibe: 'Puebla' });
        c.convertir();
        fixture.detectChanges();
        expect(html.querySelector('[data-testid="error-form"]')!.textContent).toContain('reactívalo primero');
        expect(c.guardando).toBeFalse();
        expect(ref.close).not.toHaveBeenCalled();
    });
});
