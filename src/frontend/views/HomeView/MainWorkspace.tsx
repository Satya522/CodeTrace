"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { Layers, GitMerge, Database, BarChart3, TreePine, Beaker } from "lucide-react";
import { EditorPanel } from "@/frontend/components/EditorPanel";
import { MemoryBoard } from "@/frontend/components/MemoryBoard";
import { CallTreeView } from "@/frontend/components/CallTreeView";
import { TreeVisualizer } from "@/frontend/components/TreeVisualizer";
import { DatabaseBoard } from "@/frontend/components/DatabaseBoard/index";
import { ERDiagram } from "@/frontend/components/DatabaseBoard/ERDiagram";
import { AlgorithmVisualizer } from "@/frontend/components/AlgorithmVisualizer";
import { TestsPanel } from "@/frontend/components/TestsPanel";
import { ConsoleOutput } from "@/frontend/components/ConsoleOutput";
import type { ExecutionStep, QueryStep, NoSQLStep } from "@/frontend/types";
import { AnimatePresence, motion } from "framer-motion";
import { fadeScaleVariant } from "@/frontend/lib/motion/variants";

const WorkspaceTab = ({ id, label, icon: Icon, activeTab, setActiveTab, extraClasses = "" }: any) => {
  const isActive = activeTab === id;
  return (
    <div className={`relative group flex items-center justify-center ${extraClasses}`}>
      <button
        onClick={() => setActiveTab(id)}
        className={`flex items-center gap-1.5 px-2.5 py-2 border-t-2 transition-all duration-200 text-xs ${
          isActive 
            ? "border-[#00E676] text-[#00E676] bg-emerald-500/10 font-semibold shadow-[inset_0_2px_10px_rgba(0,230,118,0.08)]" 
            : "border-transparent text-white/50 hover:text-white hover:bg-white/[0.04] font-medium"
        }`}
      >
        <Icon size={15} className={isActive ? "text-[#00E676]" : "text-white/40 group-hover:text-white/80 transition-colors"} />
        <span className="hidden xl:inline">{label}</span>
      </button>
      <div className="absolute bottom-full mb-2 px-2.5 py-1 bg-[#010409]/95 border border-[#00E676]/30 shadow-[0_4px_12px_rgba(0,230,118,0.2)] text-[#00E676] text-[11px] font-sans font-bold tracking-wide whitespace-nowrap rounded-md opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none z-50 transform translate-y-1 group-hover:translate-y-0">
        {label}
      </div>
    </div>
  );
};

interface MainWorkspaceProps {
  activeSnippetId?: string;
  editorBottomBar?: React.ReactNode;
  code: string;
  onChangeCode: (code: string) => void;
  currentLine: number | null;
  currentLanguage: any;
  engine: any;
  errorLine?: number | null;
  errorMessage?: string | null;
  consoleOutput?: string;
  testCode?: string;
  onTestCodeChange?: (code: string) => void;
  onRunTests?: () => void;
  isTestingRunning?: boolean;
  testResult?: any;
  uiLanguage?: "en" | "hi";
  prefersReducedMotion?: boolean;
  colorblindMode?: boolean;
}

