import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { saveAs } from 'file-saver';

/** Ajustes opcionales de una exportación; sin ellos todo sale como siempre. */
export interface OpcionesExportExcel {
    /**
     * Formato numérico por columna (mismo orden que `headers`). Si una columna no trae formato,
     * se decide por su nombre: «monto», «total» o «precio» salen como moneda y el resto en General.
     */
    formatos?: (string | undefined)[];
    /** Celdas del bloque de encabezado de la plantilla que se rellenan (dirección → texto), p. ej. { C3: 'Física' }. */
    celdas?: Record<string, string>;
}

@Injectable({ providedIn: 'root' })
export class CommonExcelExportService {

    constructor(private _http: HttpClient) {}

    /**
     * Exporta cualquier conjunto de cabeceras y filas a un archivo XLSX utilizando
     * la plantilla premium 'template_excel.xlsx'
     *
     * @param filename Nombre del archivo final sin extensión
     * @param headers Array de títulos de columnas
     * @param rows Array bidimensional con los valores de las celdas
     * @param opciones Ajustes opcionales (formato por columna, celdas del encabezado)
     */
    async exportTableToExcel(filename: string, headers: string[], rows: any[][], opciones: OpcionesExportExcel = {}): Promise<void> {
        // 1. Obtener datos del colaborador en sesión
        let nombre = 'N/A';
        let puesto = 'Supervisor de obra';
        let sucursal = 'General';

        try {
            const info = JSON.parse(localStorage.getItem('userInformation') || '{}');
            const user = info.usuario || info || {};
            const partes = [user.nombre, user.apellidoPaterno, user.apellidoMaterno].filter(Boolean);
            if (partes.length > 0) {
                nombre = partes.join(' ');
            } else {
                nombre = user.nombreCompleto || user.fullName || user.displayName || user.nombreUsuario || user.email || 'N/A';
            }
            puesto = user.puesto || user.cargo || 'Supervisor de obra';
            const branch = user.unidadNegocio?.nombre || user.sucursal || info.unidadNegocio?.nombre;
            if (branch) sucursal = branch;
        } catch (_) {}

        // 2. Construir URL del template
        const baseHref = document.querySelector('base')?.getAttribute('href') || '/';
        const templateUrl = `${baseHref}assets/templates/template_excel.xlsx`.replace('//', '/');

        // 3. Cargar el template como ArrayBuffer
        const templateBuffer = await this._http
            .get(templateUrl, { responseType: 'arraybuffer' })
            .toPromise();

        // 4. Importar dinámicamente ExcelJS
        const excelJsModule = await import('exceljs');
        const ExcelJS = (excelJsModule as any).default ?? excelJsModule;

        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(templateBuffer);

        // Los nombres definidos de la plantilla (el filtro de «Reporte de Gastos») quedarían apuntando a una hoja que ya no existe
        try { workbook.definedNames.model = []; } catch (_) {}

        const sheet = workbook.getWorksheet('Reporte de Gastos') || workbook.worksheets[0];
        if (!sheet) {
            console.error('No se pudo abrir la hoja de la plantilla');
            return;
        }

        // Asignar dinámicamente el nombre de la pestaña y el título del reporte en B1
        let tituloReporte = '';
        try {
            const h1Element = document.querySelector('h1');
            if (h1Element && h1Element.innerText && h1Element.innerText.trim()) {
                tituloReporte = h1Element.innerText.trim().replace(/[\r\n]+/g, ' ');
            }
        } catch (_) {}

        if (!tituloReporte) {
            tituloReporte = filename ? filename.replace(/_/g, ' ').trim() : 'Reporte General';
        }

        // Formatear nombre de pestaña (máx 31 caracteres) y título completo en celda B1
        sheet.name = tituloReporte.slice(0, 31);
        this._setCellValue(sheet, 'B1', `JR INGENIERÍA ELECTRICA — ${tituloReporte.toUpperCase()}`);

        // 5. Rellenar encabezado del usuario
        this._setCellValue(sheet, 'C2', nombre);           // Nombre
        this._setCellValue(sheet, 'H2', puesto);           // Puesto
        this._setCellValue(sheet, 'J2', sucursal);         // Sucursal
        
        // Fecha de Envío (J3) = Fecha de generación del reporte
        const cellFechaEnvio = sheet.getCell('J3');
        cellFechaEnvio.value = new Date();
        cellFechaEnvio.numFmt = 'DD/MM/YYYY';

        // Los textos de ejemplo de la plantilla (Proyecto, Periodo, No. de reporte) no deben salir en ningún reporte
        ['C3', 'H3', 'H4'].forEach(addr => this._setCellValue(sheet, addr, null));
        // Datos propios del reporte en el bloque de encabezado
        Object.entries(opciones.celdas ?? {}).forEach(([addr, texto]) => this._setCellValue(sheet, addr, texto));

        // 6. Eliminar firmas fijas del template original en fila 72 y 73
        try {
            ['C72', 'I72', 'L72', 'C73', 'I73', 'L73'].forEach(addr => {
                sheet.getCell(addr).value = null;
            });
        } catch (_) {}

        // 7. Escribir cabeceras de la tabla en fila 6 (comenzando en Columna B)
        headers.forEach((header, index) => {
            const colLetter = this._getColumnLetter(2 + index); // 2 = Columna B
            const cell = sheet.getCell(`${colLetter}6`);
            cell.value = header;
            cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }; // Mantener fuente blanca de la plantilla
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF1F4E79' } // Fondo azul oscuro premium de la plantilla
            };
            cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        });

        // 8. Escribir filas de datos (comenzando en Fila 7, Columna B)
        rows.forEach((row, rowIndex) => {
            const rowNumber = 7 + rowIndex;
            // Cebra de la plantilla (blanco / gris) para TODAS las filas, no solo las que la plantilla ya traía pintadas
            const relleno = rowIndex % 2 === 0 ? 'FFFFFFFF' : 'FFF2F5F8';
            row.forEach((value, colIndex) => {
                const colLetter = this._getColumnLetter(2 + colIndex);
                const cell = sheet.getCell(`${colLetter}${rowNumber}`);
                cell.value = value;
                // Un estilo NUEVO por celda: los de la plantilla se comparten entre celdas y cambiar el formato de una
                // columna (p. ej. Total en moneda) se lo cambiaba también a las vecinas (CIAT salía en pesos)
                cell.style = {
                    numFmt: this._formatoNumerico(value, headers[colIndex], opciones.formatos?.[colIndex]),
                    font: { name: 'Arial', size: 10 },
                    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: relleno } },
                    border: {
                        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                        right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
                    },
                    alignment: { vertical: 'middle', horizontal: typeof value === 'number' ? 'right' : 'left' }
                };
            });
        });

        // Encabezados y rayas que la plantilla trae a la derecha de la tabla (hasta la columna N) sin datos
        for (let fila = 6; fila <= Math.min(6 + rows.length, 73); fila++) {
            for (let col = 2 + headers.length; col <= 14; col++) {
                const cell = sheet.getCell(`${this._getColumnLetter(col)}${fila}`);
                cell.value = null;
                cell.style = {};
            }
        }

        // 9. Colocar firmas dinámicamente al final del listado
        const signatureLineRow = 7 + rows.length + 3;
        const signatureLabelRow = signatureLineRow + 1;

        sheet.getCell(`C${signatureLineRow}`).value = '_______________________________';
        sheet.getCell(`I${signatureLineRow}`).value = '_______________________________';
        sheet.getCell(`L${signatureLineRow}`).value = '_______________________________';

        sheet.getCell(`C${signatureLabelRow}`).value = 'Elaboró (Responsable en Campo)';
        sheet.getCell(`I${signatureLabelRow}`).value = 'Revisó (Administración / Sucursal)';
        sheet.getCell(`L${signatureLabelRow}`).value = 'Autorizó (Dirección General)';

        // Centrar las firmas y etiquetas
        ['C', 'I', 'L'].forEach(col => {
            sheet.getCell(`${col}${signatureLineRow}`).alignment = { horizontal: 'center' };
            sheet.getCell(`${col}${signatureLabelRow}`).alignment = { horizontal: 'center' };
            sheet.getCell(`${col}${signatureLabelRow}`).font = { size: 9, italic: true };
        });

        // Auto-ajustar el ancho de las columnas ocupadas según la tabla (encabezado y datos); el título combinado
        // de B1:N1 y las firmas no cuentan, o todas las columnas quedaban en el máximo
        const ultimaFilaTabla = 6 + rows.length;
        sheet.columns.forEach((column, i) => {
            if (i >= 1 && i <= headers.length) { // Solo columnas B en adelante
                let maxLength = 0;
                column.eachCell({ includeEmpty: true }, (cell) => {
                    const fila = Number(cell.row);
                    if (fila < 6 || fila > ultimaFilaTabla) return;
                    if (cell.value) {
                        const len = cell.value.toString().length;
                        if (len > maxLength) maxLength = len;
                    }
                });
                column.width = Math.min(Math.max(maxLength + 3, 12), 45); // Límites razonables
            }
        });

        // 10. Descargar archivo
        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer as ArrayBuffer], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });

        const safeFilename = filename.replace(/[\s\/\\:*?"<>|]/g, '_');
        this._descargar(blob, `${safeFilename}_${new Date().toISOString().slice(0, 10)}.xlsx`);
    }

    /** Punto único de descarga (las pruebas lo sustituyen). */
    protected _descargar(blob: Blob, nombre: string): void {
        saveAs(blob, nombre);
    }

    /**
     * Formato de una celda: fecha, el de la columna si el reporte lo indicó o, si no, por el nombre de la columna
     * («monto», «total» y «precio» salen como moneda).
     */
    private _formatoNumerico(value: any, header: string | undefined, formato?: string): string {
        if (value instanceof Date) return 'DD/MM/YYYY';
        if (typeof value !== 'number') return 'General';
        if (formato) return formato;
        const nombre = (header ?? '').toLowerCase();
        const esMoneda = nombre.includes('monto') || nombre.includes('total') || nombre.includes('precio');
        return esMoneda ? '$#,##0.00' : 'General';
    }

    private _setCellValue(sheet: any, address: string, value: any): void {
        try { sheet.getCell(address).value = value; } catch (_) {}
    }

    private _getColumnLetter(colIndex: number): string {
        let temp = 0;
        let letter = '';
        while (colIndex > 0) {
            temp = (colIndex - 1) % 26;
            letter = String.fromCharCode(65 + temp) + letter;
            colIndex = ((colIndex - temp - 1) / 26) | 0;
        }
        return letter;
    }
}
