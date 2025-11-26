import React, { useEffect, useState, useRef } from 'react';
import { Download, Upload, AlertCircle, FileText, ImageIcon, X, FileBarChart, File as FileIcon } from 'lucide-react';
import { ProcessedFile, WatermarkSettings } from '../types';
import { applyWatermark } from '../utils/imageProcessing';
import { applyWatermarkToPpt, getPptxPreviewImage } from '../utils/pptProcessing';
import { getPdfPages, applyWatermarkToPdf } from '../utils/pdfProcessing';

interface PreviewProps {
  files: ProcessedFile[];
  settings: WatermarkSettings;
  activeFileId: string | null;
  onFileSelect: (id: string) => void;
  onFilesAdded: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onFileDelete: (id: string) => void;
}

const Preview: React.FC<PreviewProps> = ({ 
  files, 
  settings, 
  activeFileId, 
  onFileSelect,
  onFilesAdded,
  onFileDelete
}) => {
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [baseImageSrc, setBaseImageSrc] = useState<string | null>(null); 
  const [pdfPages, setPdfPages] = useState<string[]>([]); // Original PDF pages as images
  const [watermarkedPdfPages, setWatermarkedPdfPages] = useState<string[]>([]); // Watermarked PDF pages
  
  const [isProcessing, setIsProcessing] = useState(false);
  const activeFile = files.find(f => f.id === activeFileId);

  // Load Content based on File Type
  useEffect(() => {
     setPreviewSrc(null);
     setBaseImageSrc(null);
     setPdfPages([]);
     setWatermarkedPdfPages([]);
     
     if (!activeFile) return;

     setIsProcessing(true);

     const loadContent = async () => {
        try {
            if (activeFile.type === 'image') {
                setBaseImageSrc(activeFile.previewUrl);
            } else if (activeFile.type === 'ppt') {
                const url = await getPptxPreviewImage(activeFile.originalFile);
                setBaseImageSrc(url);
            } else if (activeFile.type === 'pdf') {
                const pages = await getPdfPages(activeFile.originalFile);
                setPdfPages(pages);
            }
        } catch (e) {
            console.error("Failed to load preview content", e);
        } finally {
            setIsProcessing(false);
        }
     };

     loadContent();
  }, [activeFile]);

  // Apply Watermark Effect (Real-time Preview)
  useEffect(() => {
    if (!activeFile) return;

    const timer = setTimeout(async () => {
      // Don't show processing spinner for every slider adjustment to keep it feeling snappy
      // unless it's a heavy PDF operation
      if (activeFile.type === 'pdf' && pdfPages.length > 5) setIsProcessing(true);
      
      try {
          if (activeFile.type === 'pdf') {
              // Map all PDF pages to watermarked versions
              const promises = pdfPages.map(pageSrc => applyWatermark(pageSrc, settings));
              const results = await Promise.all(promises);
              setWatermarkedPdfPages(results);
          } else if (baseImageSrc) {
              const result = await applyWatermark(baseImageSrc, settings);
              setPreviewSrc(result);
          }
      } catch (err) {
          console.error("Preview generation failed", err);
      } finally {
          setIsProcessing(false);
      }
    }, 150); // 150ms debounce
    return () => clearTimeout(timer);
  }, [baseImageSrc, pdfPages, settings, activeFile]);

  const handleDownload = async () => {
    if (!activeFile) return;
    
    setIsProcessing(true);
    try {
        let downloadUrl = previewSrc;
        let filename = `watermarked-${activeFile.originalFile.name}`;

        if (activeFile.type === 'ppt') {
             const blob = await applyWatermarkToPpt(activeFile.originalFile, settings);
             downloadUrl = URL.createObjectURL(blob);
             filename = filename.replace(/\.(ppt|pptx)$/, '.pptx'); 
        } else if (activeFile.type === 'pdf') {
             const blob = await applyWatermarkToPdf(activeFile.originalFile, settings);
             downloadUrl = URL.createObjectURL(blob);
        } else if (!downloadUrl) {
            downloadUrl = await applyWatermark(activeFile.previewUrl, settings);
        }

        if (downloadUrl) {
            const link = document.createElement('a');
            link.href = downloadUrl;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            if (activeFile.type === 'ppt' || activeFile.type === 'pdf') {
                URL.revokeObjectURL(downloadUrl);
            }
        }
    } catch (e) {
        console.error("Download failed", e);
        alert("Failed to process file. Please try again.");
    } finally {
        setIsProcessing(false);
    }
  };

  const getFileIcon = (type: string) => {
      switch(type) {
          case 'ppt': return <FileBarChart className="w-4 h-4" />;
          case 'pdf': return <FileIcon className="w-4 h-4" />;
          default: return <ImageIcon className="w-4 h-4" />;
      }
  };

  const getFormatLabel = (type: string) => {
      switch(type) {
          case 'ppt': return 'Microsoft PowerPoint';
          case 'pdf': return 'Portable Document Format';
          default: return 'Image';
      }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-950 relative overflow-hidden">
      
      {/* Top Bar / File Tabs */}
      <div className="h-16 border-b border-slate-800 flex items-center px-4 gap-2 bg-slate-900/50 backdrop-blur-sm overflow-x-auto no-scrollbar">
        {files.map(file => (
          <div
            key={file.id}
            onClick={() => onFileSelect(file.id)}
            className={`group flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap cursor-pointer pr-2 ${
              activeFileId === file.id 
                ? 'bg-blue-600/20 text-blue-400 border border-blue-500/50' 
                : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700'
            }`}
          >
            {getFileIcon(file.type)}
            <span className="max-w-[100px] truncate">{file.originalFile.name}</span>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onFileDelete(file.id);
              }}
              className={`p-1 rounded-full hover:bg-slate-600/50 transition-colors ${
                 activeFileId === file.id ? 'text-blue-400 hover:bg-blue-500/20' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}
        
        <label className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-600 hover:bg-blue-500 text-white cursor-pointer transition-colors shrink-0 ml-2 shadow-lg shadow-blue-900/20" title="Add Files">
          <Upload className="w-4 h-4" />
          <input 
            type="file" 
            multiple 
            accept="image/*, .pptx, .ppt, .pdf" 
            className="hidden" 
            onChange={onFilesAdded}
          />
        </label>
      </div>

      {/* Main Preview Area */}
      <div className="flex-1 flex flex-col items-center justify-center p-0 overflow-hidden relative">
        {!activeFile ? (
          <div className="text-center text-slate-500 p-8">
            <div className="w-20 h-20 bg-slate-900 rounded-2xl mx-auto mb-4 flex items-center justify-center border-2 border-dashed border-slate-700">
              <Upload className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-medium text-slate-300">Upload your files</h3>
            <p className="text-sm mt-1">Supports JPG, PNG, PDF, PPTX</p>
            <label className="mt-4 inline-block px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg cursor-pointer transition-colors font-medium">
              Browse Files
              <input 
                type="file" 
                multiple 
                accept="image/*, .pptx, .ppt, .pdf" 
                className="hidden" 
                onChange={onFilesAdded}
              />
            </label>
          </div>
        ) : (
          <div className="w-full h-full relative bg-slate-900/50 flex flex-col">
             {/* Background checkerboard */}
             <div className="absolute inset-0 z-[-1] opacity-20" 
                  style={{
                    backgroundImage: 'radial-gradient(#475569 1px, transparent 1px)', 
                    backgroundSize: '20px 20px'
                  }}>
             </div>

             {/* Type Badge */}
             <div className="absolute top-4 left-4 z-10 bg-black/50 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 flex items-center gap-2 pointer-events-none">
                 {getFileIcon(activeFile.type)}
                 <span className="text-xs text-white font-medium uppercase">{activeFile.type} Preview</span>
             </div>

             {/* Loading Indicator */}
             {isProcessing && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-20 backdrop-blur-[2px]">
                   <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-white"></div>
                </div>
             )}
             
             {/* Content Container */}
             <div className="flex-1 overflow-y-auto custom-scrollbar p-8 flex flex-col items-center">
                {activeFile.type === 'pdf' ? (
                    // PDF View - List of Pages
                    <div className="space-y-6 w-full flex flex-col items-center">
                        {watermarkedPdfPages.length > 0 ? (
                             watermarkedPdfPages.map((pageSrc, index) => (
                                 <div key={index} className="relative shadow-2xl rounded-sm overflow-hidden border border-slate-800 bg-white group max-w-2xl w-full">
                                     <div className="absolute top-2 right-2 bg-black/50 text-white text-[10px] px-2 py-0.5 rounded-full z-10">
                                         Page {index + 1}
                                     </div>
                                     <img src={pageSrc} alt={`Page ${index + 1}`} className="w-full h-auto" />
                                 </div>
                             ))
                        ) : (
                             !isProcessing && <div className="text-slate-500">Generating PDF preview...</div>
                        )}
                    </div>
                ) : (
                    // Image / PPT View - Single Image
                    <div className="relative max-w-full max-h-full shadow-2xl rounded-lg overflow-hidden border border-slate-800 bg-slate-900/50 group inline-block">
                         {previewSrc ? (
                           <img 
                             src={previewSrc} 
                             alt="Preview" 
                             className="max-w-full max-h-[calc(100vh-200px)] object-contain" 
                           />
                         ) : (
                             !isProcessing && (
                                 <div className="w-96 h-64 flex flex-col items-center justify-center text-slate-500">
                                     <p>Preview not available</p>
                                 </div>
                             )
                         )}
                    </div>
                )}
             </div>
          </div>
        )}
      </div>

      {/* Action Bar */}
      {activeFile && (
        <div className="h-20 border-t border-slate-800 bg-slate-900/80 backdrop-blur flex items-center justify-between px-8 z-30">
           <div className="text-sm text-slate-400">
             Format: <span className="text-slate-200 font-mono">{getFormatLabel(activeFile.type)}</span>
           </div>
           
           <button 
             onClick={handleDownload}
             disabled={isProcessing}
             className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold shadow-lg transition-all 
                ${isProcessing 
                    ? 'bg-slate-700 text-slate-400 cursor-not-allowed' 
                    : 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-900/20 hover:scale-105'
                }`}
           >
             <Download className="w-5 h-5" />
             {isProcessing ? 'Processing...' : `Download ${activeFile.type.toUpperCase()}`}
           </button>
        </div>
      )}
    </div>
  );
};

export default Preview;