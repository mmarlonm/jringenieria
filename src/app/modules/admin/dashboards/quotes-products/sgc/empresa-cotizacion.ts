// Datos que se imprimen en el encabezado, los datos bancarios y el contacto de la cotización (formato de CONTPAQi).
// Las cuentas bancarias NO van aquí: se toman de las del Estado de cuenta (reports/report-customers-segmentation/emisores.ts).
// Si una cotización trae su propia «Cuenta de depósito», esa se imprime en su lugar.
export const EMPRESA_COTIZACION = {
  nombre: 'JR INGENIERÍA ELÉCTRICA',
  razonSocial: 'JESUS RICARDO MENDEZ ARRILLAGA',
  rfc: 'MEAJ730516T86',
  ciudad: 'Tehuacan',
  direccion: 'JUAN ALDAMA 417',
  telefono: '+52 238 135 6972',
  sitioWeb: 'JRINGENIERIAELECTRICA.COM.MX',
  logoUrl: 'images/logo/JR-PNG-SIN-FONDO.png',
  /** Logo del distribuidor autorizado (esquina derecha del encabezado). Opcional: ruta bajo /images/logo. */
  logoDistribuidorUrl: '',
  /** Emisor de las cotizaciones (clave de EMISORES del Estado de cuenta): 1 = Jesús Ricardo Méndez, 2 = JR Ingeniería Eléctrica. */
  tipoEmpresa: 1 as 1 | 2,
  /** Logo del banco (junto al bloque de datos bancarios). Opcional. */
  logoBancoUrl: '',
};
