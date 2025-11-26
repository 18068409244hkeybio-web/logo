import React from 'react';
import { Settings, Type, Grid, Palette, Sliders, Maximize, RefreshCw, Wand2, Image as ImageIcon, Upload, X, Scissors } from 'lucide-react';
import { WatermarkSettings } from '../types';

interface SidebarProps {
  settings: WatermarkSettings;
  updateSettings: (key: keyof WatermarkSettings, value: any) => void;
  onAiSuggest: () => void;
  isAiLoading: boolean;
  hasActiveImage: boolean;
}

const Sidebar: React.FC<SidebarProps> = ({ 
  settings, 
  updateSettings, 
  onAiSuggest, 
  isAiLoading,
  hasActiveImage
}) => {

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (ev.target?.result) {
          updateSettings('logoData', ev.target.result as string);
        }
      };
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  return (
    <div className="w-full md:w-80 bg-slate-900 border-r border-slate-800 p-6 flex flex-col h-full overflow-y-auto z-10 custom-scrollbar">
      <div className="flex items-center gap-2 mb-6 text-blue-400">
        <Settings className="w-6 h-6" />
        <h2 className="text-xl font-bold text-white">Config</h2>
      </div>

      <div className="space-y-6">
        
        {/* Type Toggle */}
        <div className="p-1 bg-slate-800 rounded-lg flex">
          <button
            onClick={() => updateSettings('mode', 'text')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-sm font-medium transition-all ${
              settings.mode === 'text' 
                ? 'bg-slate-700 text-white shadow-sm' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Type className="w-4 h-4" /> Text
          </button>
          <button
            onClick={() => updateSettings('mode', 'image')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-sm font-medium transition-all ${
              settings.mode === 'image' 
                ? 'bg-slate-700 text-white shadow-sm' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ImageIcon className="w-4 h-4" /> Logo
          </button>
        </div>

        {/* Content Section */}
        <div className="space-y-3">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {settings.mode === 'text' ? 'Text Content' : 'Logo Image'}
          </label>
          
          {settings.mode === 'text' ? (
            <>
              <div className="relative">
                <input
                  type="text"
                  value={settings.text}
                  onChange={(e) => updateSettings('text', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 pl-3 pr-10 text-sm text-white focus:ring-2 focus:ring-blue-500 outline-none placeholder-slate-500"
                  placeholder="Enter text..."
                />
                <Type className="absolute right-3 top-2.5 w-4 h-4 text-slate-500" />
              </div>
              
              <button
                onClick={onAiSuggest}
                disabled={!hasActiveImage || isAiLoading}
                className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                  !hasActiveImage 
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white shadow-lg'
                }`}
              >
                {isAiLoading ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Wand2 className="w-4 h-4" />
                )}
                {isAiLoading ? 'Analyzing...' : 'AI Suggest Content'}
              </button>
            </>
          ) : (
            <div className="space-y-3">
              {!settings.logoData ? (
                <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-slate-700 border-dashed rounded-lg cursor-pointer hover:bg-slate-800/50 hover:border-blue-500/50 transition-colors">
                  <div className="flex flex-col items-center justify-center pt-5 pb-6">
                    <Upload className="w-6 h-6 text-slate-400 mb-2" />
                    <p className="text-xs text-slate-400">Click to upload logo</p>
                  </div>
                  <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                </label>
              ) : (
                <div className="space-y-3">
                  <div className="relative w-full h-24 bg-slate-800 rounded-lg border border-slate-700 flex items-center justify-center overflow-hidden group">
                    <div 
                      className="absolute inset-0 opacity-20" 
                      style={{backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)', backgroundSize: '10px 10px'}}
                    />
                    <img src={settings.logoData} alt="Logo" className="max-w-full max-h-full object-contain p-2" />
                    <button 
                      onClick={() => updateSettings('logoData', null)}
                      className="absolute top-1 right-1 p-1 bg-red-500/80 hover:bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  
                  {/* Remove Background Toggle */}
                  <div className="flex items-center justify-between p-2 bg-slate-800/50 rounded-lg border border-slate-700/50">
                    <span className="text-xs text-slate-300 flex items-center gap-1.5">
                      <Scissors className="w-3.5 h-3.5 text-blue-400" /> 
                      Smart Cutout
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={settings.removeBackground}
                        onChange={(e) => updateSettings('removeBackground', e.target.checked)}
                        className="sr-only peer" 
                      />
                      <div className="w-7 h-4 bg-slate-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>

                  <label className="block w-full text-center text-xs text-blue-400 hover:text-blue-300 cursor-pointer">
                    Change Image
                    <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                  </label>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Appearance Section */}
        <div className="space-y-4">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">Appearance</label>
          
          {/* Size */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-slate-300">
              <span className="flex items-center gap-1"><Maximize className="w-3 h-3" /> Size</span>
              <span>{settings.fontSize}%</span>
            </div>
            <input
              type="range"
              min="5"
              max="200"
              value={settings.fontSize}
              onChange={(e) => updateSettings('fontSize', parseInt(e.target.value))}
              className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
            />
          </div>

          {/* Opacity */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-slate-300">
              <span className="flex items-center gap-1"><Sliders className="w-3 h-3" /> Opacity</span>
              <span>{settings.opacity}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={settings.opacity}
              onChange={(e) => updateSettings('opacity', parseInt(e.target.value))}
              className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
            />
          </div>

           {/* Rotation */}
           <div className="space-y-2">
            <div className="flex justify-between text-xs text-slate-300">
              <span className="flex items-center gap-1"><RefreshCw className="w-3 h-3" /> Rotation</span>
              <span>{settings.rotation}°</span>
            </div>
            <input
              type="range"
              min="-180"
              max="180"
              value={settings.rotation}
              onChange={(e) => updateSettings('rotation', parseInt(e.target.value))}
              className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
            />
          </div>

          {/* Color */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-300 flex items-center gap-1">
              <Palette className="w-3 h-3" /> {settings.mode === 'image' ? 'Tint Color' : 'Color'}
            </span>
            <input
              type="color"
              value={settings.color}
              onChange={(e) => updateSettings('color', e.target.value)}
              className="w-8 h-8 rounded cursor-pointer bg-transparent border-none"
            />
          </div>
          {settings.mode === 'image' && (
             <p className="text-[10px] text-slate-500 italic">Color applies a solid tint to the logo.</p>
          )}
        </div>

        {/* Layout Section */}
        <div className="space-y-4">
           <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">Layout</label>
           
           <div className="flex items-center justify-between p-3 bg-slate-800 rounded-lg border border-slate-700">
              <span className="text-sm text-white flex items-center gap-2">
                <Grid className="w-4 h-4" /> Tiled Pattern
              </span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={settings.isTiled}
                  onChange={(e) => updateSettings('isTiled', e.target.checked)}
                  className="sr-only peer" 
                />
                <div className="w-9 h-5 bg-slate-600 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-blue-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
           </div>

           {settings.isTiled && (
             <div className="space-y-2">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Gap Spacing</span>
                <span>{settings.gap}</span>
              </div>
              <input
                type="range"
                min="0"
                max="20"
                value={settings.gap}
                onChange={(e) => updateSettings('gap', parseInt(e.target.value))}
                className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>
           )}
        </div>
      </div>
    </div>
  );
};

export default Sidebar;