'use strict';

const codigoValido = /^KCF-[A-F0-9]{32}$/;
const estado = document.querySelector('[role=status]');
const formulario = document.querySelector('form');
const archivo = document.querySelector('#pdf');

async function leer(url) {
  const respuesta = await fetch(url, { cache: 'no-store' });
  if (!respuesta.ok) throw new Error(String(respuesta.status));
  return respuesta.json();
}

if (formulario) formulario.onsubmit = async evento => {
  evento.preventDefault();
  const id = document.querySelector('#codigo').value.trim().toUpperCase();
  if (!codigoValido.test(id)) {
    estado.textContent = 'El ID empieza por KCF- y contiene 32 caracteres hexadecimales.';
    return;
  }
  try {
    const ficha = await leer('./' + id + '/registro.json');
    if (ficha.id !== id) throw new Error();
    location.assign('./' + id + '/');
  } catch (error) {
    estado.textContent = error.message === '404' ? 'ID no encontrado.' : 'No se pudo consultar el registro.';
  }
};

// Solo se consulta la publicación del ID. El archivo local nunca sale del navegador.
if (archivo) archivo.onchange = async () => {
  const pdf = archivo.files[0];
  estado.textContent = '';
  if (!pdf) return;
  if (pdf.size > 12 * 1024 * 1024) {
    estado.textContent = 'Selecciona un PDF de hasta 12 MB.';
    return;
  }
  archivo.disabled = true;
  try {
    estado.textContent = 'Comparando con el original de GitHub…';
    const {id, release} = archivo.dataset;
    if (!codigoValido.test(id) || !/^kcf-certificados-\d+$/.test(release)) throw new Error();
    const base = 'edwinbermudez91/Fundamentos-Kubernetes';
    const [actual, original, lote] = await Promise.all([
      leer('./registro.json'),
      leer(`https://raw.githubusercontent.com/${base}/${release}/certificados/${id}/registro.json`),
      leer(`https://api.github.com/repos/${base}/releases/tags/${release}`)
    ]);
    const activo = lote.assets.find(a => a.name === id + '.pdf');
    if (actual.estado !== 'vigente' || actual.id !== id || actual.release !== release ||
        lote.tag_name !== release || !lote.immutable || !/^sha256:[0-9a-f]{64}$/.test(activo?.digest) ||
        JSON.stringify(actual) !== JSON.stringify(original)) throw new Error();
    const bytes = await crypto.subtle.digest('SHA-256', await pdf.arrayBuffer());
    const hash = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
    estado.textContent = 'sha256:' + hash === activo.digest
      ? 'El PDF coincide con el original vigente de la publicación inmutable.'
      : 'El PDF no coincide con la versión vigente. Descarga el original para comparar.';
  } catch {
    estado.textContent = 'No se pudo confirmar la integridad. Revisa el estado de la credencial y vuelve a intentarlo.';
  } finally {
    archivo.disabled = false;
  }
};

const copiar = document.querySelector('#copiar');
if (copiar) copiar.onclick = async () => {
  try {
    const mensaje = document.querySelector('#mensaje').cloneNode(true);
    const enlace = mensaje.querySelector('a');
    enlace.replaceWith('\n\n' + enlace.href + '\n\n');
    await navigator.clipboard.writeText(mensaje.textContent);
    copiar.textContent = 'Texto copiado';
  } catch {
    copiar.textContent = 'Selecciona y copia el texto de arriba';
  }
};

const cifras = document.querySelector('#cifras');
if (cifras) leer('./estadisticas.json').then(datos => {
  const {participantes, completaron, emitidos, vigentes, revocados} = datos;
  const tasa = participantes ? (100 * completaron / participantes).toLocaleString('es-CO', {maximumFractionDigits: 1}) + '%' : '—';
  cifras.textContent = `${completaron} de ${participantes} participantes completaron los 32 retos (${tasa}). ${emitidos} certificados emitidos · ${vigentes} vigentes · ${revocados} revocados.`;
}).catch(() => { cifras.textContent = 'Estadísticas temporalmente no disponibles.'; });

const badge = document.querySelector('#badge');
if (badge) leer('../emisor.json').then(emisor => {
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emisor.email || '')) document.querySelectorAll('.descarga').forEach(a => { a.hidden = false; });
}).catch(() => { badge.hidden = true; });
