/** Debe coincidir con el límite del servidor (CvCandidatoReglas.TamanoMaximoBytes): 5 MB. */
export const TAMANO_MAXIMO_CV = 5 * 1024 * 1024;

/** Para el atributo `accept` del selector de archivos. */
export const FORMATOS_CV = '.pdf,.docx';

/** Revisa el archivo antes de enviarlo; null si está bien. El servidor vuelve a validar todo. */
export function validarArchivoCv(nombre: string, tamano: number): string | null {
    const extension = nombre.includes('.') ? nombre.slice(nombre.lastIndexOf('.')).toLowerCase() : '';
    if (extension === '.doc') {
        return 'Los archivos de Word antiguos (.doc) no se pueden leer: guárdalo como PDF o como Word (.docx) y vuelve a elegirlo.';
    }
    if (extension !== '.pdf' && extension !== '.docx') return 'Solo se aceptan CV en PDF o Word (.docx).';
    if (tamano <= 0) return 'El archivo está vacío.';
    if (tamano > TAMANO_MAXIMO_CV) return 'El archivo pesa más de 5 MB, el máximo permitido para un CV.';
    return null;
}

export function formatearTamano(bytes: number): string {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
