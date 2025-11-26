import JSZip from 'jszip';
import { WatermarkSettings } from '../types';
import { processLogo } from './imageProcessing';

export const getPptxPreviewImage = async (file: File): Promise<string> => {
  try {
    const zip = new JSZip();
    const content = await zip.loadAsync(file);
    const thumbFile = content.file("docProps/thumbnail.jpeg");
    if (thumbFile) {
      const blob = await thumbFile.async("blob");
      return URL.createObjectURL(blob);
    }
  } catch (e) {
    console.warn("Failed to extract PPT thumbnail", e);
  }
  
  // Fallback: Create a white placeholder 16:9 canvas
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 960, 540);
      ctx.fillStyle = '#e2e8f0'; // Light gray text
      ctx.font = '40px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText("Preview Unavailable", 480, 270);
  }
  return canvas.toDataURL();
};

export const applyWatermarkToPpt = async (
  originalFile: File,
  settings: WatermarkSettings
): Promise<Blob> => {
  const zip = new JSZip();
  const fileData = await originalFile.arrayBuffer();
  // @ts-ignore
  const loadedZip = await zip.loadAsync(fileData);

  // Default Slide Size (16:9 10 inches wide)
  // 1 inch = 914400 EMUs
  let slideWidth = 9144000;
  let slideHeight = 5143500;

  try {
    const presentationXml = await loadedZip.file("ppt/presentation.xml")?.async("string");
    if (presentationXml) {
       const widthMatch = presentationXml.match(/cx="(\d+)"/);
       const heightMatch = presentationXml.match(/cy="(\d+)"/);
       if (widthMatch) slideWidth = parseInt(widthMatch[1]);
       if (heightMatch) slideHeight = parseInt(heightMatch[1]);
    }
  } catch (e) {
    console.warn("Could not read slide size, using default.", e);
  }

  // Handle Image Mode Preparation
  let imageRelId = "";
  let imageAspectRatio = 1;
  
  if (settings.mode === 'image' && settings.logoData) {
      // Process logo (tint, remove bg)
      const processedLogoCanvas = await processLogo(settings);
      if (processedLogoCanvas) {
          const processedDataUrl = processedLogoCanvas instanceof HTMLCanvasElement 
            ? processedLogoCanvas.toDataURL("image/png") 
            : settings.logoData; // Fallback
          
          const base64Data = processedDataUrl.split(',')[1];
          const fileName = "watermark-logo-" + Date.now() + ".png";
          
          // Add to media
          loadedZip.file(`ppt/media/${fileName}`, base64Data, {base64: true});
          
          // Store for rels injection
          imageRelId = fileName; 

          // Calculate aspect ratio
          const w = processedLogoCanvas instanceof HTMLCanvasElement ? processedLogoCanvas.width : (processedLogoCanvas as HTMLImageElement).naturalWidth || 100;
          const h = processedLogoCanvas instanceof HTMLCanvasElement ? processedLogoCanvas.height : (processedLogoCanvas as HTMLImageElement).naturalHeight || 100;
          imageAspectRatio = h / w;
      }
  }

  // Iterate over slides
  const slideFiles = loadedZip.file(/^ppt\/slides\/slide\d+\.xml$/);

  for (const slideFile of slideFiles) {
    let xml = await slideFile.async("string");
    let watermarkXml = "";
    
    // Prepare Values
    const fontSize = Math.floor(settings.fontSize * 100); // For text text size
    const opacity = Math.floor(settings.opacity * 1000); // 0-100 -> 0-100000
    const rotation = Math.floor(settings.rotation * 60000); // 1 degree = 60000 fd

    if (settings.mode === 'image' && imageRelId) {
        // Image Mode
        // 1. Inject Relationship
        const slideName = slideFile.name.split('/').pop();
        const relsPath = `ppt/slides/_rels/${slideName}.rels`;
        const rId = "rIdWm" + Math.floor(Math.random() * 10000);
        
        // Add relationship to XML
        await addRelationshipToSlide(loadedZip, relsPath, rId, `../media/${imageRelId}`);
        
        // 2. Generate Shape XML
        watermarkXml = createImageShapeXml({
             rId,
             cx: slideWidth,
             cy: slideHeight,
             rotation,
             opacity,
             isTiled: settings.isTiled,
             gap: settings.gap,
             aspectRatio: imageAspectRatio,
             scalePercent: settings.fontSize // Use fontSize slider as percentage scale
        });

    } else {
        // Text Mode
        const textToUse = settings.text || "Watermark";
        const color = settings.color.replace('#', '');
        
        watermarkXml = createTextShapeXml({
            text: textToUse,
            color,
            opacity,
            rotation,
            fontSize,
            cx: slideWidth,
            cy: slideHeight,
            isTiled: settings.isTiled,
            gap: settings.gap
        });
    }
    
    // Inject before </p:spTree>
    const closingTag = '</p:spTree>';
    if (xml.includes(closingTag)) {
        xml = xml.replace(closingTag, watermarkXml + closingTag);
        loadedZip.file(slideFile.name, xml);
    }
  }

  // @ts-ignore
  return await loadedZip.generateAsync({ 
      type: "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation"
  });
};

