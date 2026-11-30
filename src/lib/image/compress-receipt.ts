const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

export interface CompressedReceiptResult {
  blob: Blob;
  dataUrl: string;
  contentType: 'image/webp' | 'application/pdf';
  fileSizeBytes: number;
}

/**
 * Compresses receipt images via HTML5 Canvas into WebP, which automatically strips EXIF/GPS metadata.
 * PDF files pass through after size validation.
 */
export async function compressReceiptFile(file: File): Promise<CompressedReceiptResult> {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('Receipt file exceeds the 5 MB limit.');
  }

  if (file.type === 'application/pdf') {
    const dataUrl = await readAsDataUrl(file);
    return {
      blob: file,
      dataUrl,
      contentType: 'application/pdf',
      fileSizeBytes: file.size,
    };
  }

  if (!file.type.startsWith('image/')) {
    throw new Error('Unsupported receipt file type. Upload an image or PDF.');
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(imageUrl);
    const maxDim = 1400;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to process image in browser.');

    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error('Failed to encode compressed receipt.'));
        },
        'image/webp',
        0.82
      );
    });

    const dataUrl = await readAsDataUrl(blob);
    return {
      blob,
      dataUrl,
      contentType: 'image/webp',
      fileSizeBytes: blob.size,
    };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Invalid image file.'));
    img.src = src;
  });
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(blob);
  });
}
