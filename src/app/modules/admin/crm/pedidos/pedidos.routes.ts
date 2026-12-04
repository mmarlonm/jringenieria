import { Routes } from '@angular/router';

export default [
    {
        path: '',
        loadComponent: () => import('./pedidos-list/pedidos-list.component').then(m => m.PedidosListComponent)
    },
    {
        // Módulo propio (vista comercializacion.pedidos-revisores); va antes de ':id'
        path: 'revisores',
        loadComponent: () => import('./revisores-sucursal/revisores-sucursal.component').then(m => m.RevisoresSucursalComponent)
    },
    {
        path: ':id',
        loadComponent: () => import('./pedido-detalle/pedido-detalle.component').then(m => m.PedidoDetalleComponent)
    }
] as Routes;
