import React, { useState } from 'react';
import Sidebar from './components/Sidebar';
import Preview from './components/Preview';
import { WatermarkSettings, ProcessedFile } from './types';
import { suggestWatermarkText } from './services/geminiService';
import { fileToBase64 } from './utils/imageProcessing';

const DEFAULT_SETTINGS: WatermarkSettings = {
  mode: 'text',
  text: 'CONFIDENTIAL',
  logoData: null,
  removeBackground: false,
  fontSize: 40,
  color: '#ffffff',
  opacity: 50,
  rotation: -45,
  isTiled: true,
  gap: 10
};

const App: React.FC = () => {
  const [settings, setSettings] = useState<WatermarkSettings>(DEFAULT_SETTINGS);
  const [files, setFiles] = useState<ProcessedFile[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);

  const updateSettings = (key: keyof WatermarkSettings, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const handleFilesAdded = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    
    // Explicitly cast Array.from result to File[] to fix TypeScript inference error treating it as unknown[]
    const newFiles: ProcessedFile[] = (Array.from(e.target.files) as File[]).map(file => {
      let type: 'image' | 'ppt' | 'pdf' = 'image';
      if (file.name.endsWith('.ppt') || file.name.endsWith('.pptx')) {
        type = 'ppt';
      } else if (file.name.endsWith('.pdf')) {
        type = 'pdf';
      }

      return {
        id: Math.random().toString(36).substr(2, 9),
        originalFile: file,
        previewUrl: URL.createObjectURL(file),
        watermarkedUrl: null,
        status: 'pending',
        type
      };
    });

    setFiles(prev => [...prev, ...newFiles]);
    if (!activeFileId && newFiles.length > 0) {
      setActiveFileId(newFiles[0].id);
    }
  };

  const handleDeleteFile = (id: string) => {
    setFiles(prev => {
      const newFiles = prev.filter(f => f.id !== id);
      
      // If we deleted the active file, switch to another one if available
      if (activeFileId === id) {
        if (newFiles.length > 0) {
          setActiveFileId(newFiles[newFiles.length - 1].id);
        } else {
          setActiveFileId(null);
        }
      }
      return newFiles;
    });
  };

  const activeFile = files.find(f => f.id === activeFileId);

  const handleAiSuggest = async () => {
    if (!activeFile || activeFile.type !== 'image') return;

    setIsAiLoading(true);
    try {
      const base64 = await fileToBase64(activeFile.originalFile);
      const suggestion = await suggestWatermarkText(base64, activeFile.originalFile.type);
      updateSettings('text', suggestion);
      // Automatically switch to text mode if suggestion is requested
      updateSettings('mode', 'text');
    } catch (error) {
      console.error("AI Suggestion failed", error);
      alert("Failed to get AI suggestion. Check API Key or Network.");
    } finally {
      setIsAiLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 font-sans">
      <Sidebar 
        settings={settings} 
        updateSettings={updateSettings} 
        onAiSuggest={handleAiSuggest}
        isAiLoading={isAiLoading}
        hasActiveImage={!!activeFile && activeFile.type === 'image'}
      />
      <Preview 
        files={files} 
        settings={settings}
        activeFileId={activeFileId}
        onFileSelect={setActiveFileId}
        onFilesAdded={handleFilesAdded}
        onFileDelete={handleDeleteFile}
      />
    </div>
  );
};

export default App;