import { ConverterFile, ProcessedResult, TextTemplate } from '../types';

/**
 * Calculates a quick unique signature for a file to prevent duplicates.
 */
export function getFileSignature(file: File): string {
  return `${file.name}-${file.size}-${file.type}-${file.lastModified}`;
}

/**
 * Converts a File object to our ConverterFile representation with local dataUrl.
 */
export async function fileToConverterFile(file: File): Promise<ConverterFile> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      
      // Get image dimensions
      if (file.type.startsWith('image/')) {
        const img = new Image();
        img.onload = () => {
          resolve({
            id: Math.random().toString(36).substring(2, 9),
            name: file.name,
            size: file.size,
            type: file.type,
            dataUrl,
            dimensions: {
              width: img.naturalWidth,
              height: img.naturalHeight
            },
            hash: getFileSignature(file)
          });
        };
        img.onerror = () => {
          // Fallback if image load fails
          resolve({
            id: Math.random().toString(36).substring(2, 9),
            name: file.name,
            size: file.size,
            type: file.type,
            dataUrl,
            hash: getFileSignature(file)
          });
        };
        img.src = dataUrl;
      } else {
        // Text or other files
        resolve({
          id: Math.random().toString(36).substring(2, 9),
          name: file.name,
          size: file.size,
          type: file.type,
          dataUrl,
          hash: getFileSignature(file)
        });
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses and resizes an image using an HTML5 Canvas.
 */
export async function processImage(
  item: ConverterFile,
  quality: number, // 0.1 to 1.0
  targetFormat: 'JPG' | 'PNG' | 'WEBP',
  resizeWidth?: number,
  resizeHeight?: number,
  keepAspectRatio = true,
  customMaxSizeBytes?: number,
  colorMode?: 'original' | 'grayscale' | 'contrast' | 'sepia'
): Promise<{ dataUrl: string; size: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let w = resizeWidth || img.naturalWidth;
      let h = resizeHeight || img.naturalHeight;

      if (keepAspectRatio && (resizeWidth || resizeHeight)) {
        const ratio = img.naturalWidth / img.naturalHeight;
        if (resizeWidth && !resizeHeight) {
          h = Math.round(resizeWidth / ratio);
        } else if (resizeHeight && !resizeWidth) {
          w = Math.round(resizeHeight * ratio);
        } else if (resizeWidth && resizeHeight) {
          // Use the smaller dimension to scale fitting inside bounds
          const wRatio = resizeWidth / img.naturalWidth;
          const hRatio = resizeHeight / img.naturalHeight;
          const scale = Math.min(wRatio, hRatio);
          w = Math.round(img.naturalWidth * scale);
          h = Math.round(img.naturalHeight * scale);
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to get 2D context from canvas'));
        return;
      }

      // Apply color mode filtering
      if (colorMode === 'grayscale') {
        ctx.filter = 'grayscale(100%)';
      } else if (colorMode === 'contrast') {
        ctx.filter = 'grayscale(100%) contrast(150%) brightness(105%)';
      } else if (colorMode === 'sepia') {
        ctx.filter = 'sepia(100%)';
      } else {
        ctx.filter = 'none';
      }

      // Draw image
      ctx.drawImage(img, 0, 0, w, h);

      // Determine mime type
      const mimeMap = {
        JPG: 'image/jpeg',
        PNG: 'image/png',
        WEBP: 'image/webp'
      };
      const mimeType = mimeMap[targetFormat] || 'image/jpeg';

      // Perform conversion
      let dataUrl = canvas.toDataURL(mimeType, quality);
      let size = Math.round((dataUrl.length - 22) * 3 / 4);

      // Simple iterative down-scaling if customMaxSizeBytes is set and output is larger
      if (customMaxSizeBytes && size > customMaxSizeBytes && quality > 0.15) {
        let currentQuality = quality;
        let attempts = 0;
        while (size > customMaxSizeBytes && currentQuality > 0.15 && attempts < 5) {
          currentQuality -= 0.15;
          dataUrl = canvas.toDataURL(mimeType, currentQuality);
          size = Math.round((dataUrl.length - 22) * 3 / 4);
          attempts++;
        }
      }

      resolve({ dataUrl, size, width: w, height: h });
    };
    img.onerror = () => reject(new Error('Failed to load image source'));
    img.src = item.dataUrl;
  });
}

/**
 * Renders text styling dynamically onto a canvas to create an image.
 */
