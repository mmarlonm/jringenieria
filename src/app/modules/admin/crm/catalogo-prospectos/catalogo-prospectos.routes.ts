import { Routes } from '@angular/router';
import { CatalogoProspectosListComponent } from './catalogo-prospectos-list/catalogo-prospectos-list.component';
import { CatalogoProspectoDetalleComponent } from './catalogo-prospecto-detalle/catalogo-prospecto-detalle.component';

export default [
    { path: '', component: CatalogoProspectosListComponent },
    { path: ':id', component: CatalogoProspectoDetalleComponent }
] as Routes;
