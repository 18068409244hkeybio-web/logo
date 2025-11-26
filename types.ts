export type WatermarkMode = 'text' | 'image';

export interface WatermarkSettings {
  mode: WatermarkMode;
  text: string;
  logoData: string | null; // Data URL of the uploaded logo
  removeBackground: boolean; // Auto remove background from logo
  fontSize: number; // Serves as 'Size' for both text and image
  color: string;
  opacity: number;
  rotation: number;
  isTiled: boolean;
  gap: number;
}

export interface ProcessedFile {
  id: string;
  originalFile: File;
  previewUrl: string; // Original URL for preview
  watermarkedUrl: string | null; // Result blob URL
  status: 'pending' | 'processing' | 'done' | 'error';
  type: 'image' | 'ppt' | 'pdf';
}

export enum FileType {
  IMAGE = 'IMAGE',
  PPT = 'PPT',
  PDF = 'PDF',
  UNKNOWN = 'UNKNOWN'
}