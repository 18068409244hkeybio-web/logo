import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';
import { WatermarkSettings } from '../types';
import { processLogo } from './imageProcessing';

// Handle ES module default export inconsistency for pdfjs-dist
// In some build environments/CDNs, the exports are wrapped in 'default'
const pdfjs = (pdfjsLib as any).default ?? pdfjsLib;

// Initialize PDF.js worker
if (pdfjs.GlobalWorkerOptions) {
  pdfjs.GlobalWorkerOptions.workerSrc = 'https://aistudiocdn.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
}

export const getPdfPages = async (file: File): Promise<string[]> => {
  const arrayBuffer = await file.arrayBuffer();
  // Use the resolved pdfjs instance
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  const numPages = pdf.numPages;
  const pageImages: string[] = [];

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    const scale = 1.5; // Render at reasonable quality for preview
    const viewport = page.getViewport({ scale });
    
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    if (context) {
      await page.render({
        canvasContext: context,
        viewport: viewport
      }).promise;
      
      pageImages.push(canvas.toDataURL('image/jpeg', 0.8));
    }
  }

  return pageImages;
};

export const applyWatermarkToPdf = async (
  file: File,
  settings: WatermarkSettings
): Promise<Blob> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);
  const pages = pdfDoc.getPages();

  // Prepare Resources
  let embedImage = null;
  let imageDims = { width: 0, height: 0 };
  let helveticaFont = null;

  if (settings.mode === 'image' && settings.logoData) {
      try {
        const processedLogo = await processLogo(settings);
        if (processedLogo) {
             const logoDataUrl = processedLogo instanceof HTMLCanvasElement 
                ? processedLogo.toDataURL('image/png') 
                : settings.logoData;
            
             const pngImageBytes = await fetch(logoDataUrl).then((res) => res.arrayBuffer());
             embedImage = await pdfDoc.embedPng(pngImageBytes);
             imageDims = embedImage.scale(1); // Get intrinsic size
        }
      } catch (e) {
          console.error("Failed to embed image in PDF", e);
      }
  } else {
     helveticaFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  }

  // Iterate Pages
  for (const page of pages) {
    const { width, height } = page.getSize();
    
    // Scale settings
    const fontSize = settings.fontSize * (width / 500); // Scale relative to page width approx
    const opacity = settings.opacity / 100;
    const angle = settings.rotation;

    // Convert hex color to RGB (0-1)
    const hex = settings.color.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16) / 255;
    const g = parseInt(hex.substring(2, 4), 16) / 255;
    const b = parseInt(hex.substring(4, 6), 16) / 255;
    const colorRgb = rgb(r, g, b);

    if (settings.mode === 'text' && helveticaFont) {
        const text = settings.text || "Watermark";
        const textWidth = helveticaFont.widthOfTextAtSize(text, fontSize);
        const textHeight = helveticaFont.heightAtSize(fontSize);

        if (settings.isTiled) {
             const gap = Math.max(textWidth, textHeight) * (settings.gap / 10 + 0.5);
             const diagonal = Math.sqrt(width * width + height * height);
             
             // Draw loops
             for (let y = -diagonal; y < diagonal; y += textHeight + gap) {
                 for (let x = -diagonal; x < diagonal; x += textWidth + gap) {
                     page.drawText(text, {
                         x: x + width/2, 
                         y: y + height/2,
                         size: fontSize,
                         font: helveticaFont,
                         color: colorRgb,
                         opacity: opacity,
                         rotate: degrees(angle),
                     });
                 }
             }

        } else {
             // Center
             page.drawText(text, {
                 x: width / 2 - textWidth / 2,
                 y: height / 2 - textHeight / 2,
                 size: fontSize,
                 font: helveticaFont,
                 color: colorRgb,
                 opacity: opacity,
                 rotate: degrees(angle),
                 // Note: pdf-lib rotates around the origin point of text, might need offset adjustment for perfect center rotation
                 // Simplified here: standard center
             });
        }
    } else if (settings.mode === 'image' && embedImage) {
        const scaleFactor = settings.fontSize / 200; 
        const drawWidth = width * scaleFactor;
        const aspectRatio = imageDims.height / imageDims.width;
        const drawHeight = drawWidth * aspectRatio;

        if (settings.isTiled) {
             const gap = Math.max(drawWidth, drawHeight) * (settings.gap / 10 + 0.5);
             const diagonal = Math.sqrt(width * width + height * height);

             for (let y = -diagonal; y < diagonal; y += drawHeight + gap) {
                 for (let x = -diagonal; x < diagonal; x += drawWidth + gap) {
                     page.drawImage(embedImage, {
                         x: x + width/2,
                         y: y + height/2,
                         width: drawWidth,
                         height: drawHeight,
                         opacity: opacity,
                         rotate: degrees(angle),
                     });
                 }
             }
        } else {
             page.drawImage(embedImage, {
                 x: width / 2 - drawWidth / 2,
                 y: height / 2 - drawHeight / 2,
                 width: drawWidth,
                 height: drawHeight,
                 opacity: opacity,
                 rotate: degrees(angle),
             });
        }
    }
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes], { type: 'application/pdf' });
};