async function addRelationshipToSlide(zip: JSZip, relsPath: string, rId: string, target: string) {
    let relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;
    
    const relsFile = zip.file(relsPath);
    if (relsFile) {
        relsXml = await relsFile.async("string");
    }

    const newRel = `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${target}"/>`;
    
    // Simple regex insertion before closing tag
    if (relsXml.includes("</Relationships>")) {
        relsXml = relsXml.replace("</Relationships>", newRel + "</Relationships>");
    } else {
        // Should not happen if valid XML, but fallback
        relsXml = relsXml + newRel; 
    }
    
    zip.file(relsPath, relsXml);
}

function createTextShapeXml(params: any): string {
    const { text, color, opacity, rotation, fontSize, cx, cy, isTiled } = params;
    const shapes = [];
    
    // Calculate approximate text width for gaps (very rough estimation for EMU)
    // Assuming 1 char approx 0.6 of height
    const charWidth = fontSize * 0.6; 
    const textWidthEMU = (text.length * charWidth) * 12700; // Point to EMU conversion approx
    const textHeightEMU = fontSize * 12700;

    if (isTiled) {
        const gapEMU = Math.max(textWidthEMU, textHeightEMU) * (params.gap / 10 + 0.5);
        const diagonal = Math.sqrt(cx*cx + cy*cy);
        
        // Grid logic similar to canvas
        // We use a larger grid to cover rotation
        const stepX = textWidthEMU + gapEMU;
        const stepY = textHeightEMU + gapEMU;
        
        let count = 0;
        // Optimization: Don't generate too many shapes to avoid crashing PPT
        // Limit loop range based on slide size
        
        for(let y = -diagonal; y < diagonal; y += stepY) {
            for(let x = -diagonal; x < diagonal; x += stepX) {
                 // Optimization: Check if loosely within view after rotation (skipped for simplicity)
                 count++;
                 if (count > 200) break; // Hard limit per slide

                 shapes.push(generateSingleTextShape({
                     id: 10000 + count,
                     x: Math.floor(x + cx/2),
                     y: Math.floor(y + cy/2),
                     cx: Math.floor(textWidthEMU * 1.5), // Provide enough box width
                     cy: Math.floor(textHeightEMU * 1.5), 
                     rotation, text, color, opacity, fontSize
                 }));
            }
        }
    } else {
        const width = Math.max(4000000, textWidthEMU * 1.5); 
        const height = Math.max(2000000, textHeightEMU * 1.5);
        const x = (cx - width) / 2;
        const y = (cy - height) / 2;
         shapes.push(generateSingleTextShape({
             id: 10000,
             x: Math.floor(x),
             y: Math.floor(y),
             cx: Math.floor(width),
             cy: Math.floor(height),
             rotation, text, color, opacity, fontSize
         }));
    }
    return shapes.join('');
}

