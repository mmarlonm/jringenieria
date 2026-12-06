import { Route } from '@angular/router';
import { initialDataResolver } from 'app/app.resolvers';
import { AuthGuard } from 'app/core/auth/guards/auth.guard';
import { LayoutComponent } from 'app/layout/layout.component';
import { rutasDeInvitados } from 'app/app.routes.invitados';

// @formatter:off
/* eslint-disable max-len */
/* eslint-disable @typescript-eslint/explicit-function-return-type */
export const appRoutes: Route[] = [

    // Redirect empty path to '/example'
    { path: '', pathMatch: 'full', redirectTo: '/dashboards/analytics' },

    // Redirect signed-in user to the '/example'
    //
    // After the user signs in, the sign-in page will redirect the user to the 'signed-in-redirect'
    // path. Below is another redirection for that path to redirect the user to the desired
    // location. This is a small convenience to keep all main routes together here on this file.
    { path: 'signed-in-redirect', pathMatch: 'full', redirectTo: '/dashboards/analytics' },

    // Auth routes for guests (acceso y páginas públicas; ver app.routes.invitados.ts)
    ...rutasDeInvitados(LayoutComponent),

    // Auth routes for authenticated users
    {
        path: '',
        canActivate: [AuthGuard],
        canActivateChild: [AuthGuard],
        component: LayoutComponent,
        data: {
            layout: 'empty'
        },
        children: [
            { path: 'sign-out', loadChildren: () => import('app/modules/auth/sign-out/sign-out.routes') },
            { path: 'unlock-session', loadChildren: () => import('app/modules/auth/unlock-session/unlock-session.routes') }
        ]
    },

    // Landing routes
    {
        path: '',
        component: LayoutComponent,
        data: {
            layout: 'empty'
        },
        children: [
            { path: 'home', loadChildren: () => import('app/modules/landing/home/home.routes') },
        ]
    },

    // Admin routes
    {
        path: '',
        canActivate: [AuthGuard],
        canActivateChild: [AuthGuard],
        component: LayoutComponent,
        resolve: {
            initialData: initialDataResolver
        },
        children: [
            // Dashboards
            {
                path: 'dashboards', children: [
                    { path: 'project', loadChildren: () => import('app/modules/admin/dashboards/project/project.routes') },
                    { path: 'quote', loadChildren: () => import('app/modules/admin/dashboards/quotes/quotes.routes') },
                    { path: 'prospects', loadChildren: () => import('app/modules/admin/dashboards/prospects/prospects.routes') },
                    { path: 'analytics', loadChildren: () => import('app/modules/admin/dashboards/analytics/analytics.routes') },
                    { path: 'sales', loadChildren: () => import('app/modules/admin/dashboards/sales/sales.routes') },
                    { path: 'quote-products', loadChildren: () => import('app/modules/admin/dashboards/quotes-products/quotes-products.routes') },
                    { path: 'tasks', loadChildren: () => import('app/modules/admin/dashboards/tasks/tasks.routes') },
                    { path: 'surveys', redirectTo: 'surveys-products', pathMatch: 'full' },
                    { path: 'surveys-products', loadChildren: () => import('app/modules/admin/dashboards/surveys-products/surveys.routes') },
                    {
                        path: 'reporte-encuestas',
                        children: [
                            {
                                path: 'productos',
                                loadComponent: () => import('app/modules/admin/dashboards/reporte-encuestas/reporte-encuesta.component').then(m => m.ReporteEncuestaComponent),
                                data: { tipo: 'producto' }
                            },
                            {
                                path: 'servicios',
                                loadComponent: () => import('app/modules/admin/dashboards/reporte-encuestas/reporte-encuesta.component').then(m => m.ReporteEncuestaComponent),
                                data: { tipo: 'servicio' }
                            }
                        ]
                    },
                    { path: 'transfer-management', loadChildren: () => import('app/modules/admin/dashboards/transfer-management/transfer-management.routes') },
                    { path: 'expenses', loadChildren: () => import('app/modules/admin/dashboards/expenses/expenses.routes') },
                    { path: 'roadmap', loadChildren: () => import('app/modules/admin/dashboards/roadmap/roadmap.routes') },
                    { path: 'neural-graph', loadChildren: () => import('app/modules/admin/dashboards/neural-graph/neural-graph.routes') },
                ]
            },
            {
                path: 'catalogs', children: [
                    { path: 'clients', loadChildren: () => import('app/modules/admin/catalogs/clients/clients.routes') },
                    { path: 'products', loadChildren: () => import('app/modules/admin/catalogs/products/products.routes') }
                ]
            },
            {
                path: 'reports', children: [
                    { path: 'project-progress', loadChildren: () => import('app/modules/reports/project-progress/project-progress.routes') },
                    { path: 'login-logs', loadChildren: () => import('app/modules/reports/login-logs/login-logs.routes') },
                    { path: 'product-satisfaction-survey', loadChildren: () => import('app/modules/reports/product-satisfaction-survey/product-satisfaction-survey.routes') },
                    { path: 'project-satisfaction-survey', loadChildren: () => import('app/modules/reports/project-satisfaction-survey/project-satisfaction-survey.routes') },
                    { path: 'report-venta', loadChildren: () => import('app/modules/reports/report-ventas/report-ventas.routes') },
                    { path: 'report-portfolio-overdue', loadChildren: () => import('app/modules/reports/report-portfolio-overdue/report-portfolio-overdue.routes') },
                    { path: 'report-venta-product', loadChildren: () => import('app/modules/reports/report-ventas-product/report-ventas-product.routes') },
                    { path: 'report-product-existence', loadChildren: () => import('app/modules/reports/report-product-existence/report-product-existence.routes') },
                    { path: 'report-customers', loadChildren: () => import('app/modules/reports/report-customers/report-customers.routes') },
                    { path: 'report-expenses', loadChildren: () => import('app/modules/reports/report-expenses/report-expenses.routes') },
                    { path: 'dashboard-proyectos', loadChildren: () => import('app/modules/reports/dashboard-proyectos/dashboard-proyectos.routes') },
                    { path: 'report-ventas-agente', loadChildren: () => import('app/modules/reports/report-ventas-agente/report-ventas-agente.routes') },
                    { path: 'report-customers-segmentation', loadChildren: () => import('app/modules/reports/report-customers-segmentation/report-customers-segmentation.routes') },
                    { path: 'existencias-tableros', loadChildren: () => import('app/modules/reports/report-existencias-tableros/report-existencias-tableros.routes') },
                    { path: 'inventory/kardex', loadChildren: () => import('app/modules/reports/product-kardex/product-kardex.routes') },
                ]
            },
            {
                path: 'rrhh', children: [
                    { path: 'personal-management', loadChildren: () => import('app/modules/rrhh/personal-management/personal-management.routes') },
                    { path: 'report-entrada-salida', loadChildren: () => import('app/modules/rrhh/reports/report-entrada-salida/report-entrada-salida.routes') },
                    { path: 'reclutamiento', loadChildren: () => import('app/modules/rrhh/reclutamiento/reclutamiento.routes') },
                    { path: 'capacitacion', loadChildren: () => import('app/modules/rrhh/capacitacion/capacitacion.routes') },
                    { path: 'actas', loadChildren: () => import('app/modules/rrhh/actas/actas.routes') },
                    { path: 'offboarding', loadChildren: () => import('app/modules/rrhh/offboarding/offboarding.routes') },
                    { path: 'desempeno', loadChildren: () => import('app/modules/rrhh/desempeno/desempeno.routes') },
                    { path: 'mi-desempeno', loadChildren: () => import('app/modules/rrhh/desempeno/mi-desempeno/mi-desempeno.routes') },
                    { path: 'colaboradores', loadChildren: () => import('app/modules/rrhh/colaboradores/colaboradores.routes') },
                    { path: 'parametros', loadChildren: () => import('app/modules/rrhh/parametros/parametros.routes') },
                    { path: 'mi-expediente', loadChildren: () => import('app/modules/rrhh/expediente/mi-expediente.routes') },
                    { path: 'expedientes', loadChildren: () => import('app/modules/rrhh/expedientes/expedientes.routes') },
                    { path: 'mis-solicitudes', loadChildren: () => import('app/modules/rrhh/ausencias/mis-solicitudes.routes') },
                    { path: 'aprobaciones', loadChildren: () => import('app/modules/rrhh/aprobaciones/aprobaciones.routes') },
                    { path: 'calendario-permisos', loadChildren: () => import('app/modules/rrhh/calendario-permisos/calendario-permisos.routes') }
                ]
            },
            {
                path: 'security', children: [
                    { path: 'users', loadChildren: () => import('app/modules/admin/security/users/users.routes') },
                    { path: 'roles', loadChildren: () => import('app/modules/admin/security/roles/roles.routes') },
                    { path: 'reportes', loadChildren: () => import('app/modules/admin/security/reportes/reportes.routes') },
                    { path: 'activity-monitor', loadChildren: () => import('app/modules/admin/security/activity-monitor/activity-monitor.routes') },
                    { path: 'permisos-especiales', loadChildren: () => import('app/modules/admin/security/permisos-especiales/permisos-especiales.routes') }
                ]
            },
            {
                path: 'crm', children: [
                    { path: 'leads', loadChildren: () => import('app/modules/admin/crm/leads/leads.routes') },
                    { path: 'catalogo-prospectos', loadChildren: () => import('app/modules/admin/crm/catalogo-prospectos/catalogo-prospectos.routes') },
                    { path: 'requerimientos', loadChildren: () => import('app/modules/admin/crm/requerimientos/requerimientos.routes') },
                    { path: 'pedidos', loadChildren: () => import('app/modules/admin/crm/pedidos/pedidos.routes') }
                ]
            },
            {
                path: 'administration', loadChildren: () => import('app/modules/admin/administration/administration.routes')
            },
            {
                path: 'engineering', loadChildren: () => import('app/modules/admin/engineering/engineering.routes')
            },
            { path: 'example', loadChildren: () => import('app/modules/admin/example/example.routes') },
            { path: 'profile', loadChildren: () => import('app/modules/admin/pages/profile/profile.routes') },
            { path: 'calendario', loadChildren: () => import('app/modules/admin/calendario/calendario.routes') },
            { path: 'chat', loadChildren: () => import('app/modules/admin/chat/chat.routes') },
            {
                path: 'eventos', children: [
                    { path: 'dashboard', loadComponent: () => import('app/modules/admin/eventos/dashboard/dashboard.component').then(m => m.EventosDashboardComponent) },
                    { path: 'control', loadComponent: () => import('app/modules/admin/eventos/control/control.component').then(m => m.EventosControlComponent) },
                    { path: 'gestion-talleres', loadComponent: () => import('app/modules/admin/eventos/gestion-talleres/gestion-talleres.component').then(m => m.GestionTalleresComponent) },
                    { path: 'cronograma', loadComponent: () => import('app/modules/admin/eventos/gestion-talleres/gestion-talleres.component').then(m => m.GestionTalleresComponent) },
                    { path: 'personal', loadComponent: () => import('app/modules/admin/eventos/personal-staff/personal-staff.component').then(m => m.EventosPersonalComponent) },
                    { path: 'actividades', loadComponent: () => import('app/modules/admin/eventos/actividades/actividades.component').then(m => m.ActividadesComponent) },
                    { path: 'gestion-eventos', loadComponent: () => import('app/modules/admin/eventos/gestion-eventos/gestion-eventos.component').then(m => m.GestionEventosComponent) },
                    { path: 'reportes', loadComponent: () => import('app/modules/admin/eventos/reportes/reportes.component').then(m => m.EventosReportesComponent) },
                    { path: 'respuestas-formularios', loadComponent: () => import('app/modules/admin/eventos/reporte-respuestas/reporte-respuestas.component').then(m => m.ReporteRespuestasComponent) },
                    { path: 'encuestas-dashboard', loadComponent: () => import('app/modules/admin/eventos/encuestas/dashboard-encuestas.component').then(m => m.DashboardEncuestasComponent) },
                    { path: 'configurador-registro', loadComponent: () => import('app/modules/admin/eventos/configurador-registro/configurador-registro.component').then(m => m.ConfiguradorRegistroComponent) }
                ]
            },
            {
                path: 'finanzas', children: [
                    { path: 'dashboard', loadComponent: () => import('app/modules/admin/finanzas/dashboard/dashboard.component').then(m => m.DashboardFinanzasComponent) },
                    { path: 'bancos', loadComponent: () => import('app/modules/admin/finanzas/bancos/bancos.component').then(m => m.BancosComponent) },
                    { path: 'cfdi', loadComponent: () => import('app/modules/admin/finanzas/cfdi/cfdi.component').then(m => m.CfdiComponent) },
                    { path: 'creditos', loadComponent: () => import('app/modules/admin/finanzas/creditos/creditos.component').then(m => m.CreditosComponent) },
                    { path: 'cobranza', loadComponent: () => import('app/modules/admin/finanzas/cobranza/cobranza.component').then(m => m.CobranzaComponent) },
                    { path: 'conciliacion', loadComponent: () => import('app/modules/admin/finanzas/conciliacion/conciliacion.component').then(m => m.ConciliacionComponent) },
                    { path: 'despacho', loadComponent: () => import('app/modules/admin/finanzas/despacho/despacho.component').then(m => m.DespachoComponent) }
                ]
            }
        ]
    },
    // Cartelera tipo cine de talleres — RUTA PÚBLICA 100% PANTALLA COMPLETA (SIN LAYOUT NI MENÚ DE NAVEGACIÓN)
    {
        path: 'eventos/cartelera',
        loadComponent: () => import('app/modules/admin/eventos/cartelera-talleres/cartelera-talleres.component').then(m => m.CarteleraTalleresComponent)
    },
    {
        path: 'eventos/cartelera/:eventoId',
        loadComponent: () => import('app/modules/admin/eventos/cartelera-talleres/cartelera-talleres.component').then(m => m.CarteleraTalleresComponent)
    },
    // Mapa 3D del evento — ruta pública, sin layout ni guard (igual que escanear-pase)
    {
        path: 'eventos/mapa',
        loadChildren: () => import('app/modules/admin/eventos/mapa/mapa-evento.routes').then(m => m.MAPA_EVENTO_ROUTES)
    },
    {
        path: 'eventos/escanear-pase',
        loadComponent: () => import('app/modules/admin/eventos/escanear-pase/escanear-pase.component').then(m => m.EscanearPaseComponent)
    },
    {
        path: 'eventos/ficha-personal/:token',
        loadComponent: () => import('app/modules/admin/eventos/ficha-personal/ficha-personal.component').then(m => m.FichaPersonalComponent)
    },
    {
        path: 'eventos/agenda-personal',
        loadComponent: () => import('app/modules/admin/eventos/scanner-agenda/scanner-agenda.component').then(m => m.ScannerAgendaComponent)
    },
    {
        path: 'eventos/agenda-personal/:token',
        loadComponent: () => import('app/modules/admin/eventos/agenda-personal/agenda-personal.component').then(m => m.AgendaPersonalComponent)
    },
    {
        path: 'eventos/encuesta/:token',
        loadComponent: () => import('app/modules/admin/eventos/encuestas/encuesta-publica.component').then(m => m.EncuestaPublicaComponent)
    },
    {
        path: 'eventos/registro/:slug',
        loadComponent: () => import('app/modules/public/registro-evento/registro-evento-publico.component').then(m => m.RegistroEventoPublicoComponent)
    }
];
