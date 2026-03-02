"use client";

import React, { useState, useRef, useEffect } from "react";
import { UploadCloud, CheckCircle, Download, RefreshCcw, Info, Check, Image as ImageIcon } from "lucide-react";

export default function Home() {
  const [originalFile, setOriginalFile] = useState(null);
  const [originalUrl, setOriginalUrl] = useState(null);
  const [processedUrl, setProcessedUrl] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  
  // Settings
  const [style, setStyle] = useState("classic");
  const [strength, setStrength] = useState(0.5); // 0 to 1
  const [linesOnly, setLinesOnly] = useState(false);
  const [lineColor, setLineColor] = useState("black");
  const [sliderPos, setSliderPos] = useState(50);
  const [zoom, setZoom] = useState(1);
  const [isDraggingSlider, setIsDraggingSlider] = useState(false);

  const fileInputRef = useRef(null);

  const styles = [
    { id: "basic", label: "Basic", desc: "Standard even lines" },
    { id: "clean-detailed", label: "Clean & detailed", desc: "Fine, crisp lines" },
    { id: "classic", label: "Classic", desc: "Bold lines for traditional" },
    { id: "minimalist", label: "Minimalist fine-line", desc: "Very thin faint lines" },
    { id: "high-contrast", label: "High contrast", desc: "Dark bold shadowing" }
  ];

  const colors = [
    { id: "black", hex: "#000000" },
    { id: "blue", hex: "#3b82f6" },
    { id: "red", hex: "#ef4444" },
    { id: "green", hex: "#22c55e" }
  ];

  const handleFileDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files[0] || e.target?.files[0];
    if (file && file.type.startsWith("image/")) {
      setOriginalFile(file);
      setOriginalUrl(URL.createObjectURL(file));
      setProcessedUrl(null);
    }
  };

  const preventDefaults = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const processStencilLocally = async () => {
    if (!originalUrl) return;
    setIsProcessing(true);

    return new Promise((resolve) => {
      const img = new window.Image();
      img.crossOrigin = "Anonymous";
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });

        const blurMap = {
          'basic': 1.5,
          'clean-detailed': 1,
          'classic': 2.5,
          'minimalist': 0.5,
          'high-contrast': 3.5
        };
        const blurSize = blurMap[style] || 1.5;

        // Draw grayscale
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.filter = "grayscale(100%)";
        ctx.drawImage(img, 0, 0);

        // Pencil sketch effect: Color dodge inverted blurred image
        ctx.globalCompositeOperation = "color-dodge";
        ctx.filter = `invert(100%) grayscale(100%) blur(${blurSize}px)`;
        ctx.drawImage(img, 0, 0);

        // Apply thresholding based on strength
        ctx.globalCompositeOperation = "source-over";
        ctx.filter = "none";
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;

        const targetColors = {
          'black': [0, 0, 0],
          'blue': [50, 100, 255],
          'red': [220, 20, 20],
          'green': [10, 180, 10]
        };
        const [r, g, b] = targetColors[lineColor] || targetColors['black'];

        // Contrast ranges from 0.5 to 5.5
        const contrastMultiplier = 0.5 + strength * 5.0; 
        
        for (let i = 0; i < data.length; i += 4) {
          let luma = data[i]; 
          
          let enhancedLuma = (luma - 240) * contrastMultiplier + 240;
          enhancedLuma = Math.max(0, Math.min(255, enhancedLuma));
          
          const isWhite = enhancedLuma > 240;

          if (linesOnly) {
            if (isWhite) {
              data[i+3] = 0; 
            } else {
              data[i] = r;
              data[i+1] = g;
              data[i+2] = b;
              const darkness = 255 - enhancedLuma;
              data[i+3] = Math.min(255, darkness * (strength * 1.5 + 1));
            }
          } else {
            if (isWhite) {
              data[i] = 255; data[i+1] = 255; data[i+2] = 255;
              data[i+3] = 255;
            } else {
              const ratio = (255 - enhancedLuma) / 255;
              data[i] = 255 - (255 - r) * ratio;
              data[i+1] = 255 - (255 - g) * ratio;
              data[i+2] = 255 - (255 - b) * ratio;
              data[i+3] = 255;
            }
          }
        }

        ctx.putImageData(imgData, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      };
      img.src = originalUrl;
    }).then((processed) => {
      setProcessedUrl(processed);
      setIsProcessing(false);
    });
  };

  const handleDownload = () => {
    if (!processedUrl) return;
    const a = document.createElement("a");
    a.href = processedUrl;
    a.download = `stencil_${new Date().getTime()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  useEffect(() => {
    if (originalUrl) {
      processStencilLocally();
    }
  }, [style, strength, linesOnly, lineColor, originalUrl]);

  return (
    <div className="min-h-screen bg-[#050505] text-[#ededed] p-4 md:p-8 font-sans">
      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row gap-6">
        
        {/* LEFT COLUMN - SETTINGS */}
        <div className="w-full lg:w-[400px] flex-shrink-0 flex flex-col gap-4">
          
          {/* 1. Upload Section */}
          <div className="bg-[#111111] p-5 rounded-2xl border border-[#222222] shadow-xl relative overflow-hidden group">
            <div className="absolute top-4 left-4 text-xs font-bold text-[#aaaaaa]">1</div>
            <div className="flex flex-col items-center justify-center text-center mt-4">
              <div 
                className="w-16 h-16 rounded-full bg-[#1a1a1a] flex items-center justify-center mb-3 shadow-inner border border-[#2a2a2a] group-hover:scale-105 transition-transform"
                onDragOver={preventDefaults}
                onDragEnter={preventDefaults}
                onDrop={handleFileDrop}
              >
                {originalFile ? <ImageIcon className="text-[#cccccc] w-8 h-8" /> : <UploadCloud className="text-[#666666] w-8 h-8" />}
              </div>
              <h2 className="font-semibold text-lg drop-shadow-md">Upload Your Image</h2>
              <p className="text-sm text-[#888888] mt-1 mb-4">Drag and drop your image here, or click to browse</p>
              
              <input type="file" className="hidden" ref={fileInputRef} onChange={handleFileDrop} accept="image/*" />
              <button 
                onClick={() => fileInputRef.current.click()}
                className="w-full bg-white text-black font-semibold py-2.5 rounded-xl hover:bg-gray-200 transition-colors shadow-[0_0_15px_rgba(255,255,255,0.1)]"
              >
                Choose File
              </button>
              <p className="text-xs text-[#555555] mt-3">Supports JPG, PNG, GIF up to 10MB</p>
            </div>
          </div>

          {/* 2. Stencil Style */}
          <div className="bg-[#111111] p-5 rounded-2xl border border-[#222222] shadow-xl relative">
            <div className="absolute top-4 left-4 text-xs font-bold text-[#aaaaaa]">2</div>
            <div className="flex items-center gap-2 mb-4 ml-6">
              <h2 className="font-semibold text-md">Stencil Style</h2>
              <Info className="w-4 h-4 text-[#666666]" />
            </div>
            
            <div className="grid grid-cols-2 gap-3 mb-6">
              {styles.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setStyle(s.id)}
                  className={`text-left p-3 rounded-xl border transition-all ${style === s.id ? 'bg-[#1e293b] border-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.2)]' : 'bg-[#161616] border-[#222222] hover:border-[#444444]'}`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <div className="font-medium text-sm text-[#f0f0f0]">{s.label}</div>
                    {style === s.id && <CheckCircle className="w-3 h-3 text-blue-500 ml-auto" />}
                  </div>
                  <div className="text-[11px] text-[#777777] leading-tight">{s.desc}</div>
                </button>
              ))}
            </div>

            <div className="mt-4">
              <div className="flex justify-between text-sm mb-2 font-medium">
                <span>Strength Style</span>
                <span className="text-[#aaaaaa] font-mono text-xs">{strength.toFixed(2)}</span>
              </div>
              <input 
                type="range" 
                min="0" max="1" step="0.05"
                value={strength}
                onChange={(e) => setStrength(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-[#333333] rounded-lg appearance-none cursor-pointer accent-white"
              />
            </div>
          </div>

          {/* 3. Stencil Settings */}
          <div className="bg-[#111111] p-5 rounded-2xl border border-[#222222] shadow-xl relative">
            <div className="absolute top-4 left-4 text-xs font-bold text-[#aaaaaa]">3</div>
            <div className="ml-6 mb-5">
              <h2 className="font-semibold text-md">Stencil Settings</h2>
            </div>
            
            <div className="flex items-center justify-between mb-6 bg-[#161616] p-4 rounded-xl border border-[#222]">
              <div>
                <div className="text-sm font-medium">PNG Outline (No Background)</div>
                <div className="text-xs text-[#777777] mt-1">Lines only - for easy transfer</div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" className="sr-only peer" checked={linesOnly} onChange={(e) => setLinesOnly(e.target.checked)} />
                <div className="w-11 h-6 bg-[#333333] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-white shadow-inner"></div>
              </label>
            </div>

            <div className="bg-[#161616] p-4 rounded-xl border border-[#222]">
              <div className="text-sm font-medium mb-1">Stencil Line Color</div>
              <div className="text-xs text-[#777777] mb-3">Pick the line color.</div>
              <div className="flex gap-3">
                {colors.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setLineColor(c.id)}
                    className={`w-12 h-10 rounded-lg flex items-center justify-center border-2 transition-all ${lineColor === c.id ? 'border-[#666666] bg-[#222222]' : 'border-transparent bg-[#1a1a1a] hover:bg-[#222]'}`}
                  >
                    <div className="w-5 h-5 rounded-full shadow-inner ring-1 ring-white/10" style={{ backgroundColor: c.hex }}></div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Action Buttons */}
          <div className="bg-[#111111] p-5 rounded-2xl border border-[#222222] shadow-xl relative">
            <div className="absolute top-4 left-4 text-xs font-bold text-[#aaaaaa]">4</div>
            <div className="ml-6 flex flex-col gap-3">
              <button 
                onClick={processStencilLocally}
                disabled={!originalUrl || isProcessing}
                className="w-full bg-[#444444] hover:bg-[#555555] active:bg-[#666666] flex items-center justify-center gap-2 text-white font-semibold py-3 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessing ? <RefreshCcw className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
                {isProcessing ? "Processing..." : "Create Stencil"}
              </button>
              
              <button 
                onClick={() => {
                  setOriginalFile(null);
                  setOriginalUrl(null);
                  setProcessedUrl(null);
                  setStyle("classic");
                  setStrength(0.5);
                  setLineColor("black");
                  setLinesOnly(false);
                }}
                className="text-sm text-[#888888] hover:text-white font-medium py-2 transition-colors mt-1"
              >
                Reset
              </button>
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN - PREVIEW & DOWNLOAD */}
        <div className="flex-1 flex flex-col gap-4 min-w-0">
          
          <div className="bg-[#111111] p-5 rounded-2xl border border-[#222222] shadow-xl flex-1 flex flex-col min-h-[500px]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-lg flex items-center gap-2">
                Preview
                {isProcessing && <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full animate-pulse border border-blue-500/30">Processing...</span>}
              </h2>
              <div className="flex items-center gap-3 text-xs text-[#777]">
                <span className="flex items-center gap-1.5"><ImageIcon className="w-3.5 h-3.5"/> Original Opacity</span>
                <input type="range" className="w-24 accent-[#666]" disabled />
                <span>100%</span>
              </div>
            </div>

            <div className="flex-1 w-full relative bg-[#0a0a0a] rounded-xl border border-[#1a1a1a] shadow-inner overflow-hidden mb-4 p-2">
              {originalUrl ? (
                <div 
                  className="relative w-full h-full bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMCIgaGVpZ2h0PSIyMCI+PHBhdGggZD0iTTAgMGgxMHYxMEgwem0xMCAxMGgxMHYxMEgxMHoiIGZpbGw9IiMxMTEiIGZpbGwtcnVsZT0iZXZlbm9kZCIvPjwvc3ZnPg==')] rounded-lg overflow-hidden flex items-center justify-center cursor-ew-resize user-select-none"
                  onMouseDown={() => setIsDraggingSlider(true)}
                  onMouseUp={() => setIsDraggingSlider(false)}
                  onMouseLeave={() => setIsDraggingSlider(false)}
                  onTouchStart={() => setIsDraggingSlider(true)}
                  onTouchEnd={() => setIsDraggingSlider(false)}
                  onMouseMove={(e) => {
                    if (!isDraggingSlider) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const percent = ((e.clientX - rect.left) / rect.width) * 100;
                    setSliderPos(Math.min(100, Math.max(0, percent)));
                  }}
                  onTouchMove={(e) => {
                    if (!isDraggingSlider) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const percent = ((e.touches[0].clientX - rect.left) / rect.width) * 100;
                    setSliderPos(Math.min(100, Math.max(0, percent)));
                  }}
                >
                  <img src={processedUrl || originalUrl} className="absolute inset-0 w-full h-full object-contain pointer-events-none p-2" alt="Processed stencil" />
                  
                  <div 
                    className="absolute inset-0 overflow-hidden pointer-events-none"
                    style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                  >
                    <img src={originalUrl} className="absolute inset-0 w-full h-full object-contain pointer-events-none p-2" alt="Original image" />
                  </div>
                  
                  <div 
                    className="absolute top-0 bottom-0 w-[2px] bg-white opacity-80 pointer-events-none drop-shadow-lg z-10 hidden sm:block"
                    style={{ left: `calc(${sliderPos}%)` }}
                  >
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 bg-white rounded-full shadow-lg border border-gray-200 flex items-center justify-center">
                    </div>
                  </div>
                </div>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-[#555]">
                  <ImageIcon className="w-12 h-12 mb-3 opacity-20" />
                  <p>Upload an image to see preview</p>
                </div>
              )}
            </div>

            <div className="bg-[#161616] rounded-xl p-3 px-4 border border-[#222]">
              <span className="text-[#666] text-sm">Style: <span className="text-white font-medium">{styles.find(s=>s.id === style)?.label || '--'}</span></span>
            </div>
          </div>

          <div className="bg-[#111111] p-5 rounded-2xl border border-[#222222] shadow-xl">
            <h2 className="font-semibold text-md mb-4">Download</h2>
            <button 
              onClick={handleDownload}
              disabled={!processedUrl}
              className="w-full bg-[#cccccc] hover:bg-white text-black font-semibold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-20 disabled:cursor-not-allowed shadow-[0_0_15px_rgba(255,255,255,0.05)]"
            >
              <Download className="w-5 h-5" /> Download PNG
            </button>

            {processedUrl ? null : <div className="mt-4 text-center text-xs text-[#555]">Complete stencil processing to download</div>}
          </div>

        </div>
      </div>
      
      <div className="max-w-7xl mx-auto mt-12 pb-12">
        <h2 className="text-xl font-bold mb-8">Recent Work</h2>
        <div className="flex flex-col items-center justify-center text-[#555] py-12">
          <p>No recent work yet</p>
          <p className="text-sm mt-1">Your completed stencils will appear here</p>
        </div>
      </div>
    </div>
  );
}
