import { Routes } from '@angular/router';
import { BackOrdersComponent } from './back-orders/back-orders.component';
import { CatalogoAlmacenesComponent } from './catalogo/catalogo-almacenes.component';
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
    },
    {
        path: 'back-orders',
        component: BackOrdersComponent
    },
    {
        path: 'catalogo',
        component: CatalogoAlmacenesComponent
    }
] as Routes;
