/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  MapPin, 
  Layers, 
  Download, 
  Plus, 
  Trash2, 
  Code, 
  Database, 
  RefreshCw, 
  FileText, 
  CheckCircle2, 
  AlertTriangle, 
  ChevronRight, 
  Sparkles, 
  Clipboard, 
  Info, 
  Check, 
  Map, 
  ArrowRight,
  BookOpen,
  Compass,
  Printer
} from 'lucide-react';
import { Project, BoundaryLine } from './types';
import { projectBoundaryLines, parseRawLine, LatLng } from './utils/gisMath';
import { downloadKmlFile } from './utils/kmlExporter';
import { downloadDxfFile } from './utils/dxfExporter';
import { PlotterMap } from './components/PlotterMap';
import { SketchPlanPdfModal } from './components/SketchPlanPdfModal';
import { kotlinCodeFiles } from './data/kotlinCode';

// In-memory initial data for realistic lots
const INITIAL_PROJECTS: Project[] = [
  {
    id: "proj_manila",
    name: "Barangay San Jose Farm Lot",
    description: "Agricultural parcel surveyed from official cadastral record, anchored to BLLM No. 1.",
    dateCreated: Date.now() - 3600000 * 24,
    anchorName: "BLLM No. 1",
    anchorLatitude: 14.599512,
    anchorLongitude: 120.984222
  },
  {
    id: "proj_sf",
    name: "Golden Gate suburban plot",
    description: "Residential homestead plot, anchored to BLM No. 4 monument.",
    dateCreated: Date.now() - 3600000 * 12,
    anchorName: "BLM No. 4",
    anchorLatitude: 37.774929,
    anchorLongitude: -122.419416
  }
];

const INITIAL_BOUNDARY_LINES: Record<string, BoundaryLine[]> = {
  "proj_manila": [
    { id: "line_m1", projectId: "proj_manila", sequenceOrder: 1, quadrant: "N-E", degrees: 45, minutes: 30, seconds: 15, distance: 150.50 },
    { id: "line_m2", projectId: "proj_manila", sequenceOrder: 2, quadrant: "S-E", degrees: 35, minutes: 12, seconds: 45, distance: 120.00 },
    { id: "line_m3", projectId: "proj_manila", sequenceOrder: 3, quadrant: "S-W", degrees: 50, minutes: 0, seconds: 0, distance: 165.20 },
    { id: "line_m4", projectId: "proj_manila", sequenceOrder: 4, quadrant: "N-W", degrees: 28, minutes: 45, seconds: 30, distance: 112.80 }
  ],
  "proj_sf": [
    { id: "line_sf1", projectId: "proj_sf", sequenceOrder: 1, quadrant: "N-E", degrees: 12, minutes: 15, seconds: 0, distance: 80.00 },
    { id: "line_sf2", projectId: "proj_sf", sequenceOrder: 2, quadrant: "S-E", degrees: 78, minutes: 45, seconds: 0, distance: 125.00 },
    { id: "line_sf3", projectId: "proj_sf", sequenceOrder: 3, quadrant: "S-W", degrees: 15, minutes: 30, seconds: 0, distance: 85.00 },
    { id: "line_sf4", projectId: "proj_sf", sequenceOrder: 4, quadrant: "N-W", degrees: 76, minutes: 15, seconds: 0, distance: 120.00 }
  ]
};

