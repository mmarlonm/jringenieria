export interface ContactoExtraido {
  nombre: string | null;
  empresa: string | null;
  email: string | null;
  telefono: string | null;
  cargo: string | null;
}

function normalizar(s: any): string {
  if (!s || typeof s !== 'string') return '';
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function extraerContacto(campos: any, respuestas: any): ContactoExtraido {
  const resultado: ContactoExtraido = {
    nombre: null,
    empresa: null,
    email: null,
    telefono: null,
    cargo: null
  };

  if (!campos || !respuestas) {
    return resultado;
  }

  let listaCampos: any[] = [];
  if (Array.isArray(campos)) {
    listaCampos = campos;
  } else if (typeof campos === 'string') {
    try {
      const parsed = JSON.parse(campos);
      if (Array.isArray(parsed)) {
        listaCampos = parsed;
      } else if (parsed && Array.isArray(parsed.campos)) {
        listaCampos = parsed.campos;
      }
    } catch {
      return resultado;
    }
  } else if (campos && Array.isArray(campos.campos)) {
    listaCampos = campos.campos;
  }

  let mapaRespuestas: Record<string, any> = {};
  if (typeof respuestas === 'string') {
    try {
      mapaRespuestas = JSON.parse(respuestas);
    } catch {
      return resultado;
    }
  } else if (typeof respuestas === 'object') {
    mapaRespuestas = respuestas;
  }

  for (const campo of listaCampos) {
    if (!campo || typeof campo !== 'object') continue;

    const id = campo.id;
    if (!id) continue;

    const tipo = normalizar(campo.tipo || campo.type);
    if (tipo !== 'input' && tipo !== 'email' && tipo !== 'tel') {
      continue;
    }

    const rawValor = mapaRespuestas[id];
    if (rawValor === undefined || rawValor === null) {
      continue;
    }

    const valorStr = String(rawValor).trim();
    if (valorStr === '') {
      continue;
    }

    const etiqueta = normalizar(campo.etiqueta || campo.label);
    const idNorm = normalizar(id);

    let target: keyof ContactoExtraido | null = null;

    // (1) Por tipo
    if (tipo === 'email') {
      target = 'email';
    } else if (tipo === 'tel') {
      target = 'telefono';
    } else {
      // (2) Por etiqueta normalizada
      if (etiqueta.includes('empresa') || etiqueta.includes('organizacion') || etiqueta.includes('razon social')) {
        target = 'empresa';
      } else if (etiqueta.includes('cargo') || etiqueta.includes('puesto')) {
        target = 'cargo';
      } else if (etiqueta.includes('nombre')) {
        target = 'nombre';
      } else if (etiqueta.includes('telefono') || etiqueta.includes('celular') || etiqueta.includes('whatsapp')) {
        target = 'telefono';
      } else if (etiqueta.includes('correo') || etiqueta.includes('email')) {
        target = 'email';
      } else {
        // (3) Respaldo por id clásico
        if (idNorm === 'nombre' || idNorm === 'nombrecompleto' || idNorm === 'cliente') {
          target = 'nombre';
        } else if (idNorm === 'email' || idNorm === 'correo') {
          target = 'email';
        } else if (idNorm === 'telefono' || idNorm === 'celular') {
          target = 'telefono';
        } else if (idNorm === 'empresa' || idNorm === 'razonsocial') {
          target = 'empresa';
        } else if (idNorm === 'cargo' || idNorm === 'puesto') {
          target = 'cargo';
        }
      }
    }

    if (target && resultado[target] === null) {
      resultado[target] = valorStr;
    }
  }

  return resultado;
}


/**
 * Sucursal elegida en la pregunta «Sucursal» de una encuesta: 1 Querétaro, 2 Puebla, 3 Pachuca (Hidalgo).
 * La pregunta guarda el texto de la opción («Pachuca»), no un número; también se acepta un 1, 2 o 3 directo.
 * Devuelve null si la encuesta no pregunta la sucursal, no se contestó o no se reconoce.
 */
export function sucursalDeRespuesta(campos: any, respuestas: any): number | null {
  const lista = listaDeCampos(campos);
  const mapa = mapaDeRespuestas(respuestas);
  if (!lista.length || !mapa) return null;

  for (const campo of lista) {
    if (!campo || typeof campo !== 'object' || !campo.id) continue;
    const tipo = normalizar(campo.tipo || campo.type);
    if (tipo === 'section' || tipo === 'matriz') continue;
    const esDeSucursal = normalizar(String(campo.id)) === 'sucursal' || normalizar(campo.etiqueta).includes('sucursal');
    if (!esDeSucursal) continue;

    const valor = mapa[campo.id];
    if (valor === undefined || valor === null) continue;
    // Las opciones pueden ser textos o {valor, etiqueta}: se prueba con lo contestado y con la etiqueta de esa opción.
    const candidatos = [String(valor)];
    if (Array.isArray(campo.opciones)) {
      for (const o of campo.opciones) {
        if (o && typeof o === 'object' && String(o.valor ?? o.value ?? '') === String(valor)) {
          candidatos.push(String(o.etiqueta ?? o.label ?? ''));
        }
      }
    }
    for (const c of candidatos) {
      const n = numeroDeSucursal(c);
      if (n !== null) return n;
    }
  }
  return null;
}

function numeroDeSucursal(texto: string): number | null {
  const t = normalizar(texto);
  if (!t) return null;
  if (/^[1-3]$/.test(t)) return Number(t);
  if (t.includes('queretaro')) return 1;
  if (t.includes('puebla')) return 2;
  if (t.includes('pachuca') || t.includes('hidalgo')) return 3;
  return null;
}

function listaDeCampos(campos: any): any[] {
  if (Array.isArray(campos)) return campos;
  if (typeof campos === 'string') {
    try {
      const p = JSON.parse(campos);
      if (Array.isArray(p)) return p;
      if (p && Array.isArray(p.campos)) return p.campos;
    } catch { /* json inválido */ }
    return [];
  }
  if (campos && Array.isArray(campos.campos)) return campos.campos;
  return [];
}

function mapaDeRespuestas(respuestas: any): Record<string, any> | null {
  if (typeof respuestas === 'string') {
    try { return JSON.parse(respuestas); } catch { return null; }
  }
  return respuestas && typeof respuestas === 'object' ? respuestas : null;
}
