import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import Swal from 'sweetalert2';
import { FormularioProductoDto } from 'app/modules/admin/dashboards/surveys-products/surveys.service';
import { SurveyProductosService } from '../survey-productos.service';
import { DetailComponent } from './detail.component';

/** Las respuestas salían todas «Querétaro» porque, sin dato de sucursal, el formulario mandaba 1 por defecto. */
describe('DetailComponent — sucursal de la respuesta', () => {
  let fixture: ComponentFixture<DetailComponent>;
  let componente: DetailComponent;
  let servicio: jasmine.SpyObj<SurveyProductosService>;

  function montar(extra: Partial<FormularioProductoDto> = {}, campos: any[] = []): void {
    servicio = jasmine.createSpyObj<SurveyProductosService>('SurveyProductosService', [
      'obtenerFormularioPorSlug', 'responderFormularioDinamico', 'guardarEncuestaProducto'
    ]);
    const formulario: FormularioProductoDto = {
      id: 2, slug: 'satisfaccion-cliente', titulo: 'Encuesta', descripcion: '',
      camposConfigJson: JSON.stringify([
        { id: 'campo_nombre', tipo: 'input', etiqueta: 'Nombre completo', requerido: true, orden: 1, paso: 1 },
        ...campos
      ]),
      disenoConfigJson: JSON.stringify({ modoPasos: false, pasos: [{ numero: 1, titulo: 'General', descripcion: '' }] }),
      tipo: 'producto', activo: true, fechaCreacion: '2026-11-05T00:00:00Z', totalRespuestas: 0,
      ...extra
    } as FormularioProductoDto;
    servicio.obtenerFormularioPorSlug.and.returnValue(of({ code: 200, message: '', data: formulario }));
    servicio.responderFormularioDinamico.and.returnValue(of({ code: 200, message: 'OK', data: { id: 1 } } as any));
    spyOn(Swal, 'fire').and.returnValue(Promise.resolve({ isConfirmed: true } as any));
    TestBed.configureTestingModule({
      imports: [DetailComponent, NoopAnimationsModule],
      providers: [
        { provide: SurveyProductosService, useValue: servicio },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'satisfaccion-cliente' }) } } }
      ]
    });
    fixture = TestBed.createComponent(DetailComponent);
    componente = fixture.componentInstance;
    fixture.detectChanges();
  }

  const sucursalEnviada = (): number | null => servicio.responderFormularioDinamico.calls.mostRecent().args[1].sucursal;

  it('Sin_pregunta_de_sucursal_ni_sucursal_configurada_no_inventa_Queretaro', () => {
    montar();
    componente.respuestasDinamicas['campo_nombre'] = 'Ana';
    componente.enviarDinamico();
    expect(sucursalEnviada()).toBeNull();
  });

  it('Usa_la_sucursal_configurada_en_la_encuesta', () => {
    montar({ sucursalId: 3 } as any);
    componente.respuestasDinamicas['campo_nombre'] = 'Ana';
    componente.enviarDinamico();
    expect(sucursalEnviada()).toBe(3);
  });

  it('Si_el_cliente_elige_Pachuca_en_una_pregunta_de_texto_se_guarda_3_y_no_Queretaro', () => {
    montar({}, [{ id: 'campo_suc', tipo: 'radio', etiqueta: '¿Qué sucursal le atendió?', requerido: false, orden: 2, paso: 1, opciones: ['Querétaro', 'Puebla', 'Pachuca'] }]);
    componente.respuestasDinamicas['campo_nombre'] = 'Ana';
    componente.respuestasDinamicas['campo_suc'] = 'Pachuca';
    componente.enviarDinamico();
    expect(sucursalEnviada()).toBe(3);
  });

  it('Usa_la_sucursal_que_contesto_el_cliente', () => {
    montar({}, [{ id: 'sucursal', tipo: 'select', etiqueta: 'Sucursal', requerido: false, orden: 2, paso: 1 }]);
    componente.respuestasDinamicas['campo_nombre'] = 'Ana';
    componente.respuestasDinamicas['sucursal'] = '2';
    componente.enviarDinamico();
    expect(sucursalEnviada()).toBe(2);
  });
});

describe('DetailComponent — formulario heredado: la sucursal no viene marcada de antemano', () => {
  it('El_formulario_arranca_sin_sucursal_elegida_y_la_pide', () => {
    TestBed.configureTestingModule({
      imports: [DetailComponent, NoopAnimationsModule],
      providers: [
        { provide: SurveyProductosService, useValue: jasmine.createSpyObj('S', ['obtenerFormularioPorSlug', 'responderFormularioDinamico', 'guardarEncuestaProducto', 'existeEncuestaProducto'], { }) },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '15' }) } } }
      ]
    });
    const fixture = TestBed.createComponent(DetailComponent);
    const c = fixture.componentInstance;
    TestBed.inject(SurveyProductosService) as any;
    (TestBed.inject(SurveyProductosService) as any).existeEncuestaProducto.and.returnValue(of(false));
    (c as any).inicializarModoLegacy(15);
    const control = c.formLegacy.get('sucursal')!;
    expect(control.value).toBeFalsy();
    expect(control.valid).toBeFalse();
    control.setValue('2');
    expect(control.valid).toBeTrue();
  });
});