export default function App() {
  const [projects, setProjects] = useState<Project[]>(INITIAL_PROJECTS);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("proj_manila");
  const [boundaryLinesMap, setBoundaryLinesMap] = useState<Record<string, BoundaryLine[]>>(INITIAL_BOUNDARY_LINES);
  const [activeTab, setActiveTab] = useState<'plotter' | 'code'>('plotter');
  
  // Create / Edit Project Dialog States
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [newProjName, setNewProjName] = useState("");
  const [newProjDesc, setNewProjDesc] = useState("");
  const [newProjAnchorName, setNewProjAnchorName] = useState("BLLM No. 1");
  const [newProjLat, setNewProjLat] = useState("14.599512");
  const [newProjLng, setNewProjLng] = useState("120.984222");

  // Regex Paste Parser state
  const [rawText, setRawText] = useState("");
  const [pasteError, setPasteError] = useState("");
  
  // Kotlin Code tab sub-navigation
  const [selectedKotlinFile, setSelectedKotlinFile] = useState(0);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);

  // Active items
  const activeProject = useMemo(() => {
    return projects.find(p => p.id === selectedProjectId) || projects[0];
  }, [projects, selectedProjectId]);

  const activeLines = useMemo(() => {
    return boundaryLinesMap[selectedProjectId] || [];
  }, [boundaryLinesMap, selectedProjectId]);

  // Math Calculations via GIS Math Engine
  const gisResult = useMemo(() => {
    const anchor: LatLng = {
      latitude: activeProject?.anchorLatitude || 0,
      longitude: activeProject?.anchorLongitude || 0
    };
    return projectBoundaryLines(anchor, activeLines);
  }, [activeProject, activeLines]);

  // Handle Project Change
  const selectProject = (id: string) => {
    setSelectedProjectId(id);
    setRawText("");
    setPasteError("");
  };

  // Create Project
  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjName.trim()) return;

    const lat = parseFloat(newProjLat) || 0;
    const lng = parseFloat(newProjLng) || 0;
    const newId = `proj_${Date.now()}`;

    const newProject: Project = {
      id: newId,
      name: newProjName,
      description: newProjDesc,
      dateCreated: Date.now(),
      anchorName: newProjAnchorName,
      anchorLatitude: lat,
      anchorLongitude: lng
    };

    setProjects([newProject, ...projects]);
    setBoundaryLinesMap(prev => ({
      ...prev,
      [newId]: [] // Starts with empty boundary list
    }));
    
    setSelectedProjectId(newId);
    setShowNewProjectModal(false);
    
    // Reset form
    setNewProjName("");
    setNewProjDesc("");
    setNewProjAnchorName("BLLM No. 1");
    setNewProjLat("14.599512");
    setNewProjLng("120.984222");
  };

  // Delete Current Project
  const handleDeleteProject = (id: string) => {
    if (projects.length <= 1) {
      alert("You must keep at least one project.");
      return;
    }
    const confirmed = confirm("Are you sure you want to delete this project and all its boundary lines?");
    if (!confirmed) return;

    const remainingProjects = projects.filter(p => p.id !== id);
    setProjects(remainingProjects);
    setSelectedProjectId(remainingProjects[0].id);

    // Clean up lines map
    const nextLinesMap = { ...boundaryLinesMap };
    delete nextLinesMap[id];
    setBoundaryLinesMap(nextLinesMap);
  };

  // Update Project Anchor details directly
  const handleUpdateAnchor = (field: keyof Project, val: any) => {
    setProjects(prev => prev.map(p => {
      if (p.id === selectedProjectId) {
        return { ...p, [field]: val };
      }
      return p;
    }));
  };

  // Add a line sequentially
  const handleAddLine = () => {
    const nextOrder = activeLines.length + 1;
    const newLine: BoundaryLine = {
      id: `line_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      projectId: selectedProjectId,
      sequenceOrder: nextOrder,
      quadrant: "N-E",
      degrees: 45,
      minutes: 0,
      seconds: 0,
      distance: 100.0
    };

    setBoundaryLinesMap(prev => ({
      ...prev,
      [selectedProjectId]: [...(prev[selectedProjectId] || []), newLine]
    }));
  };

  // Delete specific line
  const handleDeleteLine = (lineId: string) => {
    const updated = activeLines
      .filter(l => l.id !== lineId)
      .map((l, index) => ({ ...l, sequenceOrder: index + 1 })); // Re-sequence order cleanly

    setBoundaryLinesMap(prev => ({
      ...prev,
      [selectedProjectId]: updated
    }));
  };

  // Update specific cell in boundary line table
  const handleUpdateLineCell = (lineId: string, field: keyof BoundaryLine, value: any) => {
    const updated = activeLines.map(l => {
      if (l.id === lineId) {
        return { ...l, [field]: value };
      }
      return l;
    });

    setBoundaryLinesMap(prev => ({
      ...prev,
      [selectedProjectId]: updated
    }));
  };

  // Parse bulk raw text pasted by the user
  const handleBulkParse = () => {
    if (!rawText.trim()) {
      setPasteError("Please paste some technical description text first.");
      return;
    }

    const linesOfText = rawText.split('\n');
    const newlyParsed: BoundaryLine[] = [];
    let order = activeLines.length + 1;
    let failedCount = 0;

    for (const textLine of linesOfText) {
      if (!textLine.trim()) continue;
      const parsed = parseRawLine(textLine, order);
      if (parsed) {
        newlyParsed.push({
          id: `line_${Date.now()}_parsed_${Math.random().toString(36).substr(2, 4)}_${order}`,
          projectId: selectedProjectId,
          ...parsed
        });
        order++;
      } else {
        failedCount++;
      }
    }

    if (newlyParsed.length === 0) {
      setPasteError("Could not parse any valid metes & bounds coordinates. Check the format!");
      return;
    }

    setBoundaryLinesMap(prev => ({
      ...prev,
      [selectedProjectId]: [...(prev[selectedProjectId] || []), ...newlyParsed]
    }));

    setRawText("");
    setPasteError("");
    
    if (failedCount > 0) {
      alert(`Successfully parsed ${newlyParsed.length} boundary lines. However, ${failedCount} lines could not be matched and were skipped.`);
    }
  };

  // Copy code utility
  const copyCodeToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Trigger download KML
  const triggerKmlExport = () => {
    if (activeLines.length < 2) {
      alert("Add at least 2 boundary lines to plot a lot and export a KML polygon!");
      return;
    }
    
    downloadKmlFile({
      projectName: activeProject.name,
      projectDescription: activeProject.description,
      anchorName: activeProject.anchorName,
      anchor: {
        latitude: activeProject.anchorLatitude,
        longitude: activeProject.anchorLongitude
      },
      vertices: gisResult.vertices,
      perimeter: gisResult.perimeter,
      areaSquareMeters: gisResult.areaSquareMeters
    });
  };

  // Trigger download DXF (AutoCAD/Civil3D Sketch Plan) compliant with DENR standards
  const triggerDxfExport = () => {
    if (activeLines.length < 2) {
      alert("Add at least 2 boundary lines to plot a lot and export a CAD sketch plan!");
      return;
    }

    downloadDxfFile({
      projectName: activeProject.name,
      projectDescription: activeProject.description,
      anchorName: activeProject.anchorName,
      anchor: {
        latitude: activeProject.anchorLatitude,
        longitude: activeProject.anchorLongitude
      },
      activeLines: activeLines,
      metricPoints: gisResult.metricPoints,
      perimeter: gisResult.perimeter,
      areaSquareMeters: gisResult.areaSquareMeters
    });
  };

  return (
    <div className="min-h-screen bg-[#0C0C0C] flex flex-col text-[#E0E0E0] antialiased font-sans">
      
      {/* Upper Navigation Header */}
      <header className="bg-[#111111] border-b border-white/10 z-10 shrink-0 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-[#00FF9C] rounded-xl flex items-center justify-center text-black font-bold text-lg shadow-lg shadow-[#00FF9C]/20">
              GP
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight uppercase text-white flex items-center gap-2">
                GeoPlot Pro <span className="text-white/30 font-mono text-[10px] normal-case bg-white/5 px-1.5 py-0.5 rounded">v2.4</span>
              </h1>
              <p className="text-[10px] text-white/50 font-mono uppercase tracking-wider mt-0.5">
                PROJECT: {activeProject?.name.toUpperCase().replace(/\s+/g, '_') || "NONE"}
              </p>
            </div>
          </div>

          <div className="flex bg-black/40 p-1 rounded-xl border border-white/10">
            <button
              onClick={() => setActiveTab('plotter')}
              className={`flex items-center gap-2 px-4 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 ${
                activeTab === 'plotter' 
                  ? 'bg-[#00FF9C] text-black shadow-md shadow-[#00FF9C]/20' 
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Map className="h-3.5 w-3.5" />
              Interactive Plotter
            </button>
            <button
              onClick={() => setActiveTab('code')}
              className={`flex items-center gap-2 px-4 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 ${
                activeTab === 'code' 
                  ? 'bg-[#00FF9C] text-black shadow-md shadow-[#00FF9C]/20' 
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Code className="h-3.5 w-3.5" />
              Android Native Code (Steps 1-2)
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 py-6 sm:px-6 lg:px-8">
        <AnimatePresence mode="wait">
          
          {/* TAB 1: PLOTTER INTERFACE */}
          {activeTab === 'plotter' && (
            <motion.div
              key="plotter_tab"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              
              {/* Left Column: Form Controls & Inputs (7 cols on large screens) */}
              <div className="lg:col-span-7 flex flex-col gap-6">
                
                {/* 1. Project Management Card */}
                <div className="bg-[#0F0F0F] rounded-2xl border border-white/10 shadow-xl p-5 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#00FF9C]" />
                  
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <span className="text-[10px] font-bold text-[#00FF9C] tracking-widest uppercase font-mono bg-[#00FF9C]/10 px-2 py-0.5 rounded-md">
                        Workspace Configuration
                      </span>
                      <h2 className="text-sm font-semibold tracking-tight text-white mt-1.5 flex items-center gap-1.5 uppercase">
                        <Database className="h-4 w-4 text-white/40" />
                        Project Registry (Room Model)
                      </h2>
                    </div>
                    <button
                      onClick={() => setShowNewProjectModal(true)}
                      className="flex items-center gap-1.5 bg-white/5 border border-white/10 hover:bg-white/10 text-[#E0E0E0] text-xs font-semibold px-3 py-1.5 rounded-xl transition duration-200"
                    >
                      <Plus className="h-3.5 w-3.5 text-[#00FF9C]" />
                      New Project
                    </button>
                  </div>

                  {/* Active selector */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] uppercase font-mono text-white/50 mb-1">
                        Select Survey Project
                      </label>
                      <select
                        value={selectedProjectId}
                        onChange={(e) => selectProject(e.target.value)}
                        className="w-full bg-black/40 border border-white/10 text-white text-xs rounded-xl px-3 py-2.5 focus:ring-1 focus:ring-[#00FF9C]/20 focus:border-[#00FF9C] transition duration-200 font-mono"
                      >
                        {projects.map(p => (
                          <option key={p.id} value={p.id} className="bg-[#111111] text-white">
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-end justify-between gap-2">
                      <div className="flex-grow">
                        <label className="block text-[10px] uppercase font-mono text-white/50 mb-1">
                          Anchor Name (Tie Point / BLLM)
                        </label>
                        <input
                          type="text"
                          value={activeProject?.anchorName || ""}
                          onChange={(e) => handleUpdateAnchor("anchorName", e.target.value)}
                          placeholder="e.g. BLLM No. 1"
                          className="w-full bg-black/40 border border-white/10 text-white text-xs rounded-xl px-3 py-2.5 focus:ring-1 focus:ring-[#00FF9C]/20 focus:border-[#00FF9C] transition font-mono"
                        />
                      </div>
                      <button
                        onClick={() => handleDeleteProject(selectedProjectId)}
                        className="p-2.5 text-white/40 hover:text-red-400 hover:bg-red-500/10 rounded-xl border border-white/5 transition duration-200"
                        title="Delete Project"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Anchor Point GPS Coordinates */}
                  <div className="mt-4 p-4 bg-[#121212] rounded-xl border border-white/5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <div className="flex items-center gap-1.5 text-[9px] uppercase text-white/40 font-mono mb-1">
                        <MapPin className="h-3.5 w-3.5 text-red-500" />
                        Anchor Latitude (Decimal Deg)
                      </div>
                      <input
                        type="number"
                        step="0.000001"
                        value={activeProject?.anchorLatitude || ""}
                        onChange={(e) => handleUpdateAnchor("anchorLatitude", parseFloat(e.target.value) || 0)}
                        className="w-full bg-black/50 border border-white/10 text-[#00FF9C] text-xs font-mono rounded-lg px-3 py-2 focus:border-[#00FF9C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-[9px] uppercase text-white/40 font-mono mb-1">
                        <MapPin className="h-3.5 w-3.5 text-[#00FF9C]" />
                        Anchor Longitude (Decimal Deg)
                      </div>
                      <input
                        type="number"
                        step="0.000001"
                        value={activeProject?.anchorLongitude || ""}
                        onChange={(e) => handleUpdateAnchor("anchorLongitude", parseFloat(e.target.value) || 0)}
                        className="w-full bg-black/50 border border-white/10 text-[#00FF9C] text-xs font-mono rounded-lg px-3 py-2 focus:border-[#00FF9C] focus:outline-none"
                      />
                    </div>
                  </div>

                  <p className="text-[10px] text-white/40 mt-3 font-mono uppercase tracking-wider">
                    DESCRIPTION: {activeProject?.description || "No project description provided."}
                  </p>
                </div>

                {/* 2. Boundary Lines Dynamic Entry Table */}
                <div className="bg-[#0F0F0F] rounded-2xl border border-white/10 shadow-xl p-5">
                  <div className="flex justify-between items-center mb-4 gap-4">
                    <div>
                      <span className="text-[10px] font-bold text-[#00FF9C] tracking-widest uppercase font-mono bg-[#00FF9C]/10 px-2.5 py-0.5 rounded-md">
                        Technical Description
                      </span>
                      <h2 className="text-sm font-semibold tracking-tight text-white mt-1.5 flex items-center gap-1.5 uppercase">
                        <Layers className="h-4 w-4 text-white/40" />
                        Metes &amp; Bounds Boundary Lines
                      </h2>
                    </div>
                    
                    <button
                      onClick={handleAddLine}
                      className="flex items-center gap-1 bg-[#00FF9C] hover:bg-emerald-400 text-black text-xs font-bold px-4 py-2.5 rounded-xl transition duration-200 shadow-lg shadow-[#00FF9C]/10 uppercase tracking-wide"
                    >
                      <Plus className="h-3.5 w-3.5 stroke-[3]" />
                      Add Line
                    </button>
                  </div>

                  {activeLines.length === 0 ? (
                    <div className="py-12 text-center bg-black/40 rounded-xl border border-dashed border-white/10 flex flex-col items-center justify-center p-6">
                      <AlertTriangle className="h-8 w-8 text-amber-400 mb-2 animate-bounce" />
                      <p className="text-sm font-semibold text-white">No Boundary Lines Added Yet</p>
                      <p className="text-xs text-white/40 mt-1 max-w-sm font-mono uppercase tracking-wider">
                        Create some sequential metes and bounds lines manually, or paste standard text in the parser box below.
                      </p>
                      <button
                        onClick={handleAddLine}
                        className="mt-4 inline-flex items-center gap-1 bg-white/5 border border-white/10 hover:bg-white/10 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition"
                      >
                        <Plus className="h-3.5 w-3.5 text-[#00FF9C]" /> Add First Line
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-white/10 text-white/40 font-mono uppercase tracking-wider text-[10px]">
                            <th className="py-2.5 px-2">Line</th>
                            <th className="py-2.5 px-2 w-[110px]">Quadrant</th>
                            <th className="py-2.5 px-2 w-[70px]">Deg (°)</th>
                            <th className="py-2.5 px-2 w-[70px]">Min (')</th>
                            <th className="py-2.5 px-2 w-[75px]">Sec (&quot;)</th>
                            <th className="py-2.5 px-2">Distance (m)</th>
                            <th className="py-2.5 px-2 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-[#E0E0E0]">
                          {activeLines.map((line, index) => (
                            <tr key={line.id} className="hover:bg-white/5 transition">
                              <td className="py-2 px-2 font-mono text-white/40">
                                {line.sequenceOrder}-{activeLines[index+1] ? activeLines[index+1].sequenceOrder : 1}
                              </td>
                              <td className="py-2 px-2">
                                <select
                                  value={line.quadrant}
                                  onChange={(e) => handleUpdateLineCell(line.id, "quadrant", e.target.value)}
                                  className="w-full bg-black/40 border border-white/10 text-white text-xs rounded-md px-1.5 py-1.5 focus:border-[#00FF9C] focus:outline-none transition font-mono"
                                >
                                  <option value="N-E" className="bg-[#111111]">N-E</option>
                                  <option value="S-E" className="bg-[#111111]">S-E</option>
                                  <option value="S-W" className="bg-[#111111]">S-W</option>
                                  <option value="N-W" className="bg-[#111111]">N-W</option>
                                </select>
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  type="number"
                                  min="0"
                                  max="89"
                                  value={line.degrees}
                                  onChange={(e) => handleUpdateLineCell(line.id, "degrees", parseInt(e.target.value) || 0)}
                                  className="w-full bg-black/40 border border-white/10 text-[#00FF9C] text-xs rounded-md px-1.5 py-1 text-center font-mono focus:border-[#00FF9C] focus:outline-none"
                                />
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  type="number"
                                  min="0"
                                  max="59"
                                  value={line.minutes}
                                  onChange={(e) => handleUpdateLineCell(line.id, "minutes", parseInt(e.target.value) || 0)}
                                  className="w-full bg-black/40 border border-white/10 text-[#00FF9C] text-xs rounded-md px-1.5 py-1 text-center font-mono focus:border-[#00FF9C] focus:outline-none"
                                />
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  type="number"
                                  min="0"
                                  max="59.99"
                                  step="0.1"
                                  value={line.seconds}
                                  onChange={(e) => handleUpdateLineCell(line.id, "seconds", parseFloat(e.target.value) || 0)}
                                  className="w-full bg-black/40 border border-white/10 text-[#00FF9C] text-xs rounded-md px-1.5 py-1 text-center font-mono focus:border-[#00FF9C] focus:outline-none"
                                />
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  type="number"
                                  min="0.1"
                                  step="0.01"
                                  value={line.distance}
                                  onChange={(e) => handleUpdateLineCell(line.id, "distance", parseFloat(e.target.value) || 0)}
                                  className="w-full bg-black/40 border border-white/10 text-[#00FF9C] text-xs font-semibold rounded-md px-2 py-1 font-mono focus:border-[#00FF9C] focus:outline-none"
                                />
                              </td>
                              <td className="py-2 px-2 text-right">
                                <button
                                  onClick={() => handleDeleteLine(line.id)}
                                  className="p-1.5 text-white/40 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition"
                                  title="Delete Line"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* 3. Regex Technical Description Bulk Parser (Bonus Feature) */}
                <div className="bg-[#0F0F0F] rounded-2xl border border-white/10 shadow-xl p-5">
                  <span className="text-[10px] font-bold text-[#00FF9C] tracking-widest uppercase font-mono bg-[#00FF9C]/10 px-2.5 py-0.5 rounded-md">
                    Advanced Text Processing
                  </span>
                  <h2 className="text-sm font-semibold tracking-tight text-white mt-1.5 flex items-center gap-1.5 mb-3 uppercase">
                    <Sparkles className="h-4 w-4 text-white/40" />
                    Intelligent Metes &amp; Bounds Parser
                  </h2>

                  <p className="text-[11px] text-white/50 mb-3 leading-relaxed font-mono uppercase tracking-wider">
                    Instantly extract and append coordinates from raw descriptions. Paste text containing segments styled as 
                    <code className="bg-white/5 text-[#00FF9C] font-mono text-[11px] px-1.5 py-0.5 rounded mx-1 lowercase font-normal">N 45 deg 30 min E, 150.50 m</code>. 
                  </p>

                  <div className="space-y-3">
                    <textarea
                      rows={3}
                      value={rawText}
                      onChange={(e) => setRawText(e.target.value)}
                      placeholder="Paste text like:&#10;N 45 deg 30 min 15 sec E, 150.5 m&#10;S 35 deg 12 min 45 sec E, 120.0 m"
                      className="w-full bg-black/40 border border-white/10 text-[#00FF9C] text-xs font-mono rounded-xl p-3 focus:ring-1 focus:ring-[#00FF9C]/20 focus:border-[#00FF9C] focus:outline-none"
                    />

                    {pasteError && (
                      <div className="p-3 bg-red-500/10 rounded-xl border border-red-500/20 text-xs text-red-400 flex items-start gap-2">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{pasteError}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRawText("N 15 deg 20 min 12 sec E, 95.80 m\nS 75 deg 40 min 00 sec E, 140.20 m\nS 15 deg 20 min 12 sec W, 95.80 m\nN 75 deg 40 min 00 sec W, 140.20 m");
                          }}
                          className="bg-white/5 border border-white/10 hover:bg-white/10 text-white/60 hover:text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-lg transition"
                        >
                          Load Example 1
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRawText("N 10 deg 00 min E, 60.00 m\nS 80 deg 00 min E, 80.00 m\nS 10 deg 00 min W, 60.00 m\nN 80 deg 00 min W, 80.00 m");
                          }}
                          className="bg-white/5 border border-white/10 hover:bg-white/10 text-white/60 hover:text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-lg transition"
                        >
                          Load Example 2
                        </button>
                      </div>

                      <button
                        onClick={handleBulkParse}
                        className="bg-white/5 border border-white/10 hover:bg-[#00FF9C] hover:text-black hover:border-transparent text-white text-xs font-bold px-4 py-2 rounded-xl transition duration-200 inline-flex items-center gap-1.5 shadow-md"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Parse &amp; Append
                      </button>
                    </div>
                  </div>
                </div>

              </div>

              {/* Right Column: Visualization & GIS Output Panel (5 cols) */}
              {/* Right Column: Visualization & GIS Output Panel (5 cols) */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                
                {/* 1. Interactive Leaflet Map Card */}
                <div className="bg-[#0F0F0F] rounded-2xl border border-white/10 shadow-xl p-4 h-[440px] flex flex-col">
                  <div className="flex items-center justify-between mb-3 px-1">
                    <h3 className="text-sm font-semibold tracking-tight uppercase text-white flex items-center gap-1.5">
                      <Map className="h-4 w-4 text-[#00FF9C]" />
                      Live Lot Polygon Overlay
                    </h3>
                    <span className="text-[10px] font-semibold text-white/40 font-mono uppercase tracking-widest">
                      Dark GIS Engine
                    </span>
                  </div>

                  <div className="flex-grow rounded-xl overflow-hidden relative border border-white/5">
                    <PlotterMap 
                      anchor={{
                        latitude: activeProject.anchorLatitude,
                        longitude: activeProject.anchorLongitude
                      }}
                      vertices={gisResult.vertices}
                      perimeter={gisResult.perimeter}
                      areaSquareMeters={gisResult.areaSquareMeters}
                    />
                  </div>
                </div>

                {/* 2. Boundary Calculations & Closure Errors */}
                <div className="bg-[#0F0F0F] rounded-2xl border border-white/10 shadow-xl p-5 relative overflow-hidden">
                  <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#00FF9C]" />
                  
                  <span className="text-[10px] font-bold text-[#00FF9C] tracking-widest uppercase font-mono bg-[#00FF9C]/10 px-2 py-0.5 rounded-md">
                    Mathematical Verification
                  </span>
                  <h3 className="text-sm font-semibold tracking-tight text-white mt-1.5 mb-4 flex items-center gap-1.5 uppercase">
                    <CheckCircle2 className="h-4.5 w-4.5 text-white/40" />
                    Technical Metrics Summary
                  </h3>

                  <div className="grid grid-cols-2 gap-4">
                    {/* Perimeter */}
                    <div className="bg-black/40 p-3.5 rounded-xl border border-white/5">
                      <span className="text-[10px] font-semibold text-white/40 font-mono uppercase tracking-wider block">
                        Perimeter
                      </span>
                      <span className="text-lg font-bold text-white font-mono block mt-1">
                        {gisResult.perimeter.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m
                      </span>
                    </div>

                    {/* Calculated Area */}
                    <div className="bg-black/40 p-3.5 rounded-xl border border-white/5">
                      <span className="text-[10px] font-semibold text-white/40 font-mono uppercase tracking-wider block">
                        Calculated Area
                      </span>
                      <span className="text-lg font-bold text-[#00FF9C] font-mono block mt-1">
                        {gisResult.areaSquareMeters.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} sqm
                      </span>
                      <span className="text-[9px] text-white/40 font-mono uppercase tracking-wider block mt-0.5">
                        ≈ {(gisResult.areaSquareMeters / 10000).toFixed(4)} Hectares
                      </span>
                    </div>

                    {/* Error of Closure */}
                    <div className="bg-black/40 p-3.5 rounded-xl border border-white/5 col-span-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="text-[10px] font-semibold text-white/40 font-mono uppercase tracking-wider block">
                            Linear Error of Closure (LEC)
                          </span>
                          <span className="text-base font-bold text-white font-mono mt-1 block">
                            {gisResult.closureErrorMeters.toFixed(4)} meters
                          </span>
                        </div>
                        <span className={`text-[10px] font-bold uppercase font-mono px-2.5 py-1 rounded-full ${
                          gisResult.isClosed 
                            ? 'bg-emerald-500/10 text-[#00FF9C] border border-[#00FF9C]/20' 
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}>
                          {gisResult.isClosed ? 'Perfect Closure' : 'Open Polygon'}
                        </span>
                      </div>

                      {/* Precision Ratio */}
                      <div className="mt-3 pt-3 border-t border-white/5 flex justify-between items-center text-xs">
                        <span className="text-[10px] font-semibold text-white/40 font-mono uppercase tracking-wider">Relative Precision:</span>
                        <span className="font-mono font-bold text-white text-xs">
                          {gisResult.relativeErrorOfClosure === 0 
                            ? "N/A" 
                            : `1 : ${Math.round(1 / gisResult.relativeErrorOfClosure).toLocaleString()}`}
                          {" "}
                          <span className="text-[10px] text-[#00FF9C] font-normal">
                            ({(gisResult.relativeErrorOfClosure * 100).toFixed(4)}%)
                          </span>
                        </span>
                      </div>

                      {/* Guidelines Tip box */}
                      <div className="mt-3.5 p-3 bg-[#111111] rounded-xl border border-white/5 flex gap-2 text-[11px] text-white/60 leading-relaxed font-mono uppercase tracking-wider text-[10px]">
                        <Info className="h-4 w-4 text-[#00FF9C] shrink-0 mt-0.5" />
                        <div>
                          A standard land survey boundary closes back at the anchor monument. 
                          An LEC of <span className="text-white font-bold">&lt; 1.0m</span> or a precision ratio of <span className="text-white font-bold">1:1,000+</span> is highly compliant.
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Export Options */}
                  <div className="mt-6 pt-5 border-t border-white/10 flex flex-col gap-3">
                    <button
                      onClick={() => setIsPdfModalOpen(true)}
                      disabled={activeLines.length < 2}
                      className={`w-full text-xs font-bold py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 transition duration-200 uppercase tracking-wide shadow-lg ${
                        activeLines.length >= 2 
                          ? 'bg-red-600 hover:bg-red-500 text-white shadow-red-600/10 cursor-pointer font-black' 
                          : 'bg-white/5 text-white/20 border border-white/5 cursor-not-allowed shadow-none'
                      }`}
                    >
                      <Printer className="h-4 w-4 stroke-[2.5]" />
                      View &amp; Print PDF Sketch Plan
                    </button>

                    <button
                      onClick={triggerDxfExport}
                      disabled={activeLines.length < 2}
                      className={`w-full text-xs font-bold py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 transition duration-200 uppercase tracking-wide shadow-lg ${
                        activeLines.length >= 2 
                          ? 'bg-[#00FF9C] hover:bg-emerald-400 text-black shadow-[#00FF9C]/10 cursor-pointer' 
                          : 'bg-white/5 text-white/20 border border-white/5 cursor-not-allowed shadow-none'
                      }`}
                    >
                      <Download className="h-4 w-4 stroke-[2.5]" />
                      Export DENR CAD Sketch (.dxf / .dwg)
                    </button>

                    <button
                      onClick={triggerKmlExport}
                      disabled={activeLines.length < 2}
                      className={`w-full text-xs font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition duration-200 uppercase tracking-wide border ${
                        activeLines.length >= 2 
                          ? 'bg-white/5 border-white/10 hover:bg-white/10 text-white cursor-pointer' 
                          : 'bg-white/5 text-white/20 border-white/5 cursor-not-allowed shadow-none'
                      }`}
                    >
                      <Download className="h-4 w-4 text-[#00FF9C]" />
                      Export Plot to KML (Google Earth)
                    </button>

                    <p className="text-[9px] text-center text-white/30 font-mono uppercase tracking-wider leading-normal">
                      CAD sketch is formatted with official DENR-LMS layers (LOT_BOUNDARY, TIE_LINE, STATION, TEXT) and includes an auto-generated survey metadata block. Download is formatted in standard DXF vector format which imports seamlessly into AutoCAD or Civil 3D for saving as DWG.
                    </p>
                  </div>

                </div>

              </div>

            </motion.div>
          )}

          {/* TAB 2: NATIVE KOTLIN CODE EXPLORER */}
          {activeTab === 'code' && (
            <motion.div
              key="code_tab"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="bg-[#0F0F0F] rounded-2xl border border-white/10 shadow-xl overflow-hidden flex flex-col min-h-[600px]"
            >
              <div className="bg-black/40 px-6 py-5 border-b border-white/10 flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <div className="flex items-center gap-3">
                  <div className="bg-[#00FF9C]/10 p-2 rounded-lg border border-[#00FF9C]/20">
                    <Code className="h-5 w-5 text-[#00FF9C]" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold tracking-tight text-white uppercase">
                      Native Android Code Explorer (Steps 1 &amp; 2)
                    </h2>
                    <p className="text-xs text-white/40 mt-0.5 font-mono uppercase tracking-wider">
                      Browse completed Kotlin components structured for Room DB + Jetpack Compose
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => copyCodeToClipboard(kotlinCodeFiles[selectedKotlinFile].code)}
                  className="bg-white/5 hover:bg-white/10 text-white/90 text-xs font-semibold py-2 px-4 rounded-xl border border-white/10 flex items-center justify-center gap-2 transition duration-200 active:scale-95 self-start"
                >
                  {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Clipboard className="h-3.5 w-3.5" />}
                  {copiedCode ? "Copied!" : "Copy Source File"}
                </button>
              </div>

              {/* Sub-Layout: File Tree on Left, Monospace Code Editor on Right */}
              <div className="grid grid-cols-1 md:grid-cols-12 flex-grow">
                
                {/* File Tree Selector */}
                <div className="md:col-span-3 bg-[#0C0C0C] p-4 border-r border-white/10 flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest font-mono mb-2.5 px-2 block">
                    Android Project Source Tree
                  </span>

                  {kotlinCodeFiles.map((file, idx) => {
                    const isSelected = selectedKotlinFile === idx;
                    const isEntity = file.path.includes("entity");
                    const isDao = file.path.includes("dao");
                    const isRepo = file.path.includes("repository");
                    const isUtil = file.path.includes("utils");

                    return (
                      <button
                        key={file.path}
                        onClick={() => {
                          setSelectedKotlinFile(idx);
                          setCopiedCode(false);
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition duration-150 ${
                          isSelected 
                            ? 'bg-white/5 text-white border border-[#00FF9C]/30' 
                            : 'text-white/60 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          {isEntity && <Database className={`h-3.5 w-3.5 shrink-0 ${isSelected ? 'text-[#00FF9C]' : 'text-white/40'}`} />}
                          {isDao && <Layers className={`h-3.5 w-3.5 shrink-0 ${isSelected ? 'text-[#00FF9C]' : 'text-white/40'}`} />}
                          {isRepo && <BookOpen className={`h-3.5 w-3.5 shrink-0 ${isSelected ? 'text-[#00FF9C]' : 'text-white/40'}`} />}
                          {isUtil && <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${isSelected ? 'text-[#00FF9C]' : 'text-white/40'}`} />}
                          
                          <span className="truncate">{file.title}</span>
                        </div>
                        <ChevronRight className={`h-3.5 w-3.5 opacity-60 shrink-0 transition-transform ${isSelected ? 'translate-x-0.5' : ''}`} />
                      </button>
                    );
                  })}

                  <div className="mt-auto pt-6 px-2">
                    <div className="p-3 bg-white/5 rounded-xl text-[10px] text-white/40 leading-relaxed border border-white/5 font-mono uppercase tracking-wider">
                      <Info className="h-4 w-4 text-[#00FF9C] mb-1" />
                      All files are pre-generated inside the workspace under the
                      <code className="bg-black/50 text-[#00FF9C] px-1 py-0.5 rounded ml-1 font-mono text-[10px] lowercase font-normal">/android/</code> 
                      directory.
                    </div>
                  </div>
                </div>

                {/* Monospace Code Editor */}
                <div className="md:col-span-9 bg-[#0C0C0C]/50 text-[#E0E0E0] p-6 overflow-x-auto flex flex-col font-mono text-xs leading-relaxed h-[650px]">
                  <div className="text-[11px] text-[#00FF9C] border-b border-white/10 pb-2.5 mb-4 flex justify-between items-center shrink-0 font-mono">
                    <span>File Path: /android/app/src/main/java/com/landplotter/{kotlinCodeFiles[selectedKotlinFile].path}</span>
                    <span className="bg-[#00FF9C]/10 border border-[#00FF9C]/20 text-[#00FF9C] font-bold px-2 py-0.5 rounded uppercase text-[10px] font-mono">Kotlin</span>
                  </div>

                  <pre className="flex-grow overflow-auto select-all">
                    <code>{kotlinCodeFiles[selectedKotlinFile].code}</code>
                  </pre>
                </div>

              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* NEW PROJECT CREATION DIALOG (MODAL) */}
      <AnimatePresence>
        {showNewProjectModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#111111] rounded-2xl shadow-2xl border border-white/10 max-w-md w-full overflow-hidden"
            >
              <div className="bg-[#0F0F0F] text-white px-5 py-4 border-b border-white/10 flex justify-between items-center">
                <h3 className="font-semibold tracking-tight text-white uppercase text-xs font-mono">Create New Cadastral Project</h3>
                <button 
                  onClick={() => setShowNewProjectModal(false)}
                  className="text-white/40 hover:text-white transition"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateProject} className="p-5 space-y-4">
                <div>
                  <label className="block text-[10px] uppercase font-mono text-white/50 mb-1">
                    Project Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newProjName}
                    onChange={(e) => setNewProjName(e.target.value)}
                    placeholder="e.g. San Pedro Sugar Plantation"
                    className="w-full bg-black/40 border border-white/10 text-[#00FF9C] text-xs rounded-xl px-3.5 py-2.5 focus:border-[#00FF9C] focus:outline-none transition font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-mono text-white/50 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={newProjDesc}
                    onChange={(e) => setNewProjDesc(e.target.value)}
                    placeholder="Optional details..."
                    className="w-full bg-black/40 border border-white/10 text-[#00FF9C] text-xs rounded-xl px-3.5 py-2.5 focus:border-[#00FF9C] focus:outline-none transition font-mono"
                  />
                </div>

                <div className="border-t border-white/10 pt-3">
                  <span className="text-[10px] font-bold text-[#00FF9C] tracking-widest uppercase font-mono block mb-2">
                    Anchor Point Settings (Tie Point)
                  </span>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2">
                      <label className="block text-[10px] uppercase font-mono text-white/50 mb-1">
                        Anchor Marker Name
                      </label>
                      <input
                        type="text"
                        required
                        value={newProjAnchorName}
                        onChange={(e) => setNewProjAnchorName(e.target.value)}
                        placeholder="e.g. BLLM No. 1"
                        className="w-full bg-black/40 border border-white/10 text-[#00FF9C] text-xs rounded-xl px-3.5 py-2 focus:border-[#00FF9C] focus:outline-none transition font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase font-mono text-white/50 mb-1">
                        Anchor Latitude
                      </label>
                      <input
                        type="text"
                        required
                        value={newProjLat}
                        onChange={(e) => setNewProjLat(e.target.value)}
                        className="w-full bg-black/40 border border-white/10 text-[#00FF9C] text-xs rounded-xl px-3.5 py-2 focus:border-[#00FF9C] focus:outline-none font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase font-mono text-white/50 mb-1">
                        Anchor Longitude
                      </label>
                      <input
                        type="text"
                        required
                        value={newProjLng}
                        onChange={(e) => setNewProjLng(e.target.value)}
                        className="w-full bg-black/40 border border-white/10 text-[#00FF9C] text-xs rounded-xl px-3.5 py-2 focus:border-[#00FF9C] focus:outline-none font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10 flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setShowNewProjectModal(false)}
                    className="bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-semibold px-4 py-2 rounded-xl transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-[#00FF9C] hover:bg-emerald-400 text-black text-xs font-bold px-4 py-2 rounded-xl transition uppercase tracking-wide"
                  >
                    Create Workspace
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DENR Technical Sketch Plan PDF Modal */}
      <SketchPlanPdfModal
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        projectName={activeProject.name}
        projectDescription={activeProject.description}
        anchorName={activeProject.anchorName}
        anchor={{
          latitude: activeProject.anchorLatitude,
          longitude: activeProject.anchorLongitude
        }}
        activeLines={activeLines}
        metricPoints={gisResult.metricPoints}
        perimeter={gisResult.perimeter}
        areaSquareMeters={gisResult.areaSquareMeters}
        closureErrorMeters={gisResult.closureErrorMeters}
        relativeErrorOfClosure={gisResult.relativeErrorOfClosure}
        isClosed={gisResult.isClosed}
      />

      {/* Footer */}
      <footer className="bg-[#0F0F0F] border-t border-white/10 py-6 text-center text-[11px] text-white/40 font-mono">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>
            © 2026 Land Title Plotter &amp; GIS Math Engine.
          </span>
          <div className="flex gap-4">
            <span className="hover:text-[#00FF9C] transition cursor-help uppercase tracking-wider text-[9px]">WGS84 Reference System</span>
            <span className="hover:text-[#00FF9C] transition cursor-help uppercase tracking-wider text-[9px]">Room DB Schema v1</span>
            <span className="hover:text-[#00FF9C] transition cursor-help uppercase tracking-wider text-[9px]">KML v2.2</span>
          </div>
        </div>
      </footer>

    </div>
  );
}

