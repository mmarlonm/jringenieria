import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { CondicionesSgcComponent } from './condiciones-sgc.component';
import { CatalogosSgc } from '../../quotes-products.types';
import { EMISORES } from '../../../../../reports/report-customers-segmentation/emisores';

describe('CondicionesSgcComponent', () => {
  let component: CondicionesSgcComponent;
  let fixture: ComponentFixture<CondicionesSgcComponent>;
  let fb: FormBuilder;

  const mockCatalogos: CatalogosSgc = {
    tipos: [
      { codigo: 'CS', nombre: 'Comercial simple' },
      { codigo: 'CT', nombre: 'Técnico-comercial' },
      { codigo: 'CE', nombre: 'Estratégica' },
    ],
    monedas: [
      { codigo: 'MXN', nombre: 'Pesos Mexicanos' },
      { codigo: 'USD', nombre: 'Dólares Americanos' },
    ],
    tiposConcepto: [],
    entregables: [],
    ivaTasa: 0.16,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, BrowserAnimationsModule, CondicionesSgcComponent],
      providers: [FormBuilder],
    }).compileComponents();

    fb = TestBed.inject(FormBuilder);
    fixture = TestBed.createComponent(CondicionesSgcComponent);
    component = fixture.componentInstance;
    component.form = fb.group({
      tipo: ['CS'],
      moneda: ['MXN'],
      tipoCambio: [null],
      vigenciaDias: [15],
      condicionesPago: [''],
      penalizacionCancelacion: [''],
      puntoEntrega: [''],
      condicionesEntrega: [''],
      cuentaDeposito: [''],
      empresaEmisora: [1],
      exclusiones: [''],
      observacionesRelevantes: [''],
      contactoNombre: [''],
      contactoCorreo: [''],
      contactoTelefono: [''],
      anexosTecnicos: [''],
    });
    component.catalogos = mockCatalogos;
    fixture.detectChanges();
  });

  it('debe crearse correctamente', () => {
    expect(component).toBeTruthy();
  });

  it('La_pantalla_de_condiciones_ya_no_tiene_el_campo_forma_de_pago', () => {
    expect(fixture.nativeElement.querySelector('input[formControlName="formaPago"]')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Forma de Pago');
  });

  it('muestra el campo de tipo de cambio solo cuando la moneda es USD', () => {
    expect(fixture.nativeElement.querySelector('input[formControlName="tipoCambio"]')).toBeNull();

    component.form.get('moneda')?.setValue('USD');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('input[formControlName="tipoCambio"]')).not.toBeNull();
  });

  it('La_cuenta_por_defecto_sale_de_la_empresa_y_la_moneda', () => {
    expect(component.cuentaPorDefecto).toEqual(EMISORES[1].cuentas.find((c) => c.moneda === 'MXN')!);
    expect(fixture.nativeElement.querySelector('[data-testid="hint-cuenta-defecto"]').textContent).toContain(EMISORES[1].cuentas[0].titular);

    component.form.patchValue({ moneda: 'USD', empresaEmisora: 2 });
    expect(component.cuentaPorDefecto).toEqual(EMISORES[2].cuentas.find((c) => c.moneda === 'USD')!);
  });

  it('Jesus_Ricardo_no_tiene_cuenta_en_dolares', () => {
    component.form.patchValue({ moneda: 'USD', empresaEmisora: 1 });
    expect(component.cuentaPorDefecto).toBeNull();
    expect(component.enDolares).toBeTrue();
  });
});