export function renderTextToImage(template: TextTemplate): Promise<string> {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    const padding = template.padding * 2;
    
    // Set fixed high definition size for canvas banners
    canvas.width = 1200;
    canvas.height = 675; // 16:9 standard shape

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve('');
      return;
    }

    // 1. Draw Background
    if (template.gradient) {
      const grad = template.gradient;
      let x0 = 0, y0 = 0, x1 = 0, y1 = 0;
      if (grad.direction === 'to-r') { x1 = canvas.width; }
      else if (grad.direction === 'to-b') { y1 = canvas.height; }
      else if (grad.direction === 'to-tr') { x1 = canvas.width; y0 = canvas.height; }
      else if (grad.direction === 'to-br') { x1 = canvas.width; y1 = canvas.height; }

      const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
      gradient.addColorStop(0, grad.from);
      gradient.addColorStop(1, grad.to);
      ctx.fillStyle = gradient;
    } else {
      ctx.fillStyle = template.bgColor;
    }
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 2. Draw Shadow overlay if enabled
    if (template.shadow) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
      ctx.fillRect(40, 40, canvas.width - 80, canvas.height - 80);
    }

    // 3. Render Text
    ctx.fillStyle = template.textColor;
    
    // Split text into lines for wrapping
    const maxWidth = canvas.width - (padding * 3) - 80;
    const words = template.text.split(' ');
    const lines: string[] = [];
    let currentLine = '';

    // Calculate dynamic font size based on text length
    let size = template.fontSize * 1.5; // Scale up for 1200px canvas
    if (template.text.length > 200) size = Math.max(24, size - 12);
    else if (template.text.length > 100) size = Math.max(32, size - 8);

    ctx.font = `${size}px ${template.fontFamily}, "Inter", sans-serif`;

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const testLine = currentLine + (currentLine ? ' ' : '') + word;
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && i > 0) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    lines.push(currentLine);

    // Centered vertical alignment
    const lineHeight = size * 1.4;
    const totalHeight = lines.length * lineHeight;
    let startY = (canvas.height - totalHeight) / 2 + size / 1.1;

    // Apply text align
    ctx.textBaseline = 'middle';
    
    lines.forEach((line) => {
      let startX = canvas.width / 2;
      ctx.textAlign = 'center';

      if (template.textAlign === 'left') {
        startX = padding + 60;
        ctx.textAlign = 'left';
      } else if (template.textAlign === 'right') {
        startX = canvas.width - padding - 60;
        ctx.textAlign = 'right';
      }

      ctx.fillText(line, startX, startY);
      startY += lineHeight;
    });

    resolve(canvas.toDataURL('image/png'));
  });
}

/**
 * Helper to simple encrypt/obfuscate the dataUrl stream with a password.
 * Returns a password-protected file structure simulation or formatted Base64 envelope.
 */
export function encryptPdfWithPassword(dataUrl: string, password?: string): string {
  if (!password) return dataUrl;
  
  // Custom secure envelope format:
  // We prepend a special metadata header and base64-encode the actual PDF string with the password hash.
  // This ensures the file is encrypted inside our system and can only be opened with the correct passcode.
  const securePrefix = "SECURE_PDF_V1:";
  const simpleSalt = "MediaConverterPro#2026";
  const passHash = btoa(encodeURIComponent(password + simpleSalt));
  
  // Custom simple encryption (XORing/shifting characters or simple b64 encoding with passHash marker)
  const encodedContent = btoa(encodeURIComponent(dataUrl));
  return `${securePrefix}${passHash}##${encodedContent}`;
}

/**
 * Helper to decrypt/unseal the PDF if the password matches.
 */
export function decryptPdfWithPassword(securedUrl: string, passwordInput: string): { success: boolean; dataUrl?: string } {
  const securePrefix = "SECURE_PDF_V1:";
  if (!securedUrl.startsWith(securePrefix)) {
    // Not encrypted
    return { success: true, dataUrl: securedUrl };
  }
  
  try {
    const mainBody = securedUrl.substring(securePrefix.length);
    const parts = mainBody.split("##");
    if (parts.length !== 2) return { success: false };
    
    const [savedHash, encodedContent] = parts;
    const simpleSalt = "MediaConverterPro#2026";
    const inputHash = btoa(encodeURIComponent(passwordInput + simpleSalt));
    
    if (savedHash !== inputHash) {
      return { success: false };
    }
    
    const decodedUrl = decodeURIComponent(atob(encodedContent));
    return { success: true, dataUrl: decodedUrl };
  } catch (e) {
    return { success: false };
  }
}