export function MainWorkspace({ 
  activeSnippetId,
  editorBottomBar,
  code, onChangeCode, currentLine, currentLanguage, engine, 
  errorLine, errorMessage, consoleOutput = "",
  testCode = "", onTestCodeChange = () => {}, onRunTests = () => {},
  isTestingRunning = false, testResult = null, uiLanguage = "en",
  prefersReducedMotion = false, colorblindMode = false
}: MainWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<"memory" | "algorithm" | "tree" | "calltree" | "database" | "schema" | "tests" | "split">("memory");

  // Resizable Split Pane State
  const [leftWidth, setLeftWidth] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const [isDesktop, setIsDesktop] = useState(true);
  useEffect(() => {
    const checkDesktop = () => setIsDesktop(window.innerWidth >= 1024);
    checkDesktop();
    window.addEventListener("resize", checkDesktop);
    return () => window.removeEventListener("resize", checkDesktop);
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging || !containerRef.current) return;
    const containerRect = containerRef.current.getBoundingClientRect();
    const newWidth = ((e.clientX - containerRect.left) / containerRect.width) * 100;
    // Constrain between 20% and 80%
    setLeftWidth(Math.min(Math.max(newWidth, 20), 80));
  }, [isDragging]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    } else {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  // Compute previous step for change detection
  const prevStep = engine.currentIndex > 0 ? engine.steps[engine.currentIndex - 1] : null;

  // Check if database tab should be shown
  const hasDbSteps = engine.steps.some((s: any) => 'affectedTables' in s || 'collections' in s);

  // Check if there is a data structure for AlgorithmVisualizer
  const hasDataStructure = engine.currentStep?.heap?.some((obj: any) => 
    obj.type === "list" || obj.type === "Array" || obj.type.includes("[]") || obj.type.includes("vector") || 
    obj.structureKind === "graph" || obj.type === "Graph" || obj.structureKind === "matrix"
  );

  return (
    <div 
      ref={containerRef}
      className="flex min-h-0 flex-1 flex-col lg:flex-row"
    >
      <div 
        className="min-h-[40vh] lg:min-h-0 h-[40vh] lg:h-auto z-10 relative lg:flex-shrink-0 flex flex-col bg-[#010409]"
        style={{ width: isDesktop ? `${leftWidth}%` : '100%' }}
      >
        <div className="flex-1 min-h-0 relative">
          <EditorPanel
            code={code}
            onChange={onChangeCode}
            currentLine={currentLine}
            language={currentLanguage}
            errorLine={errorLine}
            errorMessage={errorMessage}
            onLineClick={(lineNumber: number) => {
              engine.goToLine(lineNumber);
            }}
          />
        </div>
      </div>

      {isDesktop && (
        <div className="w-0 relative z-50 flex items-center justify-center">
          <div 
            className="absolute -ml-1.5 w-3 h-full cursor-col-resize flex items-center justify-center group"
            onMouseDown={handleMouseDown}
          >
            <div className={`h-12 w-[1px] rounded-full transition-colors duration-150 ${isDragging ? 'bg-emerald-400' : 'bg-white/10 group-hover:bg-emerald-400/50'}`} />
          </div>
        </div>
      )}

      {/* Adding mt-4 on mobile since gap is removed from parent flex container */}
      <div className="flex flex-col min-h-[50vh] lg:min-h-0 relative z-10 rounded-t-3xl lg:rounded-none bg-[#010409] backdrop-blur-md shadow-inner overflow-hidden border-t border-white/5 flex-1 mt-4 lg:mt-0 lg:border-l lg:border-emerald-500/10">
        {/* Subtle grid pattern matching hero page */}
        <div
          className="absolute inset-0 opacity-[0.03] pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(rgba(0,230,118,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(0,230,118,0.5) 1px, transparent 1px)",
            backgroundSize: "26px 26px",
          }}
        />
        <div className="flex-1 min-h-0 relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              variants={fadeScaleVariant}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="absolute inset-0"
            >
              {activeTab === "database" ? (
                <DatabaseBoard
                  sqlStep={engine.currentStep && 'affectedTables' in engine.currentStep ? (engine.currentStep as QueryStep) : null}
                  nosqlStep={engine.currentStep && 'collections' in engine.currentStep ? (engine.currentStep as NoSQLStep) : null}
                  prevSqlStep={engine.currentIndex > 0 && 'affectedTables' in engine.steps[engine.currentIndex - 1] ? (engine.steps[engine.currentIndex - 1] as QueryStep) : null}
                  prevNosqlStep={engine.currentIndex > 0 && 'collections' in engine.steps[engine.currentIndex - 1] ? (engine.steps[engine.currentIndex - 1] as NoSQLStep) : null}
                  uiLanguage={uiLanguage}
                />
              ) : activeTab === "schema" && currentLanguage === "sql" ? (
                <ERDiagram code={code} />
              ) : activeTab === "algorithm" ? (
                <AlgorithmVisualizer step={engine.currentStep as ExecutionStep} activeSnippetId={activeSnippetId} uiLanguage={uiLanguage} prefersReducedMotion={prefersReducedMotion} colorblindMode={colorblindMode} />
              ) : activeTab === "tree" ? (
                <TreeVisualizer step={engine.currentStep as ExecutionStep} uiLanguage={uiLanguage} prefersReducedMotion={prefersReducedMotion} />
              ) : activeTab === "memory" ? (
                <MemoryBoard
                  step={engine.currentStep as ExecutionStep}
                  prevStep={prevStep as ExecutionStep | null}
                  consoleOutput={consoleOutput}
                />
              ) : activeTab === "split" ? (
                <div className="flex flex-col h-full">
                  <div className={`${hasDataStructure ? 'flex-1' : 'flex-[2]'} min-h-0 border-b border-white/10 flex flex-col`}>
                    <MemoryBoard
                      step={engine.currentStep as ExecutionStep}
                      prevStep={prevStep as ExecutionStep | null}
                    />
                  </div>
                  <div className={`${hasDataStructure ? 'flex-[1.5]' : 'h-[140px] shrink-0'} min-h-0`}>
                    <AlgorithmVisualizer step={engine.currentStep as ExecutionStep} activeSnippetId={activeSnippetId} uiLanguage={uiLanguage} prefersReducedMotion={prefersReducedMotion} colorblindMode={colorblindMode} />
                  </div>
                </div>
              ) : activeTab === "tests" ? (
                <TestsPanel
                  language={currentLanguage}
                  testCode={testCode}
                  onTestCodeChange={onTestCodeChange}
                  onRunTests={onRunTests}
                  isRunning={isTestingRunning}
                  result={testResult}
                />
              ) : (
                <CallTreeView step={engine.currentStep as ExecutionStep} allSteps={engine.steps as ExecutionStep[]} currentIndex={engine.currentIndex} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
        
        {/* Global Console Output (compact) */}
        {consoleOutput && (
          <div className="shrink-0 max-h-[140px] min-h-[40px] p-2 bg-[#010409]">
            <ConsoleOutput output={consoleOutput} />
          </div>
        )}

        {/* Panel Footer with Tabs */}
        <div className="flex items-center gap-1 px-3 pt-0 pb-0 bg-[#010409]/80 backdrop-blur-2xl border-t border-white/[0.06] mt-auto shrink-0 shadow-[0_-4px_20px_rgba(0,0,0,0.5)] overflow-visible relative z-50">
          <WorkspaceTab id="memory" label="Memory" icon={Layers} activeTab={activeTab} setActiveTab={setActiveTab} />
          <WorkspaceTab id="algorithm" label="Algorithm" icon={BarChart3} activeTab={activeTab} setActiveTab={setActiveTab} />
          <WorkspaceTab id="tree" label="Tree" icon={TreePine} activeTab={activeTab} setActiveTab={setActiveTab} />
          <WorkspaceTab id="calltree" label="Call Tree" icon={GitMerge} activeTab={activeTab} setActiveTab={setActiveTab} />
          
          {(activeTab === "database" || hasDbSteps) && (
            <WorkspaceTab id="database" label="Database" icon={Database} activeTab={activeTab} setActiveTab={setActiveTab} />
          )}
          
          {currentLanguage === "sql" && (
            <WorkspaceTab id="schema" label="Schema (ER)" icon={Database} activeTab={activeTab} setActiveTab={setActiveTab} />
          )}
          
          <WorkspaceTab id="split" label="Split View" icon={Layers} activeTab={activeTab} setActiveTab={setActiveTab} />
          <WorkspaceTab id="tests" label="Tests" icon={Beaker} activeTab={activeTab} setActiveTab={setActiveTab} />
          
          {editorBottomBar}
        </div>
      </div>
    </div>
  );
}