function createImageShapeXml(params: any): string {
    const { rId, cx, cy, isTiled, rotation, aspectRatio, scalePercent, opacity } = params;
    
    // Calculate size in EMUs
    // Slide width (cx) is usually ~9-12M EMUs.
    // scalePercent 50 -> 25% of slide width
    const targetWidth = cx * (scalePercent / 200);
    const targetHeight = targetWidth * aspectRatio;
    
    const shapes = [];

    if (isTiled) {
        const gap = Math.max(targetWidth, targetHeight) * (params.gap / 10 + 0.5);
        const diagonal = Math.sqrt(cx*cx + cy*cy);
        
        let count = 0;
        for(let y = -diagonal; y < diagonal; y += targetHeight + gap) {
            for(let x = -diagonal; x < diagonal; x += targetWidth + gap) {
                 count++;
                 if (count > 200) break; 

                 shapes.push(generateSingleImageShape({
                     id: 20000 + count,
                     rId,
                     x: Math.floor(x + cx/2),
                     y: Math.floor(y + cy/2),
                     cx: Math.floor(targetWidth),
                     cy: Math.floor(targetHeight),
                     rotation, opacity
                 }));
            }
        }
    } else {
        const x = (cx - targetWidth) / 2;
        const y = (cy - targetHeight) / 2;
        shapes.push(generateSingleImageShape({
             id: 20000,
             rId,
             x: Math.floor(x),
             y: Math.floor(y),
             cx: Math.floor(targetWidth),
             cy: Math.floor(targetHeight),
             rotation, opacity
        }));
    }
    
    return shapes.join('');
}

function generateSingleTextShape(p: any) {
 return `
 <p:sp>
  <p:nvSpPr>
    <p:cNvPr id="${p.id}" name="Watermark Text ${p.id}" />
    <p:cNvSpPr txBox="1" />
    <p:nvPr />
  </p:nvSpPr>
  <p:spPr>
    <a:xfrm rotation="${p.rotation}">
      <a:off x="${p.x}" y="${p.y}" />
      <a:ext cx="${p.cx}" cy="${p.cy}" />
    </a:xfrm>
    <a:prstGeom prst="rect">
      <a:avLst />
    </a:prstGeom>
    <a:noFill />
  </p:spPr>
  <p:txBody>
    <a:bodyPr anchor="ctr" />
    <a:lstStyle />
    <a:p>
      <a:pPr algn="ctr" />
      <a:r>
        <a:rPr lang="en-US" sz="${p.fontSize}" b="1">
          <a:solidFill>
             <a:srgbClr val="${p.color}">
                 <a:alpha val="${p.opacity}"/>
             </a:srgbClr>
          </a:solidFill>
        </a:rPr>
        <a:t>${p.text}</a:t>
      </a:r>
    </a:p>
  </p:txBody>
</p:sp>
 `;
}

function generateSingleImageShape(p: any) {
    return `
    <p:pic>
      <p:nvPicPr>
        <p:cNvPr id="${p.id}" name="Watermark Image ${p.id}"/>
        <p:cNvPicPr>
          <a:picLocks noChangeAspect="1"/>
        </p:cNvPicPr>
        <p:nvPr/>
      </p:nvPicPr>
      <p:blipFill>
        <a:blip r:embed="${p.rId}">
            <a:alphaModFix amt="${p.opacity}"/>
        </a:blip>
        <a:stretch>
          <a:fillRect/>
        </a:stretch>
      </p:blipFill>
      <p:spPr>
        <a:xfrm rotation="${p.rotation}">
          <a:off x="${p.x}" y="${p.y}"/>
          <a:ext cx="${p.cx}" cy="${p.cy}"/>
        </a:xfrm>
        <a:prstGeom prst="rect">
          <a:avLst/>
        </a:prstGeom>
      </p:spPr>
    </p:pic>
    `;
}