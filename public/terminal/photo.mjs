export function referencePhoto(source, width, height) {
 const scale = Math.min(1, 640 / Math.max(width, height));
 const canvas = document.createElement('canvas');
 canvas.width = Math.max(1, Math.round(width * scale));
 canvas.height = Math.max(1, Math.round(height * scale));
 canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
 return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
}
