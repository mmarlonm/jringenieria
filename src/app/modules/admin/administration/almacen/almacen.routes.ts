import { Routes } from '@angular/router';
import { OrdenDetalleComponent } from './orden-detalle/orden-detalle.component';
import { OrdenesListaComponent } from './ordenes-lista/ordenes-lista.component';

export default [
    {
        path: '',
        component: OrdenesListaComponent
    },
    {
        path: 'orden/:idSolicitud',
        component: OrdenDetalleComponent
    }
] as Routes;
