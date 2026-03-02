"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  UploadCloud,
  CheckCircle,
  Download,
  RefreshCcw,
  Info,
  Check,
  Image as ImageIcon,
  Sliders,
  Layers,
  MousePointer2,
} from "lucide-react";
import Script from "next/script";

export default function Home() {
  const [originalFile, setOriginalFile] = useState(null);
  const [originalUrl, setOriginalUrl] = useState(null);
  const [processedUrl, setProcessedUrl] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [cvLoaded, setCvLoaded] = useState(false);

  // Settings
  const [style, setStyle] = useState("classic");
  const [strength, setStrength] = useState(0.5); // 0 to 1
  const [shadowDetail, setShadowDetail] = useState(0.3); // 0 to 1
  const [linesOnly, setLinesOnly] = useState(false);
  const [lineColor, setLineColor] = useState("black");
  const [sliderPos, setSliderPos] = useState(50);
  const [isDraggingSlider, setIsDraggingSlider] = useState(false);

  const fileInputRef = useRef(null);
  const canvasRef = useRef(null);

  const styles = [
    {
      id: "basic",
      label: "Basic Outline",
      desc: "Even, technical lines for simple designs.",
    },
    {
      id: "clean-detailed",
      label: "Clean & Detailed",
      desc: "High fidelity fine-line mapping.",
    },
    {
      id: "classic",
      label: "Traditional Classic",
      desc: "Variegated line weights for bold styles.",
    },
    {
      id: "minimalist",
      label: "Fine Line",
      desc: "Ultra-thin delicate outlines for micro-tattoos.",
    },
    {
      id: "high-contrast",
      label: "High Contrast",
      desc: "Aggressive shadow & bold line separation.",
    },
  ];

  const colors = [
    { id: "black", hex: "#000000", rgb: [0, 0, 0] },
    { id: "blue", hex: "#3b82f6", rgb: [59, 130, 246] },
    { id: "red", hex: "#ef4444", rgb: [239, 68, 68] },
    { id: "green", hex: "#22c55e", rgb: [34, 197, 94] },
  ];

  const handleFileDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files[0] || e.target?.files[0];
    if (file && file.type.startsWith("image/")) {
      setOriginalFile(file);
      const url = URL.createObjectURL(file);
      setOriginalUrl(url);
      setProcessedUrl(null);
    }
  };

  const preventDefaults = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const processStencil = useCallback(async () => {
    if (!originalUrl || !window.cv || !cvLoaded) return;
    setIsProcessing(true);

    // Give UI a moment to show loading state
    setTimeout(() => {
      try {
        const cv = window.cv;
        const img = new window.Image();
        img.crossOrigin = "Anonymous";
        img.onload = () => {
          // Prepare source and destination mats
          const src = cv.imread(img);
          const gray = new cv.Mat();
          const blurred = new cv.Mat();
          const edges = new cv.Mat();
          const dst = new cv.Mat();

          // 1. Grayscale
          cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);

          // 2. Denoise / Smooth
          // Adaptive blur based on style
          const kSize = style === "minimalist" ? 3 : 5;
          cv.GaussianBlur(gray, blurred, new cv.Size(kSize, kSize), 0);

          // 3. Multi-path Stencil Generation
          if (style === "high-contrast") {
            // Adaptive threshold for bold shadows
            cv.adaptiveThreshold(
              blurred,
              edges,
              255,
              cv.ADAPTIVE_THRESH_GAUSSIAN_C,
              cv.THRESH_BINARY,
              11,
              2 + (1 - strength) * 10
            );
          } else if (style === "minimalist") {
            // Canny edge detection for fine lines
            cv.Canny(blurred, edges, 50, 150 * strength, 3);
            cv.bitwise_not(edges, edges); // Invert to black on white
          } else {
            // standard stencil logic: Adaptive thresholding is king for tattoo artists
            const blockSize = Math.max(
              3,
              Math.floor(21 * (1.1 - strength)) | 1
            );
            cv.adaptiveThreshold(
              blurred,
              edges,
              255,
              cv.ADAPTIVE_THRESH_GAUSSIAN_C,
              cv.THRESH_BINARY,
              blockSize,
              5 + (0.5 - shadowDetail) * 20
            );
          }

          // 4. Post-processing: Cleanup and Sharpen
          if (strength > 0.7) {
            const M = cv.Mat.ones(2, 2, cv.CV_8U);
            cv.erode(edges, edges, M);
            M.delete();
          }

          // 5. Final Color Mapping & Transparency handling
          const finalCanvas = document.createElement("canvas");
          finalCanvas.width = img.width;
          finalCanvas.height = img.height;
          const ctx = finalCanvas.getContext("2d");

          // Temporary canvas to get refined data
          const tmpCanvas = document.createElement("canvas");
          cv.imshow(tmpCanvas, edges);
          const imgData = tmpCanvas
            .getContext("2d")
            .getImageData(0, 0, tmpCanvas.width, tmpCanvas.height);
          const data = imgData.data;

          const selectedColor = colors.find((c) => c.id === lineColor).rgb;

          for (let i = 0; i < data.length; i += 4) {
            const brightness = data[i]; // Since it's binary B&W
            const isLine = brightness < 128;

            if (linesOnly) {
              if (isLine) {
                data[i] = selectedColor[0];
                data[i + 1] = selectedColor[1];
                data[i + 2] = selectedColor[2];
                data[i + 3] = 255;
              } else {
                data[i + 3] = 0;
              }
            } else {
              if (isLine) {
                data[i] = selectedColor[0];
                data[i + 1] = selectedColor[1];
                data[i + 2] = selectedColor[2];
              } else {
                data[i] = 255;
                data[i + 1] = 255;
                data[i + 2] = 255;
              }
              data[i + 3] = 255;
            }
          }

          ctx.putImageData(imgData, 0, 0);
          setProcessedUrl(finalCanvas.toDataURL("image/png"));

          // Cleanup CV Mats
          src.delete();
          gray.delete();
          blurred.delete();
          edges.delete();
          dst.delete();
          setIsProcessing(false);
        };
        img.src = originalUrl;
      } catch (err) {
        console.error("Stencil Error:", err);
        setIsProcessing(false);
      }
    }, 100);
  }, [
    originalUrl,
    style,
    strength,
    shadowDetail,
    linesOnly,
    lineColor,
    cvLoaded,
  ]);

  const handleDownload = () => {
    if (!processedUrl) return;
    const a = document.createElement("a");
    a.href = processedUrl;
    a.download = `professional_stencil_${style}_${new Date().getTime()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  useEffect(() => {
    if (originalUrl && cvLoaded) {
      processStencil();
    }
  }, [
    originalUrl,
    style,
    strength,
    shadowDetail,
    linesOnly,
    lineColor,
    cvLoaded,
  ]);

  return (
    <div className="min-h-screen bg-[#020202] text-[#fafafa] p-4 md:p-10 font-sans selection:bg-white selection:text-black">
      <Script
        src="https://cdn.jsdelivr.net/npm/@techstark/opencv-js@4.9.0-release.1/dist/opencv.js"
        strategy="afterInteractive"
        crossOrigin="anonymous"
        onLoad={() => {
          console.log("OpenCV.js loaded successfully");
          setCvLoaded(true);
        }}
        onError={(e) => {
          console.error("OpenCV.js failed to load", e);
        }}
      />

      <header className="max-w-7xl mx-auto mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/5 pb-8">
        <div>
          <h1 className="text-4xl md:text-5xl font-black tracking-tighter italic uppercase text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]">
            Stencil Maker
          </h1>
          <p className="text-white/40 text-sm mt-2 font-medium tracking-widest uppercase">
            BY EMIR MORGAN
          </p>
        </div>
        <div className="flex gap-4">
          <div
            className={`px-4 py-1.5 rounded-full border text-[10px] uppercase font-bold tracking-widest shadow-inner ${
              cvLoaded
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                : "bg-amber-500/10 border-amber-500/30 text-amber-400 animate-pulse"
            }`}
          >
            {cvLoaded ? "Stencil Engine: Ready" : "Initializing Engine..."}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-[420px_1fr] gap-10">
        {/* SETTINGS PANEL */}
        <section className="flex flex-col gap-6 animate-in slide-in-from-left duration-700">
          {/* 1. SOURCE */}
          <div className="bg-[#0a0a0a] ring-1 ring-white/10 p-6 rounded-[2rem] shadow-2xl relative overflow-hidden group">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center font-black italic text-xs">
                01
              </div>
              <h2 className="font-bold text-sm tracking-widest uppercase text-white/60">
                Source Image
              </h2>
            </div>

            <div
              className="border-2 border-dashed border-white/10 rounded-3xl p-8 flex flex-col items-center text-center hover:border-white/30 hover:bg-white/[0.02] transition-all cursor-pointer group/upload"
              onClick={() => fileInputRef.current.click()}
              onDragOver={preventDefaults}
              onDragEnter={preventDefaults}
              onDrop={handleFileDrop}
            >
              <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mb-4 ring-1 ring-white/10 group-hover/upload:scale-110 group-hover/upload:bg-white/10 transition-all duration-500 shadow-xl">
                {originalFile ? (
                  <ImageIcon className="text-white w-7 h-7" />
                ) : (
                  <UploadCloud className="text-white/40 w-7 h-7" />
                )}
              </div>
              <p className="text-xs font-bold tracking-tight text-white/80">
                {originalFile ? originalFile.name : "DRAP IMAGE OR BROWSE"}
              </p>
              <p className="text-[10px] text-white/30 mt-2 uppercase tracking-widest">
                Ultra High-Res Recommended
              </p>
              <input
                type="file"
                className="hidden"
                ref={fileInputRef}
                onChange={handleFileDrop}
                accept="image/*"
              />
            </div>
          </div>

          {/* 2. STYLE ARCHITECTURE */}
          <div className="bg-[#0a0a0a] ring-1 ring-white/10 p-6 rounded-[2rem] shadow-2xl relative">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center font-black italic text-xs">
                02
              </div>
              <h2 className="font-bold text-sm tracking-widest uppercase text-white/60">
                Style Architecture
              </h2>
            </div>

            <div className="space-y-2 mb-8">
              {styles.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setStyle(s.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all relative overflow-hidden group/btn ${
                    style === s.id
                      ? "bg-white border-white"
                      : "bg-[#111] border-white/5 hover:border-white/20"
                  }`}
                >
                  <div
                    className={`font-black text-xs uppercase tracking-tighter italic ${
                      style === s.id ? "text-black" : "text-white"
                    }`}
                  >
                    {s.label}
                  </div>
                  <div
                    className={`text-[10px] mt-1 font-medium leading-tight ${
                      style === s.id ? "text-black/60" : "text-white/40"
                    }`}
                  >
                    {s.desc}
                  </div>
                  {style === s.id && (
                    <Check className="absolute top-4 right-4 w-4 h-4 text-black" />
                  )}
                </button>
              ))}
            </div>

            <div className="space-y-6">
              <div className="space-y-3">
                <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-white/40">
                  <span className="flex items-center gap-2">
                    <Sliders className="w-3 h-3" /> Line Intensity
                  </span>
                  <span className="text-white">
                    {Math.round(strength * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={strength}
                  onChange={(e) => setStrength(parseFloat(e.target.value))}
                  className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-white"
                />
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-white/40">
                  <span className="flex items-center gap-2">
                    <Layers className="w-3 h-3" /> Shadow Depth
                  </span>
                  <span className="text-white">
                    {Math.round(shadowDetail * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={shadowDetail}
                  onChange={(e) => setShadowDetail(parseFloat(e.target.value))}
                  className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-white"
                />
              </div>
            </div>
          </div>

          {/* 3. PRECISION SETTINGS */}
          <div className="bg-[#0a0a0a] ring-1 ring-white/10 p-6 rounded-[2rem] shadow-2xl relative">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center font-black italic text-xs">
                03
              </div>
              <h2 className="font-bold text-sm tracking-widest uppercase text-white/60">
                Precision Config
              </h2>
            </div>

            <div
              className="flex items-center justify-between p-4 rounded-2xl bg-[#111] border border-white/5 mb-6 group/check cursor-pointer"
              onClick={() => setLinesOnly(!linesOnly)}
            >
              <div>
                <div className="text-[10px] font-black uppercase tracking-tighter italic text-white">
                  Extract Outlines Only
                </div>
                <div className="text-[9px] text-white/30 uppercase mt-0.5">
                  Transparent background export
                </div>
              </div>
              <div
                className={`w-10 h-5 rounded-full transition-all relative ${
                  linesOnly ? "bg-white" : "bg-white/10"
                }`}
              >
                <div
                  className={`absolute top-1 w-3 h-3 rounded-full transition-all ${
                    linesOnly ? "left-6 bg-black" : "left-1 bg-white/40"
                  }`}
                ></div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#111] border border-white/5">
              <div className="text-[10px] font-black uppercase tracking-tighter italic text-white mb-4">
                Stencil Ink Color
              </div>
              <div className="flex gap-4">
                {colors.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setLineColor(c.id)}
                    className={`flex-1 aspect-[4/3] rounded-xl flex items-center justify-center transition-all ${
                      lineColor === c.id
                        ? "ring-2 ring-white ring-offset-4 ring-offset-[#0a0a0a]"
                        : "opacity-40 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* 4. ACTIONS */}
          <div className="bg-[#0a0a0a] ring-1 ring-white/10 p-4 rounded-[2rem] flex flex-col gap-3">
            <button
              onClick={processStencil}
              disabled={!originalUrl || isProcessing || !cvLoaded}
              className="w-full bg-white hover:bg-white/90 active:scale-[0.98] transition-all text-black font-black uppercase italic tracking-tighter py-5 rounded-[1.5rem] flex items-center justify-center gap-3 disabled:opacity-20 disabled:cursor-not-allowed group"
            >
              {isProcessing ? (
                <RefreshCcw className="w-5 h-5 animate-spin" />
              ) : (
                <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse group-hover:bg-black transition-colors" />
              )}
              {isProcessing ? "Recalculating..." : "Execute Stencil"}
            </button>
            <button
              onClick={() => {
                setOriginalFile(null);
                setOriginalUrl(null);
                setProcessedUrl(null);
                setStyle("classic");
                setStrength(0.5);
                setShadowDetail(0.3);
                setLineColor("black");
                setLinesOnly(false);
              }}
              className="py-3 text-[10px] font-black uppercase tracking-[0.2em] text-white/20 hover:text-white transition-colors"
            >
              Master Reset
            </button>
          </div>
        </section>

        {/* PREVIEW ENGINE */}
        <section className="flex flex-col gap-6 animate-in fade-in duration-1000">
          <div className="bg-[#0a0a0a] ring-1 ring-white/10 p-8 rounded-[3rem] shadow-2xl flex-1 flex flex-col min-h-[600px] relative overflow-hidden">
            {/* Visual Flair */}
            <div className="absolute -top-24 -right-24 w-64 h-64 bg-white/5 rounded-full blur-[100px] pointer-events-none"></div>

            <div className="flex items-center justify-between mb-8 z-10">
              <h2 className="font-black text-xl italic uppercase flex items-center gap-3">
                <span className="text-white/20">/</span> Preview Engine
                {isProcessing && (
                  <span className="ml-4 text-[10px] bg-white text-black px-3 py-1 rounded-full animate-pulse border-none font-bold tracking-widest uppercase">
                    Processing
                  </span>
                )}
              </h2>
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2 text-[10px] font-bold text-white/30 tracking-[0.2em] uppercase">
                  <MousePointer2 className="w-3 h-3" /> Drag to compare
                </div>
              </div>
            </div>

            <div className="flex-1 w-full relative bg-[#050505] rounded-[2.5rem] border border-white/5 shadow-inner overflow-hidden mb-8 grid place-items-center p-4">
              {originalUrl ? (
                <div
                  className="relative w-full h-full max-h-[700px] aspect-auto bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMCIgaGVpZ2h0PSIyMCI+PHBhdGggZD0iTTAgMGgxMHYxMEgwem0xMCAxMGgxMHYxMEgxMHoiIGZpbGw9IiMxYTFhMWEiIGZpbGwtcnVsZT0iZXZlbm9kZCIvPjwvc3ZnPg==')] rounded-[2rem] overflow-hidden flex items-center justify-center cursor-ew-resize user-select-none shadow-[0_30px_60px_-15px_rgba(0,0,0,0.5)] border border-white/5"
                  onMouseDown={() => setIsDraggingSlider(true)}
                  onMouseUp={() => setIsDraggingSlider(false)}
                  onMouseLeave={() => setIsDraggingSlider(false)}
                  onTouchStart={() => setIsDraggingSlider(true)}
                  onTouchEnd={() => setIsDraggingSlider(false)}
                  onMouseMove={(e) => {
                    if (!isDraggingSlider) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const percent =
                      ((e.clientX - rect.left) / rect.width) * 100;
                    setSliderPos(Math.min(100, Math.max(0, percent)));
                  }}
                  onTouchMove={(e) => {
                    if (!isDraggingSlider) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const percent =
                      ((e.touches[0].clientX - rect.left) / rect.width) * 100;
                    setSliderPos(Math.min(100, Math.max(0, percent)));
                  }}
                >
                  <img
                    src={processedUrl || originalUrl}
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none p-4"
                    alt="Stencil Result"
                  />

                  <div
                    className="absolute inset-0 overflow-hidden pointer-events-none"
                    style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                  >
                    <img
                      src={originalUrl}
                      className="absolute inset-0 w-full h-full object-contain pointer-events-none p-4"
                      alt="Original"
                    />
                  </div>

                  {/* Slider Control Handle */}
                  <div
                    className="absolute top-0 bottom-0 w-[1px] bg-white/40 pointer-events-none z-10"
                    style={{ left: `calc(${sliderPos}%)` }}
                  >
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 bg-black border border-white/20 rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(0,0,0,0.8)] backdrop-blur-md group">
                      <div className="flex gap-0.5">
                        <div className="w-[1px] h-3 bg-white/40 group-hover:bg-white transition-colors"></div>
                        <div className="w-[1px] h-3 bg-white/40 group-hover:bg-white transition-colors"></div>
                        <div className="w-[1px] h-3 bg-white/40 group-hover:bg-white transition-colors"></div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-white/10 group">
                  <ImageIcon className="w-20 h-20 mb-6 opacity-5 bg-white/5 p-4 rounded-3xl group-hover:scale-110 transition-transform duration-1000" />
                  <p className="font-black italic uppercase tracking-[0.3em] text-[10px]">
                    Awaiting Master Asset
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-col md:flex-row items-center gap-6">
              <div className="flex-1 bg-[#111] border border-white/5 rounded-2xl p-4 flex items-center justify-between w-full">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                    <CheckCircle className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div>
                    <div className="text-[10px] font-black uppercase italic text-white/80 tracking-widest">
                      Processing Finalized
                    </div>
                    <div className="text-[9px] text-white/30 uppercase mt-0.5">
                      High Fidelity 300DPI Output
                    </div>
                  </div>
                </div>
                <div className="text-[10px] font-mono text-white/40 bg-white/5 px-2 py-1 rounded">
                  {styles.find((s) => s.id === style)?.label}
                </div>
              </div>

              <button
                onClick={handleDownload}
                disabled={!processedUrl}
                className="px-10 py-4 bg-white hover:bg-white/90 text-black font-black uppercase italic tracking-tighter rounded-2xl flex items-center justify-center gap-3 active:scale-95 transition-all shadow-[0_20px_40px_-10px_rgba(255,255,255,0.2)] disabled:opacity-5 disabled:grayscale"
              >
                <Download className="w-5 h-5 font-bold" /> Download Master PNG
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
