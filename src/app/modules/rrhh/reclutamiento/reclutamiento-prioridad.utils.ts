import { PrioridadRequisicion } from './reclutamiento.types';

export interface InfoPrioridad {
    valor: PrioridadRequisicion;
    etiqueta: string;
    /** Círculo del semáforo. */
    punto: string;
    /** Fondo y texto de la etiqueta, con su variante para modo oscuro. */
    chip: string;
    /** Texto del tooltip. */
    ayuda: string;
}

/** En el orden en que se atienden: primero lo rojo, al final lo verde. */
export const PRIORIDADES: readonly InfoPrioridad[] = [
    {
        valor: 'Alta',
        etiqueta: 'Alta',
        punto: 'bg-red-500',
        chip: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
        ayuda: 'Se atiende primero.'
    },
    {
        valor: 'Media',
        etiqueta: 'Media',
        punto: 'bg-amber-500',
        chip: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
        ayuda: 'Se atiende después de las de prioridad Alta.'
    },
    {
        valor: 'Baja',
        etiqueta: 'Baja',
        punto: 'bg-emerald-500',
        chip: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
        ayuda: 'Se atiende al final, cuando no haya otras de mayor prioridad.'
    }
];

/** La información del semáforo; un valor vacío o desconocido se trata como Media, igual que en el API. */
export function infoPrioridad(valor: string | null | undefined): InfoPrioridad {
    return PRIORIDADES.find((p) => p.valor === valor) ?? PRIORIDADES[1];
}

/** Una vacante cubierta o cancelada ya no se atiende, por lo que no lleva semáforo. */
export function vacanteAbierta(estatus: string): boolean {
    return estatus !== 'Cubierta' && estatus !== 'Cancelada';
}
