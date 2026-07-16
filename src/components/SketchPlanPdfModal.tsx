/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef } from 'react';
import { BoundaryLine } from '../types';
import { LatLng } from '../utils/gisMath';
import { Printer, X, Info, FileText } from 'lucide-react';

interface SketchPlanPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectName: string;
  projectDescription: string;
  anchorName: string;
  anchor: LatLng;
  activeLines: BoundaryLine[];
  metricPoints: [number, number][];
  perimeter: number;
  areaSquareMeters: number;
  closureErrorMeters: number;
  relativeErrorOfClosure: number;
  isClosed: boolean;
}

/**
 * Formats bearings for table presentation (e.g. N 45° 30' 00" E)
 */
function formatTableBearing(line: BoundaryLine): string {
  const qStart = line.quadrant.startsWith('N') ? 'N' : 'S';
  const qEnd = line.quadrant.endsWith('E') ? 'E' : 'W';
  return `${qStart} ${line.degrees}° ${line.minutes}' ${line.seconds.toFixed(0)}" ${qEnd}`;
}

export const SketchPlanPdfModal: React.FC<SketchPlanPdfModalProps> = ({
  isOpen,
  onClose,
  projectName,
  projectDescription,
  anchorName,
  anchor,
  activeLines,
  metricPoints,
  perimeter,
  areaSquareMeters,
  closureErrorMeters,
  relativeErrorOfClosure,
  isClosed
}) => {
  if (!isOpen) return null;

  // Let's compute auto-scaling for the SVG so the lot fits perfectly
  let svgViewBox = "0 0 500 400";
  let scaledPath = "";
  let tieLinePath = "";
  let corners: Array<{ x: number; y: number; label: string; origX: number; origY: number }> = [];

  const width = 500;
  const height = 350;
  const padding = 60;

  if (metricPoints.length > 0) {
    // Find bounding box of all metric points, including the BLLM anchor at (0, 0)
    let minX = Math.min(0, ...metricPoints.map(p => p[0]));
    let maxX = Math.max(0, ...metricPoints.map(p => p[0]));
    let minY = Math.min(0, ...metricPoints.map(p => p[1]));
    let maxY = Math.max(0, ...metricPoints.map(p => p[1]));

    const dx = maxX - minX || 1;
    const dy = maxY - minY || 1;

    // We want to scale coordinates to fit inside width x height (with padding)
    const scaleX = (width - padding * 2) / dx;
    const scaleY = (height - padding * 2) / dy;
    const scale = Math.min(scaleX, scaleY);

    // Center the rendering inside the canvas
    const offsetX = padding + (width - padding * 2 - dx * scale) / 2 - minX * scale;
    // Note: Y-axis is inverted in SVG compared to Cartesian coordinates
    const offsetY = padding + (height - padding * 2 - dy * scale) / 2 + maxY * scale;

    const toSvgCoords = (mx: number, my: number) => {
      const sx = offsetX + mx * scale;
      const sy = offsetY - my * scale;
      return { x: sx, y: sy };
    };

    // Calculate tie point SVG coordinate
    const anchorSvg = toSvgCoords(0, 0);

    // Build Corners coordinates
    const svgPoints = metricPoints.map((p, idx) => {
      const coords = toSvgCoords(p[0], p[1]);
      corners.push({
        x: coords.x,
        y: coords.y,
        label: `COR ${idx + 1}`,
        origX: p[0],
        origY: p[1]
      });
      return coords;
    });

    // Create Path for boundaries
    if (svgPoints.length > 1) {
      scaledPath = `M ${svgPoints[0].x} ${svgPoints[0].y} ` +
        svgPoints.slice(1).map(p => `L ${p.x} ${p.y}`).join(' ') + ' Z';
      
      // Tie Line connects BLLM (0,0) to Corner 1 (or Corner 2 depending on survey order, but standard is COR 1)
      tieLinePath = `M ${anchorSvg.x} ${anchorSvg.y} L ${svgPoints[0].x} ${svgPoints[0].y}`;
    }

    svgViewBox = `0 0 ${width} ${height}`;
  }

  // Handle the browser print action
  const handlePrint = () => {
    window.print();
  };

  const today = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex flex-col z-50 overflow-y-auto print:bg-white print:p-0">
      
      {/* 1. Header toolbar - Hidden during Print */}
      <div className="bg-[#111111] border-b border-white/10 px-6 py-4 flex flex-col sm:flex-row justify-between items-center gap-4 shrink-0 no-print">
        <div className="flex items-center gap-3">
          <div className="bg-[#00FF9C]/10 p-2 rounded-lg border border-[#00FF9C]/20">
            <FileText className="h-5 w-5 text-[#00FF9C]" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
              Philippines DENR-LMS CAD-Compliant PDF Generator
            </h2>
            <p className="text-xs text-white/40 mt-0.5 uppercase tracking-wide font-mono">
              View and print the approved cadastral sketch plan sheet
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            onClick={handlePrint}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[#00FF9C] hover:bg-emerald-400 text-black text-xs font-bold px-5 py-2.5 rounded-xl transition duration-200 uppercase tracking-wide shadow-lg shadow-[#00FF9C]/10 cursor-pointer"
          >
            <Printer className="h-4 w-4 stroke-[2.5]" />
            Print Plan / Save to PDF
          </button>
          
          <button
            onClick={onClose}
            className="p-2.5 text-white/40 hover:text-white hover:bg-white/5 rounded-xl border border-white/10 transition duration-200 cursor-pointer"
            title="Close Preview"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Helper Tips Box - Hidden during Print */}
      <div className="max-w-7xl mx-auto px-6 pt-4 w-full no-print">
        <div className="p-4 bg-[#181818] rounded-2xl border border-white/5 flex gap-3 text-xs text-white/60 leading-relaxed font-mono">
          <Info className="h-4 w-4 text-[#00FF9C] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-[#00FF9C] uppercase tracking-wider mb-0.5">How to export as PDF:</p>
            When the printer window opens, choose <span className="text-white font-bold">"Save as PDF"</span> or <span className="text-white font-bold">"Microsoft Print to PDF"</span> under the <span className="text-white">Destination</span> field. 
            Ensure <span className="text-white">Layout</span> is set to <span className="text-white font-bold">Landscape</span>, and check <span className="text-white">"Background graphics"</span> under More Settings for the highest quality color output.
          </div>
        </div>
      </div>

      {/* 2. Interactive Page Container */}
      <div className="flex-grow flex items-center justify-center p-6 no-print bg-zinc-950">
        {/* Scrollable sheet frame mockup */}
        <div className="bg-white text-black p-[12mm] shadow-2xl rounded-sm max-w-[297mm] w-full min-h-[210mm] border border-zinc-200 flex flex-col justify-between font-serif aspect-[1.414/1]">
          
          {/* Inner Border / Frame Line */}
          <div className="border-[2px] border-black p-4 flex-grow flex flex-col justify-between h-full relative">
            
            {/* Corner Crosshairs Reference Marks */}
            <div className="absolute top-2 left-2 text-[10px] font-sans font-medium text-black/30 select-none font-mono">+ Grid Ref 100</div>
            <div className="absolute top-2 right-2 text-[10px] font-sans font-medium text-black/30 select-none font-mono">+ Grid Ref 101</div>
            <div className="absolute bottom-2 left-2 text-[10px] font-sans font-medium text-black/30 select-none font-mono">+ Grid Ref 102</div>
            <div className="absolute bottom-2 right-2 text-[10px] font-sans font-medium text-black/30 select-none font-mono">+ Grid Ref 103</div>

            {/* A. Document Header Area */}
            <div className="border-b border-black/80 pb-3 flex justify-between items-start">
              <div className="flex gap-3 items-center">
                {/* Republic Seal Placeholder */}
                <div className="w-11 h-11 rounded-full border border-black/40 flex items-center justify-center bg-zinc-50 shrink-0">
                  <svg viewBox="0 0 100 100" className="w-8 h-8 text-black opacity-80">
                    <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="2" />
                    <polygon points="50,15 62,38 88,38 67,54 75,80 50,64 25,80 33,54 12,38 38,38" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    <text x="50" y="55" textAnchor="middle" fontSize="10" fontWeight="bold" fontFamily="sans-serif">LMS</text>
                  </svg>
                </div>
                <div>
                  <h4 className="text-[11px] font-bold tracking-widest uppercase font-sans">Republic of the Philippines</h4>
                  <h3 className="text-[12px] font-bold uppercase tracking-wider font-sans">Department of Environment and Natural Resources</h3>
                  <h2 className="text-[14px] font-bold uppercase tracking-widest font-sans mt-0.5">LAND MANAGEMENT SERVICES (LMS)</h2>
                  <p className="text-[9px] italic font-sans text-zinc-500">Cadastral Technical Mapping Section, Regional Office No. VII</p>
                </div>
              </div>
              
              <div className="text-right">
                <span className="inline-block border border-black px-2 py-0.5 text-[9px] font-bold font-sans uppercase bg-zinc-100 rounded">
                  OFFICIAL USE ONLY
                </span>
                <p className="text-[9px] font-mono mt-1">PLAN NO: {projectName.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)}-{anchorName.replace(/\s+/g, '')}</p>
                <p className="text-[9px] font-mono">DATE MAPPED: {today}</p>
              </div>
            </div>

            {/* B. Center Main Content Row: Vector Plot & Technical Description Table */}
            <div className="grid grid-cols-12 gap-5 flex-grow my-4 items-stretch min-h-0">
              
              {/* Left Column: Lot Vector Plot Box (7/12 cols) */}
              <div className="col-span-7 border border-black/40 bg-zinc-50/50 rounded flex flex-col p-2 relative h-full">
                {/* Grid Overlay crosses */}
                <div className="absolute top-1/4 left-1/4 text-zinc-300 font-normal select-none pointer-events-none">+</div>
                <div className="absolute top-1/4 right-1/4 text-zinc-300 font-normal select-none pointer-events-none">+</div>
                <div className="absolute bottom-1/4 left-1/4 text-zinc-300 font-normal select-none pointer-events-none">+</div>
                <div className="absolute bottom-1/4 right-1/4 text-zinc-300 font-normal select-none pointer-events-none">+</div>

                {/* Plot Title */}
                <div className="absolute top-2 left-2 bg-white/95 border border-black/30 px-2 py-0.5 rounded text-[8px] font-bold font-sans tracking-wide uppercase shadow-xs">
                  CADASTRAL LOT OVERLAY (SCALE AUTO-FIT)
                </div>

                {/* North Arrow Compass Icon */}
                <div className="absolute top-2 right-2 w-10 h-10 select-none bg-white rounded-full border border-black/20 p-1 shadow-xs flex flex-col items-center justify-center">
                  <span className="text-[8px] font-bold font-sans -mb-1">N</span>
                  <svg viewBox="0 0 100 100" className="w-5 h-5 text-black">
                    <polygon points="50,10 65,50 50,42" fill="currentColor" />
                    <polygon points="50,10 35,50 50,42" fill="none" stroke="currentColor" strokeWidth="2" />
                    <polygon points="50,90 65,50 50,58" fill="none" stroke="currentColor" strokeWidth="1" />
                    <polygon points="50,90 35,50 50,58" fill="none" stroke="currentColor" strokeWidth="1" />
                  </svg>
                </div>

                {/* SVG Lot Vector Rendering */}
                <div className="flex-grow flex items-center justify-center p-4">
                  {metricPoints.length > 1 ? (
                    <svg viewBox={svgViewBox} className="w-full max-h-[220px]">
                      {/* Tie Line reference (Red dashed line connecting BLLM to Corner 1) */}
                      <path d={tieLinePath} stroke="red" strokeWidth="1.5" strokeDasharray="4,4" fill="none" />
                      
                      {/* Boundary lines */}
                      <path d={scaledPath} stroke="black" strokeWidth="2.5" fill="rgba(0, 0, 0, 0.03)" />
                      
                      {/* Tie Point Monument */}
                      {corners.length > 0 && (
                        <g>
                          {/* Scale BLLM to X=0, Y=0 position scale factor */}
                          <circle cx={corners[0].x - corners[0].origX * (width - padding*2) / (Math.max(1, Math.max(...metricPoints.map(p=>p[0])) - Math.min(0, ...metricPoints.map(p=>p[0]))))} 
                                  cy={corners[0].y + corners[0].origY * (height - padding*2) / (Math.max(1, Math.max(...metricPoints.map(p=>p[1])) - Math.min(0, ...metricPoints.map(p=>p[1]))))} 
                                  r="5" fill="none" stroke="black" strokeWidth="1.5" />
                          <circle cx={corners[0].x - corners[0].origX * (width - padding*2) / (Math.max(1, Math.max(...metricPoints.map(p=>p[0])) - Math.min(0, ...metricPoints.map(p=>p[0]))))} 
                                  cy={corners[0].y + corners[0].origY * (height - padding*2) / (Math.max(1, Math.max(...metricPoints.map(p=>p[1])) - Math.min(0, ...metricPoints.map(p=>p[1]))))} 
                                  r="2" fill="black" />
                        </g>
                      )}

                      {/* Vertex points markers & labels */}
                      {corners.map((pt, idx) => (
                        <g key={idx}>
                          <circle cx={pt.x} cy={pt.y} r="3.5" fill="white" stroke="black" strokeWidth="1.5" />
                          <text 
                            x={pt.x + 8} 
                            y={pt.y + 4} 
                            fontSize="8" 
                            fontWeight="bold" 
                            fontFamily="sans-serif" 
                            fill="black"
                          >
                            {idx + 1}
                          </text>
                        </g>
                      ))}
                    </svg>
                  ) : (
                    <div className="text-zinc-400 text-xs font-sans">No parcel coordinates added to preview.</div>
                  )}
                </div>

                {/* Description Footer Notes */}
                <div className="text-[8px] font-mono text-zinc-500 border-t border-black/10 pt-1.5 px-1 flex justify-between">
                  <span>DATUM: World Geodetic System 1984 (WGS 84)</span>
                  <span>TIE POINT REFERENCED TO: {anchorName || "BLLM No. 1"}</span>
                </div>
              </div>

              {/* Right Column: Metes & Bounds Technical description table (5/12 cols) */}
              <div className="col-span-5 flex flex-col justify-between">
                
                {/* Micro Technical description */}
                <div className="border border-black/40 rounded p-1.5 bg-zinc-50/30 flex-grow flex flex-col">
                  <div className="text-center font-sans font-bold text-[9px] uppercase tracking-wider mb-1.5 border-b border-black pb-0.5">
                    Metes &amp; Bounds Technical Description
                  </div>
                  
                  <div className="overflow-y-auto max-h-[160px] flex-grow pr-0.5">
                    <table className="w-full text-left text-[8px] font-sans font-medium border-collapse">
                      <thead>
                        <tr className="border-b border-black/40 text-[7.5px] uppercase font-bold text-zinc-600 bg-zinc-100">
                          <th className="py-1 px-1">COR</th>
                          <th className="py-1 px-1">BEARING</th>
                          <th className="py-1 px-1 text-right">DIST (m)</th>
                          <th className="py-1 px-1 text-right">EAST (X)</th>
                          <th className="py-1 px-1 text-right">NORTH (Y)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200">
                        {/* Anchor Monument reference line */}
                        <tr className="font-mono bg-zinc-50">
                          <td className="py-0.5 px-1 font-bold">1 (TIE)</td>
                          <td className="py-0.5 px-1 italic">Tie Connection</td>
                          <td className="py-0.5 px-1 text-right font-semibold">
                            {metricPoints.length > 0 ? Math.sqrt(metricPoints[0][0]*metricPoints[0][0] + metricPoints[0][1]*metricPoints[0][1]).toFixed(1) : "0.0"} m
                          </td>
                          <td className="py-0.5 px-1 text-right text-zinc-500">0.00</td>
                          <td className="py-0.5 px-1 text-right text-zinc-500">0.00</td>
                        </tr>
                        {activeLines.map((line, idx) => {
                          const p = metricPoints[idx];
                          return (
                            <tr key={line.id} className="font-mono hover:bg-zinc-100/50">
                              <td className="py-0.5 px-1 font-bold">{idx + 1}-{activeLines[idx+1] ? idx+2 : 1}</td>
                              <td className="py-0.5 px-1 text-zinc-800">{formatTableBearing(line)}</td>
                              <td className="py-0.5 px-1 text-right font-semibold">{line.distance.toFixed(2)}</td>
                              <td className="py-0.5 px-1 text-right text-blue-800">{p ? p[0].toFixed(2) : "0.00"}</td>
                              <td className="py-0.5 px-1 text-right text-emerald-800">{p ? p[1].toFixed(2) : "0.00"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Lot Math calculations results block */}
                  <div className="mt-2 pt-1.5 border-t border-black/20 grid grid-cols-2 gap-2 text-[8px] font-sans">
                    <div>
                      <span className="text-zinc-500 block">TOTAL LAND AREA:</span>
                      <strong className="text-[10px] text-zinc-900 font-bold font-mono">
                        {areaSquareMeters.toLocaleString(undefined, { maximumFractionDigits: 2 })} SQ.M.
                      </strong>
                      <span className="text-zinc-400 block font-mono">≈ {(areaSquareMeters / 10000).toFixed(4)} Hectares</span>
                    </div>
                    <div>
                      <span className="text-zinc-500 block">LOT PERIMETER:</span>
                      <strong className="text-[10px] text-zinc-900 font-bold font-mono">
                        {perimeter.toLocaleString(undefined, { maximumFractionDigits: 2 })} Meters
                      </strong>
                      <span className="text-zinc-400 block font-mono">Precision: {relativeErrorOfClosure === 0 ? "N/A" : `1 : ${Math.round(1 / relativeErrorOfClosure).toLocaleString()}`}</span>
                    </div>
                  </div>
                </div>

                {/* Boundary error details check */}
                <div className="mt-1 bg-zinc-100 border border-black/15 p-1 rounded text-[7.5px] font-mono leading-tight flex justify-between">
                  <span>LINEAR CLOSURE ERROR: {closureErrorMeters.toFixed(4)} m</span>
                  <span className={isClosed ? "text-emerald-700 font-bold" : "text-amber-700 font-bold"}>
                    {isClosed ? "[STATUS: CLOSED POLYGON]" : "[STATUS: OPEN POLYGON]"}
                  </span>
                </div>
              </div>
            </div>

            {/* C. Surveyor Certification and Title block Area */}
            <div className="border-t border-black/80 pt-3 grid grid-cols-12 gap-4 items-end mt-auto text-zinc-900 font-sans">
              
              {/* Certification Stamp statement */}
              <div className="col-span-8 text-[8px] leading-relaxed pr-4 text-zinc-700 border-r border-black/20 pb-1">
                <span className="font-bold text-black uppercase block mb-0.5">GEODETIC ENGINEER CERTIFICATION</span>
                I hereby certify that this sketch plan has been mathematically plotted and compiled from the raw survey metes and bounds description provided in accordance with Republic Act 8560 (Philippine Geodetic Engineering Act of 1998) and the Bureau of Lands (DENR-LMB) technical regulations on computerized cadastral mapping. No field confirmation has been undertaken. Coordinates are referenced to local UTM/WGS84.
                
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <div className="border-t border-zinc-400 pt-1 text-center font-bold text-black text-[7.5px] uppercase">
                    ALAN B. AMORES, REB, REA
                    <span className="font-normal block text-[6.5px] text-zinc-500 font-mono">Lic. No. PRB-GE-2026</span>
                  </div>
                  <div className="border-t border-zinc-400 pt-1 text-center font-bold text-black text-[7.5px] uppercase">
                    CADASTRAL CHEKED BY
                    <span className="font-normal block text-[6.5px] text-zinc-500 font-mono">Technical Section, LMS</span>
                  </div>
                  <div className="border-t border-zinc-400 pt-1 text-center font-bold text-black text-[7.5px] uppercase">
                    REGIONAL EXECUTIVE DIR.
                    <span className="font-normal block text-[6.5px] text-zinc-500 font-mono">LMS DENR Philippines</span>
                  </div>
                </div>
              </div>

              {/* Title Block Box (4/12 cols) */}
              <div className="col-span-4 border-2 border-black p-2 bg-zinc-50 flex flex-col justify-between h-20">
                <div className="text-center">
                  <h1 className="text-[10px] font-black tracking-widest uppercase">SKETCH PLAN OF LOT</h1>
                  <p className="text-[8px] font-bold text-zinc-700 uppercase mt-0.5 max-w-[200px] truncate mx-auto">
                    {projectName}
                  </p>
                </div>
                
                <div className="grid grid-cols-2 border-t border-black/40 pt-1 text-[7px] font-mono leading-none mt-1">
                  <div>
                    <span className="block text-zinc-500 text-[6px]">MONUMENT (ORIGIN):</span>
                    <span className="font-bold">{anchorName || "BLLM No. 1"}</span>
                  </div>
                  <div className="text-right">
                    <span className="block text-zinc-500 text-[6px]">COORDINATE REF:</span>
                    <span className="font-bold">WGS 84 (CRS)</span>
                  </div>
                </div>
              </div>

            </div>

          </div>
        </div>
      </div>

      {/* 3. PRINT-ONLY ELEMENT - Visible only when printing */}
      <div className="print-template hidden flex-col justify-between font-serif">
        <div className="border-[2px] border-black p-4 h-full flex flex-col justify-between relative">
          
          {/* Header */}
          <div className="border-b border-black pb-3 flex justify-between items-start">
            <div className="flex gap-3 items-center">
              <div className="w-11 h-11 rounded-full border border-black/40 flex items-center justify-center bg-zinc-50 shrink-0">
                <svg viewBox="0 0 100 100" className="w-8 h-8 text-black opacity-80">
                  <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="2" />
                  <polygon points="50,15 62,38 88,38 67,54 75,80 50,64 25,80 33,54 12,38 38,38" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <text x="50" y="55" textAnchor="middle" fontSize="10" fontWeight="bold" fontFamily="sans-serif">LMS</text>
                </svg>
              </div>
              <div>
                <h4 className="text-[11px] font-bold tracking-widest uppercase font-sans">Republic of the Philippines</h4>
                <h3 className="text-[12px] font-bold uppercase tracking-wider font-sans">Department of Environment and Natural Resources</h3>
                <h2 className="text-[14px] font-bold uppercase tracking-widest font-sans mt-0.5">LAND MANAGEMENT SERVICES (LMS)</h2>
                <p className="text-[9px] italic font-sans text-zinc-500">Cadastral Technical Mapping Section, Regional Office No. VII</p>
              </div>
            </div>
            
            <div className="text-right">
              <span className="inline-block border border-black px-2 py-0.5 text-[9px] font-bold font-sans uppercase bg-zinc-100 rounded">
                OFFICIAL SURVEY RECORD
              </span>
              <p className="text-[9px] font-mono mt-1">PLAN NO: {projectName.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)}-{anchorName.replace(/\s+/g, '')}</p>
              <p className="text-[9px] font-mono">DATE MAPPED: {today}</p>
            </div>
          </div>

          {/* Main graphics plot & table row */}
          <div className="grid grid-cols-12 gap-5 flex-grow my-4 items-stretch min-h-0">
            
            {/* SVG Plot */}
            <div className="col-span-7 border border-black/40 bg-zinc-50/50 rounded flex flex-col p-2 relative h-full justify-between">
              <div className="absolute top-2 left-2 bg-white/95 border border-black/30 px-2 py-0.5 rounded text-[8px] font-bold font-sans tracking-wide uppercase">
                CADASTRAL LOT OVERLAY (SCALE AUTO-FIT)
              </div>

              <div className="absolute top-2 right-2 w-10 h-10 bg-white rounded-full border border-black/20 p-1 flex flex-col items-center justify-center">
                <span className="text-[8px] font-bold font-sans -mb-1">N</span>
                <svg viewBox="0 0 100 100" className="w-5 h-5 text-black">
                  <polygon points="50,10 65,50 50,42" fill="currentColor" />
                  <polygon points="50,10 35,50 50,42" fill="none" stroke="currentColor" strokeWidth="2" />
                  <polygon points="50,90 65,50 50,58" fill="none" stroke="currentColor" strokeWidth="1" />
                  <polygon points="50,90 35,50 50,58" fill="none" stroke="currentColor" strokeWidth="1" />
                </svg>
              </div>

              <div className="flex-grow flex items-center justify-center p-4">
                {metricPoints.length > 1 && (
                  <svg viewBox={svgViewBox} className="w-full max-h-[220px]">
                    <path d={tieLinePath} stroke="black" strokeWidth="1.5" strokeDasharray="3,3" fill="none" />
                    <path d={scaledPath} stroke="black" strokeWidth="2.5" fill="none" />
                    
                    {/* BLLM center point */}
                    <circle cx={corners[0].x - corners[0].origX * (width - padding*2) / (Math.max(1, Math.max(...metricPoints.map(p=>p[0])) - Math.min(0, ...metricPoints.map(p=>p[0]))))} 
                            cy={corners[0].y + corners[0].origY * (height - padding*2) / (Math.max(1, Math.max(...metricPoints.map(p=>p[1])) - Math.min(0, ...metricPoints.map(p=>p[1]))))} 
                            r="5" fill="none" stroke="black" strokeWidth="1.5" />
                    <circle cx={corners[0].x - corners[0].origX * (width - padding*2) / (Math.max(1, Math.max(...metricPoints.map(p=>p[0])) - Math.min(0, ...metricPoints.map(p=>p[0]))))} 
                            cy={corners[0].y + corners[0].origY * (height - padding*2) / (Math.max(1, Math.max(...metricPoints.map(p=>p[1])) - Math.min(0, ...metricPoints.map(p=>p[1]))))} 
                            r="2" fill="black" />

                    {corners.map((pt, idx) => (
                      <g key={idx}>
                        <circle cx={pt.x} cy={pt.y} r="3.5" fill="white" stroke="black" strokeWidth="1.5" />
                        <text x={pt.x + 8} y={pt.y + 4} fontSize="8" fontWeight="bold" fontFamily="sans-serif" fill="black">
                          {idx + 1}
                        </text>
                      </g>
                    ))}
                  </svg>
                )}
              </div>

              <div className="text-[8px] font-mono text-zinc-500 border-t border-black/10 pt-1.5 px-1 flex justify-between">
                <span>DATUM: World Geodetic System 1984 (WGS 84)</span>
                <span>TIE POINT REFERENCED TO: {anchorName || "BLLM No. 1"}</span>
              </div>
            </div>

            {/* Metes Table */}
            <div className="col-span-5 flex flex-col justify-between">
              <div className="border border-black/40 rounded p-1.5 bg-zinc-50/30 flex-grow flex flex-col">
                <div className="text-center font-sans font-bold text-[9px] uppercase tracking-wider mb-1.5 border-b border-black pb-0.5">
                  Metes &amp; Bounds Technical Description
                </div>
                
                <table className="w-full text-left text-[8px] font-sans font-medium border-collapse">
                  <thead>
                    <tr className="border-b border-black/40 text-[7.5px] uppercase font-bold text-zinc-600 bg-zinc-100">
                      <th className="py-1 px-1">COR</th>
                      <th className="py-1 px-1">BEARING</th>
                      <th className="py-1 px-1 text-right">DIST (m)</th>
                      <th className="py-1 px-1 text-right">EAST (X)</th>
                      <th className="py-1 px-1 text-right">NORTH (Y)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    <tr className="font-mono bg-zinc-50">
                      <td className="py-0.5 px-1 font-bold">1 (TIE)</td>
                      <td className="py-0.5 px-1 italic">Tie Connection</td>
                      <td className="py-0.5 px-1 text-right font-semibold">
                        {metricPoints.length > 0 ? Math.sqrt(metricPoints[0][0]*metricPoints[0][0] + metricPoints[0][1]*metricPoints[0][1]).toFixed(1) : "0.0"} m
                      </td>
                      <td className="py-0.5 px-1 text-right text-zinc-500">0.00</td>
                      <td className="py-0.5 px-1 text-right text-zinc-500">0.00</td>
                    </tr>
                    {activeLines.map((line, idx) => {
                      const p = metricPoints[idx];
                      return (
                        <tr key={line.id} className="font-mono">
                          <td className="py-0.5 px-1 font-bold">{idx + 1}-{activeLines[idx+1] ? idx+2 : 1}</td>
                          <td className="py-0.5 px-1">{formatTableBearing(line)}</td>
                          <td className="py-0.5 px-1 text-right font-semibold">{line.distance.toFixed(2)}</td>
                          <td className="py-0.5 px-1 text-right">{p ? p[0].toFixed(2) : "0.00"}</td>
                          <td className="py-0.5 px-1 text-right">{p ? p[1].toFixed(2) : "0.00"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                <div className="mt-2 pt-1.5 border-t border-black/20 grid grid-cols-2 gap-2 text-[8px] font-sans">
                  <div>
                    <span className="text-zinc-500 block">TOTAL LAND AREA:</span>
                    <strong className="text-[10px] text-zinc-900 font-bold font-mono">
                      {areaSquareMeters.toLocaleString(undefined, { maximumFractionDigits: 2 })} SQ.M.
                    </strong>
                    <span className="text-zinc-400 block font-mono">≈ {(areaSquareMeters / 10000).toFixed(4)} Hectares</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">LOT PERIMETER:</span>
                    <strong className="text-[10px] text-zinc-900 font-bold font-mono">
                      {perimeter.toLocaleString(undefined, { maximumFractionDigits: 2 })} Meters
                    </strong>
                    <span className="text-zinc-400 block font-mono">Precision: {relativeErrorOfClosure === 0 ? "N/A" : `1 : ${Math.round(1 / relativeErrorOfClosure).toLocaleString()}`}</span>
                  </div>
                </div>
              </div>

              <div className="mt-1 bg-zinc-100 border border-black/15 p-1 rounded text-[7.5px] font-mono leading-tight flex justify-between">
                <span>LINEAR CLOSURE ERROR: {closureErrorMeters.toFixed(4)} m</span>
                <span className="text-zinc-900 font-bold">
                  {isClosed ? "[STATUS: CLOSED POLYGON]" : "[STATUS: OPEN POLYGON]"}
                </span>
              </div>
            </div>
          </div>

          {/* Certificates */}
          <div className="border-t border-black pt-3 grid grid-cols-12 gap-4 items-end mt-auto text-zinc-900 font-sans">
            <div className="col-span-8 text-[8px] leading-relaxed pr-4 text-zinc-700 border-r border-black/20 pb-1">
              <span className="font-bold text-black uppercase block mb-0.5">GEODETIC ENGINEER CERTIFICATION</span>
              I hereby certify that this sketch plan has been mathematically plotted and compiled from the raw survey metes and bounds description provided in accordance with Republic Act 8560 (Philippine Geodetic Engineering Act of 1998) and the Bureau of Lands (DENR-LMB) technical regulations on computerized cadastral mapping. No field confirmation has been undertaken. Coordinates are referenced to local UTM/WGS84.
              
              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="border-t border-zinc-400 pt-1 text-center font-bold text-black text-[7.5px] uppercase">
                  ALAN B. AMORES, REB, REA
                  <span className="font-normal block text-[6.5px] text-zinc-500 font-mono">Lic. No. PRB-GE-2026</span>
                </div>
                <div className="border-t border-zinc-400 pt-1 text-center font-bold text-black text-[7.5px] uppercase">
                  CADASTRAL CHEKED BY
                  <span className="font-normal block text-[6.5px] text-zinc-500 font-mono">Technical Section, LMS</span>
                </div>
                <div className="border-t border-zinc-400 pt-1 text-center font-bold text-black text-[7.5px] uppercase">
                  REGIONAL EXECUTIVE DIR.
                  <span className="font-normal block text-[6.5px] text-zinc-500 font-mono">LMS DENR Philippines</span>
                </div>
              </div>
            </div>

            <div className="col-span-4 border-2 border-black p-2 bg-zinc-50 flex flex-col justify-between h-20">
              <div className="text-center">
                <h1 className="text-[10px] font-black tracking-widest uppercase">SKETCH PLAN OF LOT</h1>
                <p className="text-[8px] font-bold text-zinc-700 uppercase mt-0.5 max-w-[200px] truncate mx-auto">
                  {projectName}
                </p>
              </div>
              
              <div className="grid grid-cols-2 border-t border-black/40 pt-1 text-[7px] font-mono leading-none mt-1">
                <div>
                  <span className="block text-zinc-500 text-[6px]">MONUMENT (ORIGIN):</span>
                  <span className="font-bold">{anchorName || "BLLM No. 1"}</span>
                </div>
                <div className="text-right">
                  <span className="block text-zinc-500 text-[6px]">COORDINATE REF:</span>
                  <span className="font-bold">WGS 84 (CRS)</span>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>

    </div>
  );
};
