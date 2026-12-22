import { Routes } from '@angular/router';

export default [
    {
        path: 'solicitudes-compra',
        loadChildren: () => import('./solicitudes-compra/solicitud-compra.routes').then(m => m.default)
    },
    {
        path: 'tablero-compras',
        loadChildren: () => import('./tablero-compras/tablero-compras.routes').then(m => m.default)
    },
    {
        path: 'historico-compras',
        loadChildren: () => import('./historico-compras/historico-compras.routes').then(m => m.default)
    },
    {
        path: 'recepcion-compras',
        loadComponent: () => import('app/modules/admin/administration/purchase-reception/purchase-reception.component').then(m => m.PurchaseReceptionComponent)
    },
    {
        path: 'cierre-terminal',
        loadChildren: () => import('./cierre-terminal/cierre-terminal.routes').then(m => m.default)
    },
    {
        path: 'resumen-compras',
        loadComponent: () => import('./resumen-compras/resumen-compras.component').then(m => m.ResumenComprasComponent)
    },
    {
        path: 'reporte-detalle-compras',
        loadComponent: () => import('./reporte-detalle-compras/reporte-detalle-compras.component').then(m => m.ReporteDetalleComprasComponent)
    },
    {
        path: 'control-entregas',
        loadChildren: () => import('./control-entregas/control-entregas.routes').then(m => m.default)
    },
    {
        path: 'proveedores',
        loadChildren: () => import('./proveedores/proveedores.routes').then(m => m.default)
    },
    {
        path: 'calidad',
        loadComponent: () => import('./calidad/calidad.component').then(m => m.CalidadComponent)
    },
    {
        path: 'iso-documentacion',
        loadComponent: () => import('./iso-documentacion/iso-documentacion.component').then(m => m.IsoDocumentacionComponent)
    },
    {
        path: 'minutas',
        loadComponent: () => import('./minutas/minutas.component').then(m => m.MinutasComponent)
    },
    {
        path: 'tickets',
        loadChildren: () => import('./tickets/tickets.routes').then(m => m.ticketsRoutes)
    },
    {
        path: 'notificaciones',
        loadComponent: () => import('./notificaciones/notificaciones-config.component').then(m => m.NotificacionesConfigComponent)
    },
    {
        path: 'almacen',
        loadChildren: () => import('./almacen/almacen.routes').then(m => m.default)
    }
] as Routes;
