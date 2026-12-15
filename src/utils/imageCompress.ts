const MAX_WIDTH = 450;
const MAX_HEIGHT = 600;
const MAX_DATA_URL_BYTES = 250 * 1024;

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Error al cargar el archivo de imagen.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses and resizes a cover image to fit within 450x600 and stay under 250 KB
 * so it can be stored safely in both localStorage and Cloud Firestore documents.
 */
export async function compressCoverImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Por favor selecciona un archivo de imagen válido (JPG, PNG, WebP).');
  }

  const img = await loadImageFromFile(file);

  const scale = Math.min(1, MAX_WIDTH / img.width, MAX_HEIGHT / img.height);
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tu navegador no soporta procesamiento de imágenes.');
  }

  ctx.fillStyle = '#0B0E11';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const qualities = [0.82, 0.7, 0.55];
  for (const mime of ['image/webp', 'image/jpeg'] as const) {
    for (const quality of qualities) {
      const dataUrl = canvas.toDataURL(mime, quality);
      if (dataUrl.startsWith(`data:${mime}`) && dataUrl.length <= MAX_DATA_URL_BYTES) {
        return dataUrl;
      }
    }
  }

  // Last fallback at lower quality JPEG
  const fallback = canvas.toDataURL('image/jpeg', 0.45);
  if (fallback.length > 380_000) {
    throw new Error('La imagen sigue siendo muy pesada después de comprimir. Usa una imagen más ligera o pega una URL.');
  }
  return fallback;
}
