/**
 * Compress an uploaded bill photo or profile avatar on-device into a compact
 * JPEG data URL so IndexedDB storage and JSON backups stay fast and reliable.
 */
export function compressImageFile(file: File, maxDimension = 1000, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('કૃપા કરીને માત્ર ફોટો ફાઇલ (JPG/PNG/WebP) પસંદ કરો.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ફોટો વાંચવામાં ભૂલ આવી.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ફોટો લોડ થઈ શક્યો નથી.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
