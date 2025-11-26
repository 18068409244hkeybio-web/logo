import { WatermarkSettings } from "../types";

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data:image/xxx;base64, prefix for Gemini
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = error => reject(error);
  });
};

export const loadImage = (src: string): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = src;
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
  });
};

/**
 * Analyses the top-left pixel of the image and removes all similar pixels
 * within a tolerance, effectively removing a solid background.
 */
const removeBackgroundColor = (img: HTMLImageElement, tolerance = 40): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  
  if (!ctx) return canvas; // Should not happen

  ctx.drawImage(img, 0, 0);
  
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  
  // Use top-left pixel as the background reference
  const rRef = data[0];
  const gRef = data[1];
  const bRef = data[2];

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    
    // Calculate Euclidean distance
    const distance = Math.sqrt(
      Math.pow(r - rRef, 2) +
      Math.pow(g - gRef, 2) +
      Math.pow(b - bRef, 2)
    );

    if (distance <= tolerance) {
      data[i + 3] = 0; // Make transparent
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
};

export const processLogo = async (settings: WatermarkSettings): Promise<HTMLCanvasElement | HTMLImageElement | null> => {
  if (!settings.logoData) return null;
  const logoImg = await loadImage(settings.logoData);
  
  // 1. Background Removal Step (Optional)
  let processedSource: CanvasImageSource = logoImg;
  if (settings.removeBackground) {
    processedSource = removeBackgroundColor(logoImg);
  }

  // 2. Color Tint Step (Always creates a new canvas)
  const logoCanvas = document.createElement('canvas');
  logoCanvas.width = logoImg.width;
  logoCanvas.height = logoImg.height;
  const logoCtx = logoCanvas.getContext('2d');
  
  if (logoCtx) {
    logoCtx.drawImage(processedSource, 0, 0);
    
    // Apply Color Tint using source-in
    logoCtx.globalCompositeOperation = 'source-in';
    logoCtx.fillStyle = settings.color;
    logoCtx.fillRect(0, 0, logoCanvas.width, logoCanvas.height);
    return logoCanvas;
  }

  return logoImg;
};

export const applyWatermark = async (
  imageUrl: string,
  settings: WatermarkSettings
): Promise<string> => {
  const img = await loadImage(imageUrl);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) throw new Error('Could not get canvas context');

  // Set canvas size to match original image
  canvas.width = img.width;
  canvas.height = img.height;

  // Draw original image
  ctx.drawImage(img, 0, 0);

  // Common Context Settings
  ctx.globalAlpha = settings.opacity / 100;
  
  let drawElement: CanvasImageSource | null = null;
  let elementWidth = 0;
  let elementHeight = 0;

  if (settings.mode === 'image' && settings.logoData) {
    try {
      const processedLogo = await processLogo(settings);
      if (processedLogo) {
        drawElement = processedLogo;
        const logoWidth = processedLogo instanceof HTMLImageElement ? processedLogo.naturalWidth : processedLogo.width;
        const logoHeight = processedLogo instanceof HTMLImageElement ? processedLogo.naturalHeight : processedLogo.height;

        // Calculate Scaled Dimensions
        // fontSize 50 -> 25% of width
        const scaleFactor = settings.fontSize / 200; 
        elementWidth = canvas.width * scaleFactor;
        const aspectRatio = logoHeight / logoWidth;
        elementHeight = elementWidth * aspectRatio;
      }
    } catch (e) {
      console.error("Failed to load logo", e);
      return canvas.toDataURL(); // Return original if logo fails
    }
  } else {
    // Text Mode
    // Scale font size relative to image width
    const scaledFontSize = (canvas.width * settings.fontSize) / 400; 
    ctx.font = `bold ${scaledFontSize}px sans-serif`;
    ctx.fillStyle = settings.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    const text = settings.text || 'Watermark';
    const metrics = ctx.measureText(text);
    elementWidth = metrics.width;
    elementHeight = scaledFontSize;
  }

  // Tiled or Centered Logic
  if (settings.isTiled) {
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((settings.rotation * Math.PI) / 180);
    ctx.translate(-canvas.width / 2, -canvas.height / 2);

    const diagonal = Math.sqrt(canvas.width ** 2 + canvas.height ** 2);
    // Gap depends on element size
    const gap = Math.max(elementWidth, elementHeight) * (settings.gap / 10 + 0.5);
    
    for (let y = -diagonal; y < diagonal; y += elementHeight + gap) {
      for (let x = -diagonal; x < diagonal; x += elementWidth + gap) {
        if (settings.mode === 'image' && drawElement) {
           ctx.drawImage(drawElement, x, y, elementWidth, elementHeight);
        } else {
           ctx.fillText(settings.text || 'Watermark', x, y);
        }
      }
    }
  } else {
    // Single Centered Logic
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((settings.rotation * Math.PI) / 180);
    
    if (settings.mode === 'image' && drawElement) {
      // Draw image centered at 0,0
      ctx.drawImage(drawElement, -elementWidth / 2, -elementHeight / 2, elementWidth, elementHeight);
    } else {
      ctx.fillText(settings.text || 'Watermark', 0, 0);
    }
  }

  return canvas.toDataURL('image/jpeg', 0.9);
};