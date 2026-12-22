/* eslint-disable */
import { FuseNavigationItem } from '@fuse/components/navigation';
export const defaultNavigation: FuseNavigationItem[] = [

    // ==========================================================================================
    // CALENDARIO (Google Calendar del usuario, propios y compartidos)
    // ==========================================================================================
    {
        id: 'calendario',
        title: 'Calendario',
        type: 'basic',
        icon: 'heroicons_outline:calendar-days',
        link: '/calendario'
    },

    // ==========================================================================================
    // CHAT DEL EQUIPO (uno a uno y grupos, con pendientes; lo ven todos)
    // ==========================================================================================
    {
        id: 'chat',
        title: 'Chat',
        type: 'basic',
        icon: 'heroicons_outline:chat-bubble-left-right',
        link: '/chat'
    },

    // ==========================================================================================
    // NUESTRA IDENTIDAD (Directo raíz)
    // ==========================================================================================
    {
        id: 'dashboards.identidad',
        title: 'Nuestra Identidad',
        type: 'basic',
        icon: 'heroicons_outline:sparkles',
        link: '/dashboards/roadmap'
    },
    {
        id: 'dashboards.neural-graph',
        title: 'Red Neuronal del Sistema',
        type: 'basic',
        icon: 'heroicons_outline:cpu-chip',
        link: '/dashboards/neural-graph'
    },

    // ==========================================================================================
    // SECCIÓN: ADMINISTRACIÓN
    // ==========================================================================================
    {
        id: 'administracion',
        title: 'ADMINISTRACION',
        subtitle: 'Gestión administrativa',
        type: 'collapsable',
        icon: 'heroicons_outline:briefcase',
        children: [
            {
                id: 'administracion.solicitudes-compra',
                title: 'Solicitud de compras',
                type: 'basic',
                icon: 'heroicons_outline:shopping-cart',
                link: '/administration/solicitudes-compra'
            },
            {
                id: 'administracion.tablero-compras',
                title: 'Tablero de compras',
                type: 'basic',
                icon: 'heroicons_outline:presentation-chart-bar',
                link: '/administration/tablero-compras'
            },
            {
                id: 'administracion.recepcion-compras',
                title: 'Recepción de Compras',
                type: 'basic',
                icon: 'heroicons_outline:archive-box',
                link: '/administration/recepcion-compras'
            },
            {
                id: 'administration.almacen',
                title: 'Almacén',
                type: 'basic',
                icon: 'heroicons_outline:archive-box-arrow-down',
                link: '/administration/almacen'
            },
            {
                id: 'administration.almacen-back-orders',
                title: 'Back Orders',
                type: 'basic',
                icon: 'heroicons_outline:truck',
                link: '/administration/almacen/back-orders'
            },
            {
                id: 'administration.almacen-catalogo',
                title: 'Catálogo de almacenes',
                type: 'basic',
                icon: 'heroicons_outline:cube',
                link: '/administration/almacen/catalogo'
            },
            {
                id: 'administracion.historico-compras',
                title: 'Histórico de compras',
                type: 'basic',
                icon: 'heroicons_outline:clock',
                link: '/administration/historico-compras'
            },
            {
                id: 'administracion.cierre-terminal',
                title: 'Cierre de Terminal',
                type: 'basic',
                icon: 'heroicons_outline:calculator',
                link: '/administration/cierre-terminal'
            },
            {
                id: 'administracion.tickets',
                title: 'Tickets',
                type: 'basic',
                icon: 'heroicons_outline:ticket',
                link: '/administration/tickets'
            },
            {
                id: 'administracion.reportes',
                title: 'REPORTES',
                type: 'collapsable',
                icon: 'heroicons_outline:chart-pie',
                children: [
                    {
                        id: 'administracion.reportes.resumen-compras',
                        title: 'Resumen de Compras',
                        type: 'basic',
                        icon: 'heroicons_outline:presentation-chart-line',
                        link: '/administration/resumen-compras'
                    },
                    {
                        id: 'administracion.reportes.reporte-detalle-compras',
                        title: 'Reporte Detallado Compras',
                        type: 'basic',
                        icon: 'heroicons_outline:presentation-chart-bar',
                        link: '/administration/reporte-detalle-compras'
                    }
                ]
            },
            {
                id: 'administracion.proveedores',
                title: 'Proveedores',
                type: 'collapsable',
                icon: 'heroicons_outline:user-group',
                children: [
                    {
                        id: 'administracion.proveedores.cuestionario',
                        title: 'Cuestionario de Alta',
                        type: 'basic',
                        icon: 'heroicons_outline:clipboard-document-list',
                        link: '/administration/proveedores/cuestionario'
                    },
                    {
                        id: 'administracion.proveedores.maestro',
                        title: 'Catálogo Maestro',
                        type: 'basic',
                        icon: 'heroicons_outline:book-open',
                        link: '/administration/proveedores/maestro'
                    },
                    {
                        id: 'administracion.proveedores.reportes',
                        title: 'Reportes',
                        type: 'collapsable',
                        icon: 'heroicons_outline:chart-pie',
                        children: [
                            {
                                id: 'administracion.proveedores.reportes.resumen',
                                title: 'Resumen',
                                type: 'basic',
                                icon: 'heroicons_outline:presentation-chart-line',
                                link: '/administration/proveedores/reportes/resumen'
                            }
                        ]
                    }
                ]
            },
            {
                id: 'administracion.iso9001',
                title: 'ISO 9001',
                type: 'collapsable',
                icon: 'heroicons_outline:check-badge',
                children: [
                    {
                        id: 'administracion.calidad',
                        title: 'Calidad',
                        type: 'basic',
                        icon: 'heroicons_outline:check-circle',
                        link: '/administration/calidad'
                    },
                    {
                        id: 'administracion.iso-documentacion',
                        title: 'Documentación ISO',
                        type: 'basic',
                        icon: 'heroicons_outline:folder',
                        link: '/administration/iso-documentacion'
                    },
                    {
                        id: 'administracion.minutas',
                        title: 'Nube de Minutas',
                        type: 'basic',
                        icon: 'heroicons_outline:cloud',
                        link: '/administration/minutas'
                    }
                ]
            },
            {
                id: 'administracion.notificaciones',
                title: 'Configuración de Notificaciones',
                type: 'basic',
                icon: 'heroicons_outline:bell',
                link: '/administration/notificaciones'
            }
        ]
    },
    // ==========================================================================================
    // SECCIÓN: INGENIERÍA
    // ==========================================================================================
    {
        id: 'ingenieria',
        title: 'INGENIERIA',
        subtitle: 'Gestión técnica y proyectos',
        type: 'collapsable',
        icon: 'heroicons_outline:cog',
        children: [
            // Elementos directos
            { id: 'ingenieria.solicitantes', title: 'Catálogo de Solicitantes', type: 'basic', icon: 'heroicons_outline:users', link: '/engineering/solicitantes' },
            { id: 'ingenieria.solicitud-cliente', title: 'Solicitud del cliente', type: 'basic', icon: 'heroicons_outline:document-text', link: '/engineering/solicitud-cliente' },
            { id: 'ingenieria.levantamiento-tecnico', title: 'Levantamiento técnico', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/engineering/levantamiento-tecnico' },
            { id: 'ingenieria.diseno-calculo', title: 'Diseño/Cálculo e Ingeniería', type: 'basic', icon: 'heroicons_outline:calculator', link: '/engineering/diseno-calculo' },
            { id: 'ingenieria.presupuesto-tecnico', title: 'Presupuesto técnico', type: 'basic', icon: 'heroicons_outline:currency-dollar', link: '/engineering/presupuesto-tecnico' },
            { id: 'ingenieria.propuesta-tecnico-comercial', title: 'Cotización técnico-comercial', type: 'basic', icon: 'heroicons_outline:presentation-chart-line', link: '/engineering/propuesta-tecnico-comercial' },
            { id: 'ingenieria.control-ejecucion', title: 'Seguimiento de Proyectos', type: 'basic', icon: 'heroicons_outline:wrench-screwdriver', link: '/engineering/control-ejecucion' },
            { id: 'ingenieria.gantt-general', title: 'Gantt General', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/engineering/gantt-general' },
            { id: 'reports.dashboard-proyectos', title: 'Dashboard de Proyectos', type: 'basic', icon: 'heroicons_outline:presentation-chart-bar', link: '/reports/dashboard-proyectos' },
            { id: 'ingenieria.seguimiento-tareas', title: 'Seguimiento de Tareas', type: 'basic', icon: 'heroicons_outline:clipboard-document-check', link: '/engineering/seguimiento-tareas' },
            { id: 'ingenieria.aliados', title: 'Aliados', type: 'basic', icon: 'heroicons_outline:user-group', link: '/engineering/aliados' },
            { id: 'ingenieria.tickets', title: 'Tickets', type: 'basic', icon: 'heroicons_outline:ticket', link: '/engineering/tickets' },
            { id: 'dashboards.tasjks', title: 'Tareas', type: 'basic', icon: 'heroicons_outline:check-circle', link: '/dashboards/tasks' },
            { id: 'catalogs.clients', title: 'Clientes', type: 'basic', icon: 'heroicons_outline:user', link: '/catalogs/clients' },
            { id: 'dashboards.prospects', title: 'Prospectos', type: 'basic', icon: 'heroicons_outline:user-group', link: '/dashboards/prospects' },
            { id: 'dashboards.analytics', title: 'Mapa de prospectos y clientes', type: 'basic', icon: 'heroicons_outline:map', link: '/dashboards/analytics' },

            // Subgrupo: GESTION
            {
                id: 'ingenieria.gestion',
                title: 'GESTION',
                type: 'collapsable',
                icon: 'heroicons_outline:briefcase',
                children: [
                    { id: 'dashboards.expenses', title: 'Gastos', type: 'basic', icon: 'heroicons_outline:currency-dollar', link: '/dashboards/expenses' },
                    { id: 'dashboards.quote', title: 'Cotización de Proyectos', type: 'basic', icon: 'heroicons_outline:banknotes', link: '/dashboards/quote' },
                    { id: 'dashboards.transfer-management', title: 'Gestión de Traspasos', type: 'basic', icon: 'heroicons_outline:arrows-right-left', link: '/dashboards/transfer-management' }
                ]
            },

            // Subgrupo: INVENTARIO
            {
                id: 'ingenieria.inventario',
                title: 'INVENTARIO',
                type: 'collapsable',
                icon: 'heroicons_outline:archive-box',
                children: [
                    { id: 'catalogs.products', title: 'EXISTENCIAS DE PRODUCTOS CIAT', type: 'basic', icon: 'heroicons_outline:cube', link: '/reports/existencias-tableros' },
                    { id: 'reports.report-product-existence', title: 'EXISTENCIAS DE PRODUCTOS', type: 'basic', icon: 'heroicons_outline:list-bullet', link: '/reports/report-product-existence' },
                    { id: 'reports.inventory.kardex', title: 'Kardex de Producto', type: 'basic', icon: 'heroicons_outline:clock', link: '/reports/inventory/kardex' }
                ]
            },
        ]
    },

    // ==========================================================================================
    // SECCIÓN: COMERCIALIZACIÓN
    // ==========================================================================================
    {
        id: 'comercializacion',
        title: 'COMERCIALIZACION',
        subtitle: 'Ventas y atención comercial',
        type: 'collapsable',
        icon: 'heroicons_outline:shopping-cart',
        children: [
            // Elementos directos
            { id: 'comercializacion.catalogo-prospectos', title: 'Catálogo de Prospectos', type: 'basic', icon: 'heroicons_outline:user-plus', link: '/crm/catalogo-prospectos' },
            { id: 'comercializacion.leads', title: 'Leads e Inbox (ISO 9051)', type: 'basic', icon: 'heroicons_outline:chat-bubble-left-right', link: '/crm/leads' },
            { id: 'comercializacion.requerimientos', title: 'Requerimientos (SGC-PRO-COM-02)', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/crm/requerimientos' },
            { id: 'dashboards.quote-products', title: 'Cotizaciones', type: 'basic', icon: 'heroicons_outline:banknotes', link: '/dashboards/quote-products' },
            { id: 'comercializacion.pedidos', title: 'Pedidos (SGC-PRO-COM-04)', type: 'basic', icon: 'heroicons_outline:shopping-cart', link: '/crm/pedidos' },
            { id: 'comercializacion.pedidos-revisores', title: 'Revisores de pedidos por sucursal', type: 'basic', icon: 'heroicons_outline:user-group', link: '/crm/pedidos/revisores' },
            { id: 'dashboards.tasjks', title: 'Tareas', type: 'basic', icon: 'heroicons_outline:check-circle', link: '/dashboards/tasks' },
            { id: 'dashboards.expenses', title: 'Gastos', type: 'basic', icon: 'heroicons_outline:currency-dollar', link: '/dashboards/expenses' },
            { id: 'dashboards.analytics', title: 'Mapa de Prospectos y clientes', type: 'basic', icon: 'heroicons_outline:map', link: '/dashboards/analytics' },

            // Subgrupo: INVENTARIO
            {
                id: 'comercializacion.inventario',
                title: 'INVENTARIO',
                type: 'collapsable',
                icon: 'heroicons_outline:archive-box',
                children: [
                    { id: 'catalogs.products', title: 'EXISTENCIAS DE PRODUCTOS CIAT', type: 'basic', icon: 'heroicons_outline:cube', link: '/reports/existencias-tableros' },
                    { id: 'reports.report-product-existence', title: 'EXISTENCIAS DE PRODUCTOS', type: 'basic', icon: 'heroicons_outline:list-bullet', link: '/reports/report-product-existence' },
                    { id: 'reports.inventory.kardex', title: 'Kardex de Producto', type: 'basic', icon: 'heroicons_outline:clock', link: '/reports/inventory/kardex' }
                ]
            },

            // Subgrupo: GESTION
            {
                id: 'comercializacion.gestion',
                title: 'GESTION',
                type: 'collapsable',
                icon: 'heroicons_outline:folder',
                children: [
                    { id: 'dashboards.sales', title: 'Ventas', type: 'basic', icon: 'heroicons_outline:shopping-bag', link: '/dashboards/sales' }, // Conservado
                    { id: 'dashboards.transfer-management', title: 'Gestión de Traspasos', type: 'basic', icon: 'heroicons_outline:arrows-right-left', link: '/dashboards/transfer-management' },
                    { id: 'comercializacion.control-entregas', title: 'Control de Entregas', type: 'basic', icon: 'heroicons_outline:truck', link: '/administration/control-entregas' }
                ]
            },

            // Subgrupo: REPORTES
            {
                id: 'comercializacion.reportes',
                title: 'REPORTES',
                type: 'collapsable',
                icon: 'heroicons_outline:chart-bar',
                children: [
                    { id: 'reports.report-ventas', title: 'Reporte de Ventas', type: 'basic', icon: 'heroicons_outline:presentation-chart-line', link: '/reports/report-venta' },
                    { id: 'reports.report-ventas-agente', title: 'Reporte de ventas por agente', type: 'basic', icon: 'heroicons_outline:user', link: '/reports/report-ventas-agente' },
                    { id: 'reports.report-ventas-product', title: 'Reporte de ventas por producto', type: 'basic', icon: 'heroicons_outline:shopping-cart', link: '/reports/report-venta-product' },
                    { id: 'reports.report-customers-segmentation', title: 'Reporte de ventas por cliente', type: 'basic', icon: 'heroicons_outline:users', link: '/reports/report-customers-segmentation' },
                    { id: 'reports.report-customers', title: 'Acumulado de clientes', type: 'basic', icon: 'heroicons_outline:user-plus', link: '/reports/report-customers' },
                    { id: 'reports.report-portfolio-overdue', title: 'Cartera Vencida', type: 'basic', icon: 'heroicons_outline:currency-dollar', link: '/reports/report-portfolio-overdue' },
                    { id: 'reports.report-expenses', title: 'Reporte de Gastos', type: 'basic', icon: 'heroicons_outline:document-text', link: '/reports/report-expenses' }
                ]
            }
        ]
    },


    // ==========================================================================================
    // SECCIÓN: MARKETING
    // ==========================================================================================
    {
        id: 'marketing',
        title: 'MARKETING',
        subtitle: 'Prospección y satisfacción',
        type: 'collapsable',
        icon: 'heroicons_outline:megaphone',
        children: [
            // Elementos directos
            { id: 'dashboards.tasjks', title: 'Tareas', type: 'basic', icon: 'heroicons_outline:check-circle', link: '/dashboards/tasks' },

            // Subgrupo: ENCUESTAS
            {
                id: 'marketing.encuestas',
                title: 'ENCUESTAS',
                type: 'collapsable',
                icon: 'heroicons_outline:clipboard-document-list',
                children: [

                    { id: 'dashboards.surveys-products', title: 'Encuestas', type: 'basic', icon: 'heroicons_outline:clipboard-document-check', link: '/dashboards/surveys-products' },
                    { id: 'marketing.reporte-encuestas-productos', title: 'Reporte de productos', type: 'basic', icon: 'heroicons_outline:presentation-chart-bar', link: '/dashboards/reporte-encuestas/productos' },
                    { id: 'marketing.reporte-encuestas-servicios', title: 'Reporte de servicios', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/dashboards/reporte-encuestas/servicios' },
                    { id: 'catalogs.clients', title: 'Clientes', type: 'basic', icon: 'heroicons_outline:user', link: '/catalogs/clients' },
                    { id: 'dashboards.analytics', title: 'Mapa de prospectos y clientes', type: 'basic', icon: 'heroicons_outline:map', link: '/dashboards/analytics' }
                ]
            },

            // Subgrupo: GESTION
            {
                id: 'marketing.gestion',
                title: 'GESTION',
                type: 'collapsable',
                icon: 'heroicons_outline:briefcase',
                children: [
                    { id: 'dashboards.expenses', title: 'Gastos', type: 'basic', icon: 'heroicons_outline:currency-dollar', link: '/dashboards/expenses' }
                ]
            },

            // Subgrupo: REPORTES
            {
                id: 'marketing.reportes',
                title: 'REPORTES',
                type: 'collapsable',
                icon: 'heroicons_outline:chart-bar-square',
                children: [
                    { id: 'reports.product-satisfaction-survey', title: 'Reportes de satisfaccion', type: 'basic', icon: 'heroicons_outline:star', link: '/reports/product-satisfaction-survey' },
                    { id: 'reports.project-satisfaction-survey', title: 'Reportes de satisfaccion (Proyectos)', type: 'basic', icon: 'heroicons_outline:star', link: '/reports/project-satisfaction-survey' }, // Conservado
                    { id: 'reports.report-expenses', title: 'Reporte de Gastos', type: 'basic', icon: 'heroicons_outline:document-text', link: '/reports/report-expenses' }
                ]
            }
        ]
    },

    // ==========================================================================================
    // SECCIÓN: RECURSOS HUMANOS
    // ==========================================================================================
    {
        id: 'rrhh',
        title: 'RECURSOS HUMANOS',
        subtitle: 'Gestión de personal',
        type: 'collapsable',
        icon: 'heroicons_outline:users',
        children: [
            { id: 'dashboards.tasjks', title: 'Tareas', type: 'basic', icon: 'heroicons_outline:check-circle', link: '/dashboards/tasks' },
            { id: 'rrhh.personal-management', title: 'Personal', type: 'basic', icon: 'heroicons_outline:user-group', link: '/rrhh/personal-management' }, // Conservado
            { id: 'rrhh.report-entrada-salida', title: 'Reporte de Entradas y Salidas', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/rrhh/report-entrada-salida' },
            { id: 'rrhh.reclutamiento', title: 'Reclutamiento', type: 'basic', icon: 'heroicons_outline:user-plus', link: '/rrhh/reclutamiento' },
            { id: 'rrhh.capacitacion', title: 'Capacitación', type: 'basic', icon: 'heroicons_outline:academic-cap', link: '/rrhh/capacitacion' },
            { id: 'rrhh.actas', title: 'Actas administrativas', type: 'basic', icon: 'heroicons_outline:document-text', link: '/rrhh/actas' },
            { id: 'rrhh.offboarding', title: 'Offboarding', type: 'basic', icon: 'heroicons_outline:arrow-right-on-rectangle', link: '/rrhh/offboarding' },
            { id: 'rrhh.desempeno', title: 'Desempeño y competencias', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/rrhh/desempeno' },
            { id: 'rrhh.mi-desempeno', title: 'Mi desempeño', type: 'basic', icon: 'heroicons_outline:star', link: '/rrhh/mi-desempeno' },
            { id: 'rrhh.colaboradores', title: 'Colaboradores', type: 'basic', icon: 'heroicons_outline:identification', link: '/rrhh/colaboradores' },
            { id: 'rrhh.parametros', title: 'Parámetros RRHH', type: 'basic', icon: 'heroicons_outline:adjustments-horizontal', link: '/rrhh/parametros' },
            { id: 'rrhh.mi-expediente', title: 'Mi expediente', type: 'basic', icon: 'heroicons_outline:folder-open', link: '/rrhh/mi-expediente' },
            { id: 'rrhh.expedientes', title: 'Expedientes', type: 'basic', icon: 'heroicons_outline:clipboard-document-check', link: '/rrhh/expedientes' },
            { id: 'rrhh.mis-solicitudes', title: 'Mis vacaciones y permisos', type: 'basic', icon: 'heroicons_outline:calendar-days', link: '/rrhh/mis-solicitudes' },
            { id: 'rrhh.aprobaciones', title: 'Por aprobar', type: 'basic', icon: 'heroicons_outline:check-circle', link: '/rrhh/aprobaciones' },
            { id: 'rrhh.calendario-permisos', title: 'Calendario de permisos', type: 'basic', icon: 'heroicons_outline:calendar', link: '/rrhh/calendario-permisos' }
        ]
    },
    {
        id: 'finanzas',
        title: 'FINANZAS',
        subtitle: 'Cobranza y bancos',
        type: 'collapsable',
        icon: 'heroicons_outline:banknotes',
        children: [
            { id: 'finanzas.dashboard', title: 'Dashboard', type: 'basic', icon: 'heroicons_outline:chart-bar-square', link: '/finanzas/dashboard' },
            { id: 'finanzas.bancos', title: 'Bancos', type: 'basic', icon: 'heroicons_outline:building-library', link: '/finanzas/bancos' },
            { id: 'finanzas.cfdi', title: 'CFDI', type: 'basic', icon: 'heroicons_outline:document-text', link: '/finanzas/cfdi' },
            { id: 'finanzas.creditos', title: 'Créditos', type: 'basic', icon: 'heroicons_outline:currency-dollar', link: '/finanzas/creditos' },
            { id: 'finanzas.cobranza', title: 'Cobranza', type: 'basic', icon: 'heroicons_outline:banknotes', link: '/finanzas/cobranza' },
            { id: 'finanzas.conciliacion', title: 'Conciliación', type: 'basic', icon: 'heroicons_outline:arrows-right-left', link: '/finanzas/conciliacion' },
            { id: 'finanzas.despacho', title: 'Despacho', type: 'basic', icon: 'heroicons_outline:archive-box-arrow-down', link: '/finanzas/despacho' }
        ]
    },
    // ==========================================================================================
    // SECCIÓN: EVENTOS
    // ==========================================================================================
    {
        id: 'eventos',
        title: 'EVENTOS',
        subtitle: 'Gestión y pases QR',
        type: 'collapsable',
        icon: 'heroicons_outline:calendar',
        children: [
            { id: 'eventos.dashboard', title: 'Dashboard en Tiempo Real', type: 'basic', icon: 'heroicons_outline:presentation-chart-line', link: '/eventos/dashboard' },
            { id: 'eventos.control', title: 'Control de Asistentes', type: 'basic', icon: 'heroicons_outline:user-group', link: '/eventos/control' },
            { id: 'eventos.cronograma', title: 'Cronograma del Evento', type: 'basic', icon: 'heroicons_outline:clock', link: '/eventos/cronograma' },
            { id: 'eventos.talleres', title: 'Gestión de Talleres', type: 'basic', icon: 'heroicons_outline:academic-cap', link: '/eventos/gestion-talleres' },
            { id: 'eventos.personal', title: 'Personal y Expositores', type: 'basic', icon: 'heroicons_outline:identification', link: '/eventos/personal' },
            { id: 'eventos.actividades', title: 'Asignar Actividades', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/eventos/actividades' },
            { id: 'eventos.gestion', title: 'Gestión de Eventos', type: 'basic', icon: 'heroicons_outline:cog', link: '/eventos/gestion-eventos' },
            {
                id: 'eventos.reportes-menu', title: 'Reportes', type: 'collapsable', icon: 'heroicons_outline:chart-pie',
                children: [
                    { id: 'eventos.reportes', title: 'Reporte de eventos', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/eventos/reportes' },
                    { id: 'eventos.respuestas-formularios', title: 'Respuestas de formularios', type: 'basic', icon: 'heroicons_outline:presentation-chart-bar', link: '/eventos/respuestas-formularios' }
                ]
            },
            { id: 'eventos.escanear', title: 'Escáner de Acceso (Público)', type: 'basic', icon: 'heroicons_outline:qr-code', link: '/eventos/escanear-pase' },
            { id: 'eventos.mapa', title: 'Mapa 3D del Evento', type: 'basic', icon: 'heroicons_outline:map', link: '/eventos/mapa' },
            { id: 'eventos.configurador', title: 'Formularios de Registro', type: 'basic', icon: 'heroicons_outline:document-text', link: '/eventos/configurador-registro' }
        ]
    },

    // ==========================================================================================
    // SECCIÓN: SEGURIDAD (Conservada)
    // ==========================================================================================
    {
        id: 'apps',
        title: 'SEGURIDAD',
        subtitle: 'Configuración del sistema',
        type: 'collapsable',
        icon: 'heroicons_outline:shield-check',
        children: [
            { id: 'apps.contacts', title: 'Usuarios', type: 'basic', icon: 'heroicons_outline:user-group', link: '/security/users' },
            { id: 'apps.roles', title: 'Roles', type: 'basic', icon: 'heroicons_outline:lock-closed', link: '/security/roles' },
            { id: 'security.reportes', title: 'Reportes', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/security/reportes' },
            { id: 'apps.activity-monitor', title: 'Monitor de Actividad', type: 'basic', icon: 'heroicons_outline:eye', link: '/security/activity-monitor' },
            { id: 'apps.permisos-especiales', title: 'Permisos especiales', type: 'basic', icon: 'heroicons_outline:key', link: '/security/permisos-especiales' },
            { id: 'reports.login-logs', title: 'Historial de Inicios de Sesión', type: 'basic', icon: 'heroicons_outline:finger-print', link: '/reports/login-logs' }
        ]
    }
];

export const compactNavigation: FuseNavigationItem[] = [
    {
        id: 'dashboards.identidad',
        title: 'Nuestra Identidad',
        tooltip: 'Nuestra Identidad',
        type: 'basic',
        icon: 'heroicons_outline:sparkles',
        link: '/dashboards/roadmap'
    },
    {
        id: 'ingenieria',
        title: 'Ingeniería',
        tooltip: 'Ingeniería',
        type: 'collapsable',
        icon: 'heroicons_outline:cog',
        children: [
            { id: 'ingenieria.solicitantes', title: 'Catálogo de Solicitantes', type: 'basic', icon: 'heroicons_outline:users', link: '/engineering/solicitantes' },
            { id: 'ingenieria.solicitud-cliente', title: 'Solicitud del cliente', type: 'basic', icon: 'heroicons_outline:document-text', link: '/engineering/solicitud-cliente' },
            { id: 'ingenieria.levantamiento-tecnico', title: 'Levantamiento técnico', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/engineering/levantamiento-tecnico' },
            { id: 'ingenieria.diseno-calculo', title: 'Diseño/Cálculo e Ingeniería', type: 'basic', icon: 'heroicons_outline:calculator', link: '/engineering/diseno-calculo' },
            { id: 'ingenieria.presupuesto-tecnico', title: 'Presupuesto técnico', type: 'basic', icon: 'heroicons_outline:currency-dollar', link: '/engineering/presupuesto-tecnico' },
            { id: 'ingenieria.propuesta-tecnico-comercial', title: 'Cotización técnico-comercial', type: 'basic', icon: 'heroicons_outline:presentation-chart-line', link: '/engineering/propuesta-tecnico-comercial' },
            { id: 'ingenieria.control-ejecucion', title: 'Control de Ejecución', type: 'basic', icon: 'heroicons_outline:wrench-screwdriver', link: '/engineering/control-ejecucion' },
            { id: 'ingenieria.gantt-general', title: 'Gantt General', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/engineering/gantt-general' },
            { id: 'ingenieria.seguimiento-tareas', title: 'Seguimiento de Tareas', type: 'basic', icon: 'heroicons_outline:clipboard-document-check', link: '/engineering/seguimiento-tareas' },
            { id: 'ingenieria.subcontratacion', title: 'Subcontratación', type: 'basic', icon: 'heroicons_outline:user-group', link: '/engineering/subcontratacion' }
        ]
    },
    {
        id: 'comercializacion',
        title: 'Comercial',
        tooltip: 'Comercialización',
        type: 'collapsable',
        icon: 'heroicons_outline:briefcase',
        children: [
            { id: 'comercializacion.leads', title: 'Leads e Inbox', type: 'basic', icon: 'heroicons_outline:chat-bubble-left-right', link: '/crm/leads' },
            { id: 'comercializacion.requerimientos', title: 'Requerimientos', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/crm/requerimientos' }
        ]
    },
    {
        id: 'marketing',
        title: 'Marketing',
        tooltip: 'Marketing',
        type: 'collapsable',
        icon: 'heroicons_outline:megaphone',
        children: [
            {
                id: 'marketing.encuestas',
                title: 'ENCUESTAS',
                type: 'collapsable',
                icon: 'heroicons_outline:clipboard-document-list',
                children: [
                    { id: 'dashboards.surveys-products', title: 'Encuestas', type: 'basic', icon: 'heroicons_outline:clipboard-document-check', link: '/dashboards/surveys-products' },
                    { id: 'marketing.reporte-encuestas-productos', title: 'Reporte de productos', type: 'basic', icon: 'heroicons_outline:presentation-chart-bar', link: '/dashboards/reporte-encuestas/productos' },
                    { id: 'marketing.reporte-encuestas-servicios', title: 'Reporte de servicios', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/dashboards/reporte-encuestas/servicios' }
                ]
            }
        ]
    },
    {
        id: 'rrhh',
        title: 'Recursos Humanos',
        tooltip: 'Recursos Humanos',
        type: 'collapsable',
        icon: 'heroicons_outline:users',
        children: [
            { id: 'rrhh.personal-management', title: 'Personal', type: 'basic', icon: 'heroicons_outline:user-group', link: '/rrhh/personal-management' },
            { id: 'rrhh.report-entrada-salida', title: 'Reporte de Entradas y Salidas', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/rrhh/report-entrada-salida' },
            { id: 'rrhh.reclutamiento', title: 'Reclutamiento', type: 'basic', icon: 'heroicons_outline:user-plus', link: '/rrhh/reclutamiento' },
            { id: 'rrhh.capacitacion', title: 'Capacitación', type: 'basic', icon: 'heroicons_outline:academic-cap', link: '/rrhh/capacitacion' },
            { id: 'rrhh.actas', title: 'Actas administrativas', type: 'basic', icon: 'heroicons_outline:document-text', link: '/rrhh/actas' },
            { id: 'rrhh.offboarding', title: 'Offboarding', type: 'basic', icon: 'heroicons_outline:arrow-right-on-rectangle', link: '/rrhh/offboarding' },
            { id: 'rrhh.desempeno', title: 'Desempeño y competencias', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/rrhh/desempeno' },
            { id: 'rrhh.mi-desempeno', title: 'Mi desempeño', type: 'basic', icon: 'heroicons_outline:star', link: '/rrhh/mi-desempeno' },
            { id: 'rrhh.colaboradores', title: 'Colaboradores', type: 'basic', icon: 'heroicons_outline:identification', link: '/rrhh/colaboradores' },
            { id: 'rrhh.parametros', title: 'Parámetros RRHH', type: 'basic', icon: 'heroicons_outline:adjustments-horizontal', link: '/rrhh/parametros' },
            { id: 'rrhh.mi-expediente', title: 'Mi expediente', type: 'basic', icon: 'heroicons_outline:folder-open', link: '/rrhh/mi-expediente' },
            { id: 'rrhh.expedientes', title: 'Expedientes', type: 'basic', icon: 'heroicons_outline:clipboard-document-check', link: '/rrhh/expedientes' },
            { id: 'rrhh.mis-solicitudes', title: 'Mis vacaciones y permisos', type: 'basic', icon: 'heroicons_outline:calendar-days', link: '/rrhh/mis-solicitudes' },
            { id: 'rrhh.aprobaciones', title: 'Por aprobar', type: 'basic', icon: 'heroicons_outline:check-circle', link: '/rrhh/aprobaciones' },
            { id: 'rrhh.calendario-permisos', title: 'Calendario de permisos', type: 'basic', icon: 'heroicons_outline:calendar', link: '/rrhh/calendario-permisos' }
        ]
    },
    {
        id: 'finanzas',
        title: 'FINANZAS',
        tooltip: 'Finanzas',
        type: 'collapsable',
        icon: 'heroicons_outline:banknotes',
        children: [
            { id: 'finanzas.dashboard', title: 'Dashboard', type: 'basic', icon: 'heroicons_outline:chart-bar-square', link: '/finanzas/dashboard' },
            { id: 'finanzas.bancos', title: 'Bancos', type: 'basic', icon: 'heroicons_outline:building-library', link: '/finanzas/bancos' },
            { id: 'finanzas.cfdi', title: 'CFDI', type: 'basic', icon: 'heroicons_outline:document-text', link: '/finanzas/cfdi' },
            { id: 'finanzas.creditos', title: 'Créditos', type: 'basic', icon: 'heroicons_outline:currency-dollar', link: '/finanzas/creditos' },
            { id: 'finanzas.cobranza', title: 'Cobranza', type: 'basic', icon: 'heroicons_outline:banknotes', link: '/finanzas/cobranza' },
            { id: 'finanzas.conciliacion', title: 'Conciliación', type: 'basic', icon: 'heroicons_outline:arrows-right-left', link: '/finanzas/conciliacion' },
            { id: 'finanzas.despacho', title: 'Despacho', type: 'basic', icon: 'heroicons_outline:archive-box-arrow-down', link: '/finanzas/despacho' }
        ]
    },
    {
        id: 'apps',
        title: 'Seguridad',
        tooltip: 'Seguridad',
        type: 'collapsable',
        icon: 'heroicons_outline:shield-check',
        children: []
    },
    {
        id: 'eventos',
        title: 'Eventos',
        tooltip: 'Gestión de Eventos',
        type: 'collapsable',
        icon: 'heroicons_outline:calendar',
        children: [
            { id: 'eventos.dashboard', title: 'Dashboard en Tiempo Real', type: 'basic', icon: 'heroicons_outline:presentation-chart-line', link: '/eventos/dashboard' },
            { id: 'eventos.control', title: 'Control de Asistentes', type: 'basic', icon: 'heroicons_outline:user-group', link: '/eventos/control' },
            { id: 'eventos.cronograma', title: 'Cronograma del Evento', type: 'basic', icon: 'heroicons_outline:clock', link: '/eventos/cronograma' },
            { id: 'eventos.talleres', title: 'Gestión de Talleres', type: 'basic', icon: 'heroicons_outline:academic-cap', link: '/eventos/gestion-talleres' },
            { id: 'eventos.personal', title: 'Personal y Expositores', type: 'basic', icon: 'heroicons_outline:identification', link: '/eventos/personal' },
            { id: 'eventos.actividades', title: 'Asignar Actividades', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/eventos/actividades' },
            { id: 'eventos.gestion', title: 'Gestión de Eventos', type: 'basic', icon: 'heroicons_outline:cog', link: '/eventos/gestion-eventos' },
            {
                id: 'eventos.reportes-menu', title: 'Reportes', type: 'collapsable', icon: 'heroicons_outline:chart-pie',
                children: [
                    { id: 'eventos.reportes', title: 'Reporte de eventos', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/eventos/reportes' },
                    { id: 'eventos.respuestas-formularios', title: 'Respuestas de formularios', type: 'basic', icon: 'heroicons_outline:presentation-chart-bar', link: '/eventos/respuestas-formularios' }
                ]
            },
            { id: 'eventos.escanear', title: 'Escáner de Acceso (Público)', type: 'basic', icon: 'heroicons_outline:qr-code', link: '/eventos/escanear-pase' },
            { id: 'eventos.mapa', title: 'Mapa 3D del Evento', type: 'basic', icon: 'heroicons_outline:map', link: '/eventos/mapa' },
            { id: 'eventos.configurador', title: 'Formularios de Registro', type: 'basic', icon: 'heroicons_outline:document-text', link: '/eventos/configurador-registro' }
        ]
    },
    {
        id: 'administracion',
        title: 'Administración',
        tooltip: 'Administración',
        type: 'collapsable',
        icon: 'heroicons_outline:briefcase',
        children: [
            { id: 'administracion.tablero-compras', title: 'Tablero de compras', type: 'basic', icon: 'heroicons_outline:presentation-chart-bar', link: '/administration/tablero-compras' },
            { id: 'administracion.historico-compras', title: 'Histórico de compras', type: 'basic', icon: 'heroicons_outline:clock', link: '/administration/historico-compras' },
            { id: 'administracion.solicitudes-compra', title: 'Solicitud de compras', type: 'basic', icon: 'heroicons_outline:shopping-cart', link: '/administration/solicitudes-compra' },
            { id: 'administracion.recepcion-compras', title: 'Recepción de Compras', type: 'basic', icon: 'heroicons_outline:archive-box', link: '/administration/recepcion-compras' },
            { id: 'administration.almacen', title: 'Almacén', type: 'basic', icon: 'heroicons_outline:archive-box-arrow-down', link: '/administration/almacen' },
            { id: 'administration.almacen-back-orders', title: 'Back Orders', type: 'basic', icon: 'heroicons_outline:truck', link: '/administration/almacen/back-orders' },
            { id: 'administration.almacen-catalogo', title: 'Catálogo de almacenes', type: 'basic', icon: 'heroicons_outline:cube', link: '/administration/almacen/catalogo' },
            { id: 'administracion.cierre-terminal', title: 'Cierre de Terminal', type: 'basic', icon: 'heroicons_outline:calculator', link: '/administration/cierre-terminal' },
            { id: 'administracion.resumen-compras', title: 'Resumen de Compras', type: 'basic', icon: 'heroicons_outline:presentation-chart-line', link: '/administration/resumen-compras' },
            { id: 'administracion.control-entregas', title: 'Control de Entregas', type: 'basic', icon: 'heroicons_outline:truck', link: '/administration/control-entregas' },
            { id: 'administracion.proveedores.cuestionario', title: 'Cuestionario de Alta', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/administration/proveedores/cuestionario' },
            { id: 'administracion.proveedores.maestro', title: 'Catálogo Maestro', type: 'basic', icon: 'heroicons_outline:book-open', link: '/administration/proveedores/maestro' },
            { id: 'administracion.proveedores.reportes.resumen', title: 'Resumen de Proveedores', type: 'basic', icon: 'heroicons_outline:presentation-chart-line', link: '/administration/proveedores/reportes/resumen' },
            { id: 'administracion.calidad', title: 'Calidad', type: 'basic', icon: 'heroicons_outline:check-circle', link: '/administration/calidad' },
            { id: 'administracion.iso-documentacion', title: 'Documentación ISO', type: 'basic', icon: 'heroicons_outline:folder', link: '/administration/iso-documentacion' },
            { id: 'administracion.minutas', title: 'Nube de Minutas', type: 'basic', icon: 'heroicons_outline:cloud', link: '/administration/minutas' },
            { id: 'administracion.notificaciones', title: 'Configuración de Notificaciones', type: 'basic', icon: 'heroicons_outline:bell', link: '/administration/notificaciones' }
        ]
    }
];

export const futuristicNavigation: FuseNavigationItem[] = [
    {
        id: 'dashboards.identidad',
        title: 'NUESTRA IDENTIDAD',
        type: 'basic',
        icon: 'heroicons_outline:sparkles',
        link: '/dashboards/roadmap'
    },
    {
        id: 'ingenieria',
        title: 'INGENIERIA',
        type: 'collapsable',
        children: [
            { id: 'ingenieria.solicitantes', title: 'Catálogo de Solicitantes', type: 'basic', icon: 'heroicons_outline:users', link: '/engineering/solicitantes' },
            { id: 'ingenieria.solicitud-cliente', title: 'Solicitud del cliente', type: 'basic', icon: 'heroicons_outline:document-text', link: '/engineering/solicitud-cliente' },
            { id: 'ingenieria.levantamiento-tecnico', title: 'Levantamiento técnico', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/engineering/levantamiento-tecnico' },
            { id: 'ingenieria.diseno-calculo', title: 'Diseño/Cálculo e Ingeniería', type: 'basic', icon: 'heroicons_outline:calculator', link: '/engineering/diseno-calculo' },
            { id: 'ingenieria.presupuesto-tecnico', title: 'Presupuesto técnico', type: 'basic', icon: 'heroicons_outline:currency-dollar', link: '/engineering/presupuesto-tecnico' },
            { id: 'ingenieria.propuesta-tecnico-comercial', title: 'Cotización técnico-comercial', type: 'basic', icon: 'heroicons_outline:presentation-chart-line', link: '/engineering/propuesta-tecnico-comercial' },
            { id: 'ingenieria.control-ejecucion', title: 'Control de Ejecución', type: 'basic', icon: 'heroicons_outline:wrench-screwdriver', link: '/engineering/control-ejecucion' },
            { id: 'ingenieria.gantt-general', title: 'Gantt General', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/engineering/gantt-general' },
            { id: 'ingenieria.seguimiento-tareas', title: 'Seguimiento de Tareas', type: 'basic', icon: 'heroicons_outline:clipboard-document-check', link: '/engineering/seguimiento-tareas' },
            { id: 'ingenieria.subcontratacion', title: 'Subcontratación', type: 'basic', icon: 'heroicons_outline:user-group', link: '/engineering/subcontratacion' }
        ]
    },
    {
        id: 'comercializacion',
        title: 'COMERCIALIZACION',
        type: 'collapsable',
        children: [
            { id: 'comercializacion.leads', title: 'Leads e Inbox', type: 'basic', icon: 'heroicons_outline:chat-bubble-left-right', link: '/crm/leads' },
            { id: 'comercializacion.requerimientos', title: 'Requerimientos', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/crm/requerimientos' }
        ]
    },
    {
        id: 'marketing',
        title: 'MARKETING',
        type: 'collapsable',
        children: [
            {
                id: 'marketing.encuestas',
                title: 'ENCUESTAS',
                type: 'collapsable',
                icon: 'heroicons_outline:clipboard-document-list',
                children: [
                    { id: 'dashboards.surveys-products', title: 'Encuestas', type: 'basic', icon: 'heroicons_outline:clipboard-document-check', link: '/dashboards/surveys-products' },
                    { id: 'marketing.reporte-encuestas-productos', title: 'Reporte de productos', type: 'basic', icon: 'heroicons_outline:presentation-chart-bar', link: '/dashboards/reporte-encuestas/productos' },
                    { id: 'marketing.reporte-encuestas-servicios', title: 'Reporte de servicios', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/dashboards/reporte-encuestas/servicios' }
                ]
            }
        ]
    },
    {
        id: 'rrhh',
        title: 'RECURSOS HUMANOS',
        type: 'collapsable',
        icon: 'heroicons_outline:users',
        children: [
            { id: 'rrhh.personal-management', title: 'Personal', type: 'basic', icon: 'heroicons_outline:user-group', link: '/rrhh/personal-management' },
            { id: 'rrhh.report-entrada-salida', title: 'Reporte de Entradas y Salidas', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/rrhh/report-entrada-salida' },
            { id: 'rrhh.reclutamiento', title: 'Reclutamiento', type: 'basic', icon: 'heroicons_outline:user-plus', link: '/rrhh/reclutamiento' },
            { id: 'rrhh.capacitacion', title: 'Capacitación', type: 'basic', icon: 'heroicons_outline:academic-cap', link: '/rrhh/capacitacion' },
            { id: 'rrhh.actas', title: 'Actas administrativas', type: 'basic', icon: 'heroicons_outline:document-text', link: '/rrhh/actas' },
            { id: 'rrhh.offboarding', title: 'Offboarding', type: 'basic', icon: 'heroicons_outline:arrow-right-on-rectangle', link: '/rrhh/offboarding' },
            { id: 'rrhh.desempeno', title: 'Desempeño y competencias', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/rrhh/desempeno' },
            { id: 'rrhh.mi-desempeno', title: 'Mi desempeño', type: 'basic', icon: 'heroicons_outline:star', link: '/rrhh/mi-desempeno' },
            { id: 'rrhh.colaboradores', title: 'Colaboradores', type: 'basic', icon: 'heroicons_outline:identification', link: '/rrhh/colaboradores' },
            { id: 'rrhh.parametros', title: 'Parámetros RRHH', type: 'basic', icon: 'heroicons_outline:adjustments-horizontal', link: '/rrhh/parametros' },
            { id: 'rrhh.mi-expediente', title: 'Mi expediente', type: 'basic', icon: 'heroicons_outline:folder-open', link: '/rrhh/mi-expediente' },
            { id: 'rrhh.expedientes', title: 'Expedientes', type: 'basic', icon: 'heroicons_outline:clipboard-document-check', link: '/rrhh/expedientes' },
            { id: 'rrhh.mis-solicitudes', title: 'Mis vacaciones y permisos', type: 'basic', icon: 'heroicons_outline:calendar-days', link: '/rrhh/mis-solicitudes' },
            { id: 'rrhh.aprobaciones', title: 'Por aprobar', type: 'basic', icon: 'heroicons_outline:check-circle', link: '/rrhh/aprobaciones' },
            { id: 'rrhh.calendario-permisos', title: 'Calendario de permisos', type: 'basic', icon: 'heroicons_outline:calendar', link: '/rrhh/calendario-permisos' }
        ]
    },
    {
        id: 'finanzas',
        title: 'FINANZAS',
        type: 'collapsable',
        icon: 'heroicons_outline:banknotes',
        children: [
            { id: 'finanzas.dashboard', title: 'Dashboard', type: 'basic', icon: 'heroicons_outline:chart-bar-square', link: '/finanzas/dashboard' },
            { id: 'finanzas.bancos', title: 'Bancos', type: 'basic', icon: 'heroicons_outline:building-library', link: '/finanzas/bancos' },
            { id: 'finanzas.cfdi', title: 'CFDI', type: 'basic', icon: 'heroicons_outline:document-text', link: '/finanzas/cfdi' },
            { id: 'finanzas.creditos', title: 'Créditos', type: 'basic', icon: 'heroicons_outline:currency-dollar', link: '/finanzas/creditos' },
            { id: 'finanzas.cobranza', title: 'Cobranza', type: 'basic', icon: 'heroicons_outline:banknotes', link: '/finanzas/cobranza' },
            { id: 'finanzas.conciliacion', title: 'Conciliación', type: 'basic', icon: 'heroicons_outline:arrows-right-left', link: '/finanzas/conciliacion' },
            { id: 'finanzas.despacho', title: 'Despacho', type: 'basic', icon: 'heroicons_outline:archive-box-arrow-down', link: '/finanzas/despacho' }
        ]
    },
    { id: 'apps', title: 'SEGURIDAD', type: 'collapsable', children: [] },
    {
        id: 'eventos',
        title: 'EVENTOS',
        type: 'collapsable',
        icon: 'heroicons_outline:calendar',
        children: [
            { id: 'eventos.dashboard', title: 'Dashboard en Tiempo Real', type: 'basic', icon: 'heroicons_outline:presentation-chart-line', link: '/eventos/dashboard' },
            { id: 'eventos.control', title: 'Control de Asistentes', type: 'basic', icon: 'heroicons_outline:user-group', link: '/eventos/control' },
            { id: 'eventos.cronograma', title: 'Cronograma del Evento', type: 'basic', icon: 'heroicons_outline:clock', link: '/eventos/cronograma' },
            { id: 'eventos.talleres', title: 'Gestión de Talleres', type: 'basic', icon: 'heroicons_outline:academic-cap', link: '/eventos/gestion-talleres' },
            { id: 'eventos.personal', title: 'Personal y Expositores', type: 'basic', icon: 'heroicons_outline:identification', link: '/eventos/personal' },
            { id: 'eventos.actividades', title: 'Asignar Actividades', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/eventos/actividades' },
            { id: 'eventos.gestion', title: 'Gestión de Eventos', type: 'basic', icon: 'heroicons_outline:cog', link: '/eventos/gestion-eventos' },
            {
                id: 'eventos.reportes-menu', title: 'Reportes', type: 'collapsable', icon: 'heroicons_outline:chart-pie',
                children: [
                    { id: 'eventos.reportes', title: 'Reporte de eventos', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/eventos/reportes' },
                    { id: 'eventos.respuestas-formularios', title: 'Respuestas de formularios', type: 'basic', icon: 'heroicons_outline:presentation-chart-bar', link: '/eventos/respuestas-formularios' }
                ]
            },
            { id: 'eventos.escanear', title: 'Escáner de Acceso (Público)', type: 'basic', icon: 'heroicons_outline:qr-code', link: '/eventos/escanear-pase' },
            { id: 'eventos.mapa', title: 'Mapa 3D del Evento', type: 'basic', icon: 'heroicons_outline:map', link: '/eventos/mapa' },
            { id: 'eventos.configurador', title: 'Formularios de Registro', type: 'basic', icon: 'heroicons_outline:document-text', link: '/eventos/configurador-registro' }
        ]
    },
    {
        id: 'administracion',
        title: 'ADMINISTRACIÓN',
        type: 'collapsable',
        children: [
            { id: 'administracion.tablero-compras', title: 'Tablero de compras', type: 'basic', icon: 'heroicons_outline:presentation-chart-bar', link: '/administration/tablero-compras' },
            { id: 'administracion.historico-compras', title: 'Histórico de compras', type: 'basic', icon: 'heroicons_outline:clock', link: '/administration/historico-compras' },
            { id: 'administracion.solicitudes-compra', title: 'Solicitud de compras', type: 'basic', icon: 'heroicons_outline:shopping-cart', link: '/administration/solicitudes-compra' },
            { id: 'administracion.recepcion-compras', title: 'Recepción de Compras', type: 'basic', icon: 'heroicons_outline:archive-box', link: '/administration/recepcion-compras' },
            { id: 'administration.almacen', title: 'Almacén', type: 'basic', icon: 'heroicons_outline:archive-box-arrow-down', link: '/administration/almacen' },
            { id: 'administration.almacen-back-orders', title: 'Back Orders', type: 'basic', icon: 'heroicons_outline:truck', link: '/administration/almacen/back-orders' },
            { id: 'administration.almacen-catalogo', title: 'Catálogo de almacenes', type: 'basic', icon: 'heroicons_outline:cube', link: '/administration/almacen/catalogo' },
            { id: 'administracion.cierre-terminal', title: 'Cierre de Terminal', type: 'basic', icon: 'heroicons_outline:calculator', link: '/administration/cierre-terminal' },
            { id: 'administracion.resumen-compras', title: 'Resumen de Compras', type: 'basic', icon: 'heroicons_outline:presentation-chart-line', link: '/administration/resumen-compras' },
            { id: 'administracion.control-entregas', title: 'Control de Entregas', type: 'basic', icon: 'heroicons_outline:truck', link: '/administration/control-entregas' },
            { id: 'administracion.proveedores.cuestionario', title: 'Cuestionario de Alta', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/administration/proveedores/cuestionario' },
            { id: 'administracion.proveedores.maestro', title: 'Catálogo Maestro', type: 'basic', icon: 'heroicons_outline:book-open', link: '/administration/proveedores/maestro' },
            { id: 'administracion.proveedores.reportes.resumen', title: 'Resumen de Proveedores', type: 'basic', icon: 'heroicons_outline:presentation-chart-line', link: '/administration/proveedores/reportes/resumen' },
            { id: 'administracion.calidad', title: 'Calidad', type: 'basic', icon: 'heroicons_outline:check-circle', link: '/administration/calidad' },
            { id: 'administracion.iso-documentacion', title: 'Documentación ISO', type: 'basic', icon: 'heroicons_outline:folder', link: '/administration/iso-documentacion' },
            { id: 'administracion.minutas', title: 'Nube de Minutas', type: 'basic', icon: 'heroicons_outline:cloud', link: '/administration/minutas' },
            { id: 'administracion.notificaciones', title: 'Configuración de Notificaciones', type: 'basic', icon: 'heroicons_outline:bell', link: '/administration/notificaciones' }
        ]
    }
];

export const horizontalNavigation: FuseNavigationItem[] = [
    {
        id: 'dashboards.identidad',
        title: 'Nuestra Identidad',
        type: 'basic',
        icon: 'heroicons_outline:sparkles',
        link: '/dashboards/roadmap'
    },
    {
        id: 'ingenieria',
        title: 'Ingeniería',
        type: 'group',
        icon: 'heroicons_outline:cog',
        children: [
            { id: 'ingenieria.solicitantes', title: 'Catálogo de Solicitantes', type: 'basic', icon: 'heroicons_outline:users', link: '/engineering/solicitantes' },
            { id: 'ingenieria.solicitud-cliente', title: 'Solicitud del cliente', type: 'basic', icon: 'heroicons_outline:document-text', link: '/engineering/solicitud-cliente' },
            { id: 'ingenieria.levantamiento-tecnico', title: 'Levantamiento técnico', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/engineering/levantamiento-tecnico' },
            { id: 'ingenieria.diseno-calculo', title: 'Diseño/Cálculo e Ingeniería', type: 'basic', icon: 'heroicons_outline:calculator', link: '/engineering/diseno-calculo' },
            { id: 'ingenieria.presupuesto-tecnico', title: 'Presupuesto técnico', type: 'basic', icon: 'heroicons_outline:currency-dollar', link: '/engineering/presupuesto-tecnico' },
            { id: 'ingenieria.propuesta-tecnico-comercial', title: 'Cotización técnico-comercial', type: 'basic', icon: 'heroicons_outline:presentation-chart-line', link: '/engineering/propuesta-tecnico-comercial' },
            { id: 'ingenieria.control-ejecucion', title: 'Control de Ejecución', type: 'basic', icon: 'heroicons_outline:wrench-screwdriver', link: '/engineering/control-ejecucion' },
            { id: 'ingenieria.gantt-general', title: 'Gantt General', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/engineering/gantt-general' },
            { id: 'ingenieria.seguimiento-tareas', title: 'Seguimiento de Tareas', type: 'basic', icon: 'heroicons_outline:clipboard-document-check', link: '/engineering/seguimiento-tareas' },
            { id: 'ingenieria.subcontratacion', title: 'Subcontratación', type: 'basic', icon: 'heroicons_outline:user-group', link: '/engineering/subcontratacion' }
        ]
    },
    {
        id: 'comercializacion',
        title: 'Comercial',
        type: 'group',
        icon: 'heroicons_outline:briefcase',
        children: [
            { id: 'comercializacion.leads', title: 'Leads e Inbox', type: 'basic', icon: 'heroicons_outline:chat-bubble-left-right', link: '/crm/leads' },
            { id: 'comercializacion.requerimientos', title: 'Requerimientos', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/crm/requerimientos' }
        ]
    },
    {
        id: 'marketing',
        title: 'Marketing',
        type: 'group',
        icon: 'heroicons_outline:megaphone',
        children: [
            {
                id: 'marketing.encuestas',
                title: 'ENCUESTAS',
                type: 'collapsable',
                icon: 'heroicons_outline:clipboard-document-list',
                children: [
                    { id: 'dashboards.surveys-products', title: 'Encuestas', type: 'basic', icon: 'heroicons_outline:clipboard-document-check', link: '/dashboards/surveys-products' },
                    { id: 'marketing.reporte-encuestas-productos', title: 'Reporte de productos', type: 'basic', icon: 'heroicons_outline:presentation-chart-bar', link: '/dashboards/reporte-encuestas/productos' },
                    { id: 'marketing.reporte-encuestas-servicios', title: 'Reporte de servicios', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/dashboards/reporte-encuestas/servicios' }
                ]
            }
        ]
    },
    {
        id: 'rrhh',
        title: 'Recursos Humanos',
        type: 'group',
        icon: 'heroicons_outline:users',
        children: [
            { id: 'rrhh.personal-management', title: 'Personal', type: 'basic', icon: 'heroicons_outline:user-group', link: '/rrhh/personal-management' },
            { id: 'rrhh.report-entrada-salida', title: 'Reporte de Entradas y Salidas', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/rrhh/report-entrada-salida' },
            { id: 'rrhh.reclutamiento', title: 'Reclutamiento', type: 'basic', icon: 'heroicons_outline:user-plus', link: '/rrhh/reclutamiento' },
            { id: 'rrhh.capacitacion', title: 'Capacitación', type: 'basic', icon: 'heroicons_outline:academic-cap', link: '/rrhh/capacitacion' },
            { id: 'rrhh.actas', title: 'Actas administrativas', type: 'basic', icon: 'heroicons_outline:document-text', link: '/rrhh/actas' },
            { id: 'rrhh.offboarding', title: 'Offboarding', type: 'basic', icon: 'heroicons_outline:arrow-right-on-rectangle', link: '/rrhh/offboarding' },
            { id: 'rrhh.desempeno', title: 'Desempeño y competencias', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/rrhh/desempeno' },
            { id: 'rrhh.mi-desempeno', title: 'Mi desempeño', type: 'basic', icon: 'heroicons_outline:star', link: '/rrhh/mi-desempeno' },
            { id: 'rrhh.colaboradores', title: 'Colaboradores', type: 'basic', icon: 'heroicons_outline:identification', link: '/rrhh/colaboradores' },
            { id: 'rrhh.parametros', title: 'Parámetros RRHH', type: 'basic', icon: 'heroicons_outline:adjustments-horizontal', link: '/rrhh/parametros' },
            { id: 'rrhh.mi-expediente', title: 'Mi expediente', type: 'basic', icon: 'heroicons_outline:folder-open', link: '/rrhh/mi-expediente' },
            { id: 'rrhh.expedientes', title: 'Expedientes', type: 'basic', icon: 'heroicons_outline:clipboard-document-check', link: '/rrhh/expedientes' },
            { id: 'rrhh.mis-solicitudes', title: 'Mis vacaciones y permisos', type: 'basic', icon: 'heroicons_outline:calendar-days', link: '/rrhh/mis-solicitudes' },
            { id: 'rrhh.aprobaciones', title: 'Por aprobar', type: 'basic', icon: 'heroicons_outline:check-circle', link: '/rrhh/aprobaciones' },
            { id: 'rrhh.calendario-permisos', title: 'Calendario de permisos', type: 'basic', icon: 'heroicons_outline:calendar', link: '/rrhh/calendario-permisos' }
        ]
    },
    {
        id: 'finanzas',
        title: 'FINANZAS',
        type: 'group',
        icon: 'heroicons_outline:banknotes',
        children: [
            { id: 'finanzas.dashboard', title: 'Dashboard', type: 'basic', icon: 'heroicons_outline:chart-bar-square', link: '/finanzas/dashboard' },
            { id: 'finanzas.bancos', title: 'Bancos', type: 'basic', icon: 'heroicons_outline:building-library', link: '/finanzas/bancos' },
            { id: 'finanzas.cfdi', title: 'CFDI', type: 'basic', icon: 'heroicons_outline:document-text', link: '/finanzas/cfdi' },
            { id: 'finanzas.creditos', title: 'Créditos', type: 'basic', icon: 'heroicons_outline:currency-dollar', link: '/finanzas/creditos' },
            { id: 'finanzas.cobranza', title: 'Cobranza', type: 'basic', icon: 'heroicons_outline:banknotes', link: '/finanzas/cobranza' },
            { id: 'finanzas.conciliacion', title: 'Conciliación', type: 'basic', icon: 'heroicons_outline:arrows-right-left', link: '/finanzas/conciliacion' },
            { id: 'finanzas.despacho', title: 'Despacho', type: 'basic', icon: 'heroicons_outline:archive-box-arrow-down', link: '/finanzas/despacho' }
        ]
    },
    { id: 'apps', title: 'Seguridad', type: 'group', icon: 'heroicons_outline:shield-check', children: [] },
    {
        id: 'eventos',
        title: 'Eventos',
        type: 'group',
        icon: 'heroicons_outline:calendar',
        children: [
            { id: 'eventos.dashboard', title: 'Dashboard en Tiempo Real', type: 'basic', icon: 'heroicons_outline:presentation-chart-line', link: '/eventos/dashboard' },
            { id: 'eventos.control', title: 'Control de Asistentes', type: 'basic', icon: 'heroicons_outline:user-group', link: '/eventos/control' },
            { id: 'eventos.cronograma', title: 'Cronograma del Evento', type: 'basic', icon: 'heroicons_outline:clock', link: '/eventos/cronograma' },
            { id: 'eventos.talleres', title: 'Gestión de Talleres', type: 'basic', icon: 'heroicons_outline:academic-cap', link: '/eventos/gestion-talleres' },
            { id: 'eventos.personal', title: 'Personal y Expositores', type: 'basic', icon: 'heroicons_outline:identification', link: '/eventos/personal' },
            { id: 'eventos.actividades', title: 'Asignar Actividades', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/eventos/actividades' },
            { id: 'eventos.gestion', title: 'Gestión de Eventos', type: 'basic', icon: 'heroicons_outline:cog', link: '/eventos/gestion-eventos' },
            {
                id: 'eventos.reportes-menu', title: 'Reportes', type: 'collapsable', icon: 'heroicons_outline:chart-pie',
                children: [
                    { id: 'eventos.reportes', title: 'Reporte de eventos', type: 'basic', icon: 'heroicons_outline:chart-bar', link: '/eventos/reportes' },
                    { id: 'eventos.respuestas-formularios', title: 'Respuestas de formularios', type: 'basic', icon: 'heroicons_outline:presentation-chart-bar', link: '/eventos/respuestas-formularios' }
                ]
            },
            { id: 'eventos.escanear', title: 'Escáner de Acceso (Público)', type: 'basic', icon: 'heroicons_outline:qr-code', link: '/eventos/escanear-pase' },
            { id: 'eventos.mapa', title: 'Mapa 3D del Evento', type: 'basic', icon: 'heroicons_outline:map', link: '/eventos/mapa' },
            { id: 'eventos.configurador', title: 'Formularios de Registro', type: 'basic', icon: 'heroicons_outline:document-text', link: '/eventos/configurador-registro' }
        ]
    },
    {
        id: 'administracion',
        title: 'Administración',
        type: 'group',
        icon: 'heroicons_outline:briefcase',
        children: [
            { id: 'administracion.tablero-compras', title: 'Tablero de compras', type: 'basic', icon: 'heroicons_outline:presentation-chart-bar', link: '/administration/tablero-compras' },
            { id: 'administracion.historico-compras', title: 'Histórico de compras', type: 'basic', icon: 'heroicons_outline:clock', link: '/administration/historico-compras' },
            { id: 'administracion.solicitudes-compra', title: 'Solicitud de compras', type: 'basic', icon: 'heroicons_outline:shopping-cart', link: '/administration/solicitudes-compra' },
            { id: 'administracion.recepcion-compras', title: 'Recepción de Compras', type: 'basic', icon: 'heroicons_outline:archive-box', link: '/administration/recepcion-compras' },
            { id: 'administration.almacen', title: 'Almacén', type: 'basic', icon: 'heroicons_outline:archive-box-arrow-down', link: '/administration/almacen' },
            { id: 'administration.almacen-back-orders', title: 'Back Orders', type: 'basic', icon: 'heroicons_outline:truck', link: '/administration/almacen/back-orders' },
            { id: 'administration.almacen-catalogo', title: 'Catálogo de almacenes', type: 'basic', icon: 'heroicons_outline:cube', link: '/administration/almacen/catalogo' },
            { id: 'administracion.cierre-terminal', title: 'Cierre de Terminal', type: 'basic', icon: 'heroicons_outline:calculator', link: '/administration/cierre-terminal' },
            { id: 'administracion.resumen-compras', title: 'Resumen de Compras', type: 'basic', icon: 'heroicons_outline:presentation-chart-line', link: '/administration/resumen-compras' },
            { id: 'administracion.control-entregas', title: 'Control de Entregas', type: 'basic', icon: 'heroicons_outline:truck', link: '/administration/control-entregas' },
            { id: 'administracion.proveedores.cuestionario', title: 'Cuestionario de Alta', type: 'basic', icon: 'heroicons_outline:clipboard-document-list', link: '/administration/proveedores/cuestionario' },
            { id: 'administracion.proveedores.maestro', title: 'Catálogo Maestro', type: 'basic', icon: 'heroicons_outline:book-open', link: '/administration/proveedores/maestro' },
            { id: 'administracion.proveedores.reportes.resumen', title: 'Resumen de Proveedores', type: 'basic', icon: 'heroicons_outline:presentation-chart-line', link: '/administration/proveedores/reportes/resumen' },
            { id: 'administracion.calidad', title: 'Calidad', type: 'basic', icon: 'heroicons_outline:check-circle', link: '/administration/calidad' },
            { id: 'administracion.iso-documentacion', title: 'Documentación ISO', type: 'basic', icon: 'heroicons_outline:folder', link: '/administration/iso-documentacion' },
            { id: 'administracion.minutas', title: 'Nube de Minutas', type: 'basic', icon: 'heroicons_outline:cloud', link: '/administration/minutas' },
            { id: 'administracion.notificaciones', title: 'Configuración de Notificaciones', type: 'basic', icon: 'heroicons_outline:bell', link: '/administration/notificaciones' }
        ]
    }

];