import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormGroup } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { CatalogosSgc } from '../../quotes-products.types';
import { CuentaBancaria, EMISORES } from '../../../../../reports/report-customers-segmentation/emisores';

@Component({
  selector: 'app-condiciones-sgc',
  templateUrl: './condiciones-sgc.component.html',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
})
export class CondicionesSgcComponent {
  @Input() form!: FormGroup;
  @Input() catalogos: CatalogosSgc | null = null;

  readonly empresas = [EMISORES[1], EMISORES[2]];

  get enDolares(): boolean {
    return this.form?.get('moneda')?.value === 'USD';
  }

  /** Cuenta que se imprime si «Cuenta de depósito» queda vacía: la de la empresa en la moneda (como el Estado de cuenta). */
  get cuentaPorDefecto(): CuentaBancaria | null {
    const empresa = this.form?.get('empresaEmisora')?.value === 2 ? 2 : 1;
    return EMISORES[empresa].cuentas.find((c) => c.moneda === this.form?.get('moneda')?.value) || null;
  }
}
