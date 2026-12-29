"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Check } from "lucide-react";
import { AppHeader } from "./AppHeader";
import { EditorActionsBar } from "@/frontend/components/EditorActionsBar";
import { MainWorkspace } from "./MainWorkspace";
import { HeroLanding } from "./HeroLanding/index";

import { ComplexityCounterBar } from "@/frontend/components/ComplexityCounterBar";
import { useScreenRecorder } from "@/frontend/hooks/useScreenRecorder";

const BigOChart = dynamic(() => import("@/frontend/components/BigOChart").then((m) => m.BigOChart), { ssr: false });
const PredictMode = dynamic(() => import("@/frontend/components/PredictMode").then((m) => m.PredictMode), { ssr: false });
const CommandPalette = dynamic(() => import("@/frontend/components/CommandPalette").then((m) => m.CommandPalette), { ssr: false });
const DiffMode = dynamic(() => import("@/frontend/components/DiffMode").then((m) => m.DiffMode), { ssr: false });
const RaceMode = dynamic(() => import("@/frontend/components/RaceMode").then((m) => m.RaceMode), { ssr: false });
const DailyChallenge = dynamic(() => import("@/frontend/components/DailyChallenge").then((m) => m.DailyChallenge), { ssr: false });

import { runJsTrace } from "@/frontend/engines/jsEngine";
import { runPyodideTrace } from "@/frontend/engines/pyodideEngine";
import { runCppTrace } from "@/frontend/engines/cppEngine";
import { runJavaTrace } from "@/frontend/engines/javaEngine";
import { useVisualizerEngine } from "@/frontend/hooks/useVisualizerEngine";
import { runTraceEngine } from "@/backend/services/traceEngine";
import { executeSql } from "@/database/engines/sqlEngine";
import { executeNoSql } from "@/database/engines/nosqlEngine";
import { runAITrace } from "@/frontend/engines/aiEngine";
import { EXAMPLES } from "@/frontend/lib/index";
import type { ExecutionStep } from "@/frontend/types";
import type { AlgorithmSnippet } from "@/frontend/lib/algorithmSnippets";
import { Play, Pause, SkipForward, SkipBack, RotateCcw, Sparkles } from "lucide-react";
import { fadeScaleVariant } from "@/frontend/lib/motion/variants";

export interface CodeTraceAppProps {
  initialCode?: string;
  initialLang?: string;
  isEmbed?: boolean;
}

export function CodeTraceApp({ initialCode, initialLang, isEmbed = false }: CodeTraceAppProps = {}) {
  const [isStarted, setIsStarted] = useState(!!initialCode);
  const [showWorkspaces, setShowWorkspaces] = useState(!!initialCode);
  const [savedSnippets, setSavedSnippets] = useState<any[]>([]);
  const [selectedExampleId, setSelectedExampleId] = useState(EXAMPLES[0].id);
  const [currentLanguage, setCurrentLanguage] = useState(initialLang || EXAMPLES[0].language);
  const [code, setCode] = useState(initialCode || EXAMPLES[0].code);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorLine, setErrorLine] = useState<number | null>(null);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isAiMode, setIsAiMode] = useState(false);
  const [uiLanguage, setUiLanguage] = useState<"en" | "hi">("en");
  const [detailedExplanation, setDetailedExplanation] = useState<{en: string, hi: string} | null>(null);
  const [isExplaining, setIsExplaining] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [colorblindMode, setColorblindMode] = useState(false);
  const [isDiffModeOpen, setIsDiffModeOpen] = useState(false);
  const [isRaceModeOpen, setIsRaceModeOpen] = useState(false);
  const [isDailyChallengeOpen, setIsDailyChallengeOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [embedCopied, setEmbedCopied] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Testing State
  const [testCode, setTestCode] = useState("");
  const [isTestingRunning, setIsTestingRunning] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  
  const engine = useVisualizerEngine();
  const searchParams = useSearchParams();
  const { isRecording, startRecording, stopRecording } = useScreenRecorder();
  const hasHydratedSessionRef = useRef(false);
  const pendingAutoRunRef = useRef(false);

  // Accumulate console output from all steps up to the current index
  const accumulatedConsoleOutput = useMemo(() => {
    if (engine.steps.length === 0) return "";
    const outputs: string[] = [];
    for (let i = 0; i <= engine.currentIndex; i++) {
      const s = engine.steps[i] as any;
      if (s?.consoleOutput) {
        outputs.push(s.consoleOutput);
      }
    }
    return outputs.join("\n");
  }, [engine.steps, engine.currentIndex]);

  useEffect(() => {
    const sharedCode = searchParams.get("code");
    const lang = searchParams.get("lang") || "javascript";
    const autorun = searchParams.get("autorun");
    if (sharedCode) {
      try {
        let decoded = "";
        try {
          // New way: handle encodeURIComponent + btoa
          decoded = decodeURIComponent(atob(sharedCode));
        } catch {
          // Old way fallback
          decoded = atob(sharedCode);
        }
        setCode(decoded);
        setSelectedExampleId("custom");
        setCurrentLanguage(lang as any);
        setIsStarted(true);
        if (autorun === "1") {
          pendingAutoRunRef.current = true;
        }
      } catch (e) {
        console.error("Failed to decode shared code");
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (searchParams.get("start") === "true") {
      setIsStarted(true);
    }
  }, [searchParams]);

  // Restore session from localStorage if no URL params override it (skip in embed mode)
  useEffect(() => {
    if (isEmbed || typeof window === "undefined") {
      hasHydratedSessionRef.current = true;
      return;
    }
    if (!searchParams.get("code") && !searchParams.get("start") && !initialCode) {
      const savedState = localStorage.getItem("codetrace_session");
      if (savedState) {
        try {
          const parsed = JSON.parse(savedState);
          if (parsed.isStarted) {
            setIsStarted(true);
            if (parsed.code) setCode(parsed.code);
            if (parsed.currentLanguage) setCurrentLanguage(parsed.currentLanguage);
            if (parsed.selectedExampleId) setSelectedExampleId(parsed.selectedExampleId);
          }
        } catch (e) {
          console.error("Failed to parse saved session", e);
        }
      }
    }
    hasHydratedSessionRef.current = true;
  }, [searchParams, initialCode, isEmbed]);

  // Save session state only after initial hydration and never in embed mode
  useEffect(() => {
    if (isEmbed || !hasHydratedSessionRef.current || typeof window === "undefined") return;
    localStorage.setItem("codetrace_session", JSON.stringify({
      isStarted,
      code,
      currentLanguage,
      selectedExampleId
    }));
  }, [isStarted, code, currentLanguage, selectedExampleId, isEmbed]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`);
      });
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };

  const handleShare = async () => {
    try {
      // Try DB-backed short URL first (avoids base64 URL length limits for large snippets)
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, language: currentLanguage }),
      });
      if (res.ok) {
        const data = await res.json();
        const shortUrl = `${window.location.origin}${data.path}`;
        await navigator.clipboard.writeText(shortUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        return;
      }
    } catch {
      // Fall back to base64 query URL below
    }

    try {
      const encodedCode = btoa(encodeURIComponent(code));
      const url = new URL(window.location.href);
      url.searchParams.set("code", encodedCode);
      url.searchParams.set("lang", currentLanguage);
      url.searchParams.set("autorun", "1");

      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      console.error("Failed to copy share URL");
    }
  };

  const handleEmbed = () => {
    try {
      const encodedCode = btoa(encodeURIComponent(code));
      const origin = window.location.origin;
      const embedUrl = `${origin}/embed/live?code=${encodedCode}&lang=${currentLanguage}`;
      const iframeCode = `<iframe src="${embedUrl}" width="100%" height="600" style="border:1px solid #333; border-radius:8px; overflow:hidden;" allow="clipboard-write"></iframe>`;
      
      navigator.clipboard.writeText(iframeCode);
      setEmbedCopied(true);
      setTimeout(() => setEmbedCopied(false), 2000);
    } catch (e) {
      console.error("Failed to generate embed code");
    }
  };

  const engineRef = useRef(engine);
  engineRef.current = engine;
  const cmdPaletteRef = useRef(setIsCommandPaletteOpen);
  cmdPaletteRef.current = setIsCommandPaletteOpen;

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (e.key === "p" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        cmdPaletteRef.current(true);
      }
      if (e.key === " " && document.activeElement?.tagName !== "TEXTAREA" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        eng.isPlaying ? eng.pause() : eng.play();
      }
      if (e.key === "ArrowRight" && document.activeElement?.tagName !== "TEXTAREA") {
        eng.next();
      }
      if (e.key === "ArrowLeft" && document.activeElement?.tagName !== "TEXTAREA") {
        eng.prev();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  async function runWandboxFallback(sourceCode: string, language: string) {
    const res = await fetch("/api/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language, code: sourceCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      return {
        language,
        mode: "live" as const,
        steps: [] as ExecutionStep[],
        error: data?.error || `Execution service failed (${res.status}).`,
      };
    }

    const compileErr = data?.compile?.stderr?.trim() || "";
    const runStdout = data?.run?.stdout || "";
    const runStderr = data?.run?.stderr?.trim() || "";
    const exitCode = Number(data?.run?.code ?? 0);
    const hasError = Boolean(compileErr || runStderr || exitCode !== 0);
    const combinedOutput = [runStdout.trimEnd(), compileErr || runStderr].filter(Boolean).join("\n");
    const langLabel = language === "cpp" ? "C++" : language.charAt(0).toUpperCase() + language.slice(1);

    const step: ExecutionStep = {
      step: 1,
      line: 1,
      explanation: hasError
        ? {
            en: `${langLabel} ran via Wandbox with exit code ${exitCode}. Check the console output for compiler or runtime details.`,
            hi: `${langLabel} कोड Wandbox पर exit code ${exitCode} के साथ चला। विवरण console output में देखें।`,
          }
        : {
            en: `${langLabel} executed via Wandbox (exit code ${exitCode}). Step-by-step memory tracing requires a local/container sandbox, so final program output is shown in the console.`,
            hi: `${langLabel} कोड Wandbox पर चल गया (exit code ${exitCode})। Step-by-step memory tracing के लिए local/container sandbox चाहिए, इसलिए output console में दिखाया गया है।`,
          },
      stack: [],
      heap: [],
      systemLog: `Executed via Wandbox (exit code ${exitCode})`,
      consoleOutput: combinedOutput || `(Program exited with code ${exitCode} and produced no output.)`,
      counters: { comparisons: 0, swaps: 0, recursiveCalls: 0, arrayAccesses: 0 },
    };

    return {
      language,
      mode: "live" as const,
      steps: [step],
      error: compileErr || runStderr || undefined,
    };
  }

  function canUseServerLocalExec() {
    if (process.env.NEXT_PUBLIC_ENABLE_LOCAL_TRACE === "true") return true;
    if (typeof window === "undefined") return false;
    return window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
  }

  async function handleRun() {
    setIsRunning(true);
    setErrorMsg(null);
    setErrorLine(null);
    try {
      let trace;
      if (isAiMode) {
        trace = await runAITrace(code);
      } else if (currentLanguage === "python") {
        // Use browser Pyodide WASM directly on hosted deployments to avoid 403 console noise;
        // try local server tracer first on localhost (or when explicitly enabled).
        if (!canUseServerLocalExec()) {
          trace = await runPyodideTrace(code);
        } else {
          trace = await runTraceEngine(code, currentLanguage);
          if (
            (!trace.steps || trace.steps.length === 0) &&
            trace.error &&
            /disabled in production|failed to fetch|network|not found|ENOENT/i.test(trace.error)
          ) {
            trace = await runPyodideTrace(code);
          }
        }
      } else if (currentLanguage === "javascript" || currentLanguage === "typescript") {
        trace = await runJsTrace(code, currentLanguage);
      } else if (currentLanguage === "nosql") {
        trace = executeNoSql(code);
      } else if (currentLanguage === "cpp" || currentLanguage === "c") {
        if (!canUseServerLocalExec()) {
          trace = await runWandboxFallback(code, currentLanguage);
        } else {
          try {
            trace = await runCppTrace(code);
          } catch (err: any) {
            if (/disabled in production/i.test(err?.message || "")) {
              trace = await runWandboxFallback(code, currentLanguage);
            } else {
              throw err;
            }
          }
        }
      } else if (currentLanguage === "java") {
        if (!canUseServerLocalExec()) {
          trace = await runWandboxFallback(code, "java");
        } else {
          try {
            trace = await runJavaTrace(code);
          } catch (err: any) {
            if (/disabled in production/i.test(err?.message || "")) {
              trace = await runWandboxFallback(code, "java");
            } else {
              throw err;
            }
          }
        }
      } else if (currentLanguage === "sql") {
        trace = await executeSql(code);
      } else {
        // Use AI trace for languages without a dedicated local/WASM engine (e.g. Go, Rust)
        trace = await runAITrace(code);
      }
      
      const errorMsgStr = trace.error || null;
      if (errorMsgStr) {
        setErrorMsg(errorMsgStr);
        // Try to parse line number
        const match = errorMsgStr.match(/(?:line\s+|:)(\d+)/i);
        if (match && match[1]) {
          setErrorLine(parseInt(match[1], 10));
        }
      }
      engine.setSteps(trace.steps as any);
    } catch (err: any) {
      const errorMsgStr = err?.message ?? "Failed to run code.";
      setErrorMsg(errorMsgStr);
      const match = errorMsgStr.match(/(?:line\s+|:)(\d+)/i);
      if (match && match[1]) {
        setErrorLine(parseInt(match[1], 10));
      }
    } finally {
      setIsRunning(false);
    }
  }

  // Trigger autorun once URL-decoded code and language are committed to state
  useEffect(() => {
    if (pendingAutoRunRef.current && isStarted && code) {
      pendingAutoRunRef.current = false;
      handleRun();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStarted, code, currentLanguage]);

  async function handleRunTests() {
    setIsTestingRunning(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: currentLanguage,
          code: code,
          testCode: testCode,
        }),
      });
      const data = await res.json();
      setTestResult(data);
    } catch (err) {
      console.error(err);
      setTestResult({
        run: { code: 1, stderr: "Failed to connect to execution engine.", stdout: "" },
      });
    } finally {
      setIsTestingRunning(false);
    }
  }

  // Clear detailed explanation when step changes
  useEffect(() => {
    setDetailedExplanation(null);
  }, [engine.currentIndex]);

  async function handleAiExplain() {
    if (!engine.currentStep) return;
    setIsExplaining(true);
    try {
      const res = await fetch("/api/ai-explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          language: currentLanguage,
          step: engine.currentStep
        })
      });
      const data = await res.json();
      if (data.explanation) {
        setDetailedExplanation(data.explanation);
      } else {
        console.error("AI Explain failed:", data.error);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsExplaining(false);
    }
  }

  const loadWorkspaces = async () => {
    setShowWorkspaces(true);
    try {
      const res = await fetch("/api/snippets");
      if (res.ok) {
        const data = await res.json();
        setSavedSnippets(data.snippets || []);
      }
    } catch(e) {
      console.error(e);
    }
  };

  const commands = [
    { id: "play", name: "Play Execution", icon: <Play size={16} />, action: engine.play },
    { id: "pause", name: "Pause Execution", icon: <Pause size={16} />, action: engine.pause },
    { id: "next", name: "Next Step", icon: <SkipForward size={16} />, action: engine.next },
    { id: "prev", name: "Previous Step", icon: <SkipBack size={16} />, action: engine.prev },
    { id: "reset", name: "Reset Execution", icon: <RotateCcw size={16} />, action: engine.reset },
    { id: "run", name: "Run Code", icon: <Sparkles size={16} />, action: handleRun },
  ];

  const handleStart = (customCode?: any, customLang?: string) => {
    if (typeof customCode === "string" && customCode) {
      setCode(customCode);
      setCurrentLanguage((customLang || "javascript") as any);
      setSelectedExampleId("custom");
    }
    setIsStarted(true);
  };

  if (!isStarted) {
    return <HeroLanding onStart={handleStart} />;
  }

  return (
    <main className="flex lg:h-screen min-h-screen w-full max-w-full overflow-x-hidden flex-col text-white/90 relative">
      <AppHeader
        isEmbed={isEmbed}
        selectedExampleId={selectedExampleId}
        currentLanguage={currentLanguage}
        code={code}
        isRunning={isRunning}
        isPlaying={engine.isPlaying}
        isAiMode={isAiMode}
        onToggleAiMode={() => setIsAiMode(!isAiMode)}
        onBackToHome={() => setIsStarted(false)}
        onLanguageChange={(id, lang, newCode) => {
          setSelectedExampleId(id);
          setCurrentLanguage(lang as any);
          setCode(newCode);
          setIsRunning(false);
          setErrorMsg(null);
          setErrorLine(null);
          engine.setSteps([]);
        }}
        onRun={handleRun}
        onLoadWorkspaces={loadWorkspaces}
        engine={engine}
        uiLanguage={uiLanguage}
        setUiLanguage={setUiLanguage}
        prefersReducedMotion={prefersReducedMotion}
        onToggleReducedMotion={() => setPrefersReducedMotion(!prefersReducedMotion)}
        colorblindMode={colorblindMode}
        onToggleColorblindMode={() => setColorblindMode(!colorblindMode)}
        onOpenDiffMode={() => setIsDiffModeOpen(true)}
        onOpenRaceMode={() => setIsRaceModeOpen(true)}
        onSnippetSelect={(snippet: AlgorithmSnippet) => {
          setCode(snippet.code);
          setSelectedExampleId(snippet.language);
          setCurrentLanguage(snippet.language as any);
          setErrorMsg(null);
          setErrorLine(null);
          engine.setSteps([]);
        }}
      />

      {errorMsg && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="rounded-lg border border-accentRed/40 bg-accentRed/10 px-3 py-2 text-xs text-accentRed">
          {errorMsg}
        </motion.div>
      )}

      {engine.steps.length > 0 && (
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2 lg:gap-3 relative z-10 w-full max-w-full px-2 sm:px-3 py-1.5">
          <div className="flex-1 min-w-0 bg-[#010409]/60 backdrop-blur-xl rounded-xl border border-white/10 px-3 sm:px-4 min-h-[40px] shadow-[0_4px_20px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.05)] text-[12px] text-white/90 font-medium relative flex flex-col justify-center w-full">
            <div className="flex justify-between items-center gap-3 py-1.5 min-w-0">
              <div className="flex-1 min-w-0 truncate">
                {engine.currentStep ? (engine.currentStep.explanation?.[uiLanguage] || engine.currentStep.explanation?.en || "Executing step...") : "Run your code to start stepping through it."}
              </div>
              {engine.currentStep && (
                <button 
                  onClick={handleAiExplain}
                  disabled={isExplaining}
                  className="flex items-center shrink-0 h-7 gap-1.5 px-3 bg-[#00E676]/10 text-[#00E676] hover:bg-[#00E676]/20 rounded-md text-[11px] font-bold whitespace-nowrap transition-all border border-[#00E676]/30 shadow-[0_0_10px_rgba(0,230,118,0.1)] hover:shadow-[0_0_15px_rgba(0,230,118,0.25)]"
                  title="Explain this step in detail"
                >
                  {isExplaining ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                  Explain
                </button>
              )}
            </div>
            
            {/* Detailed Explanation rendering */}
            <AnimatePresence>
              {detailedExplanation && (
                <motion.div
                  initial={{ opacity: 0, height: 0, marginTop: 0 }}
                  animate={{ opacity: 1, height: "auto", marginTop: 12 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  className="border-t border-white/10 pt-3 text-[14px] text-white/90 leading-relaxed overflow-hidden"
                >
                  <div className="flex items-center gap-2 mb-2 text-accentBlue/70 text-xs uppercase font-bold tracking-wider">
                    <Sparkles size={12} /> AI Detailed Analysis
                  </div>
                  {detailedExplanation[uiLanguage] || detailedExplanation.en}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full lg:w-auto min-w-0">
            <ComplexityCounterBar 
              counters={engine.currentStep && 'counters' in engine.currentStep ? engine.currentStep.counters : undefined} 
              history={engine.steps.slice(0, engine.currentIndex + 1).map((s: any) => 'counters' in s ? s.counters : undefined).filter(Boolean) as any}
            />
            <BigOChart
              history={engine.steps.slice(0, engine.currentIndex + 1).map((s: any) => 'counters' in s ? s.counters : undefined).filter(Boolean) as any}
            />
          </div>
        </div>
      )}

        <MainWorkspace
        activeSnippetId={selectedExampleId}
        editorBottomBar={
          <EditorActionsBar
            onOpenDailyChallenge={() => setIsDailyChallengeOpen(true)}
            isRecording={isRecording}
            onStartRecording={startRecording}
            onStopRecording={stopRecording}
            copied={copied}
            handleShare={handleShare}
            embedCopied={embedCopied}
            handleEmbed={handleEmbed}
            isFullscreen={isFullscreen}
            toggleFullscreen={toggleFullscreen}
          />
        }
        code={code}
        onChangeCode={(newCode) => {
          setCode(newCode);
          if (errorMsg) setErrorMsg(null);
          if (errorLine) setErrorLine(null);
        }}
        currentLine={engine.currentStep && 'line' in engine.currentStep ? engine.currentStep.line : null}
        currentLanguage={currentLanguage}
        engine={engine}
        errorLine={errorLine}
        errorMessage={errorMsg}
        consoleOutput={accumulatedConsoleOutput}
        testCode={testCode}
        onTestCodeChange={setTestCode}
        onRunTests={handleRunTests}
        isTestingRunning={isTestingRunning}
        testResult={testResult}
        uiLanguage={uiLanguage}
        prefersReducedMotion={prefersReducedMotion}
        colorblindMode={colorblindMode}
      />



      
      {engine.showPredictMode && (
        <PredictMode onContinue={engine.resolvePredictMode} variableContext={engine.currentStep?.explanation?.[uiLanguage] || engine.currentStep?.explanation?.en} />
      )}

      <CommandPalette isOpen={isCommandPaletteOpen} onClose={() => setIsCommandPaletteOpen(false)} commands={commands} />

      <AnimatePresence>
        {showWorkspaces && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md"
          >
            <motion.div 
              variants={fadeScaleVariant} initial="hidden" animate="visible" exit="exit"
              className="w-[500px] max-w-full rounded-2xl border border-white/10 bg-[#0a0a0a]/90 p-6 shadow-[0_0_40px_rgba(0,0,0,0.8)] backdrop-blur-xl"
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold tracking-tight text-white">My Workspaces</h2>
                <button onClick={() => setShowWorkspaces(false)} className="text-white/40 hover:text-white transition-colors rounded-full hover:bg-white/10 p-1">
                  &times;
                </button>
              </div>
              <div className="flex flex-col gap-3 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                {savedSnippets.length === 0 ? (
                  <div className="text-center text-sm text-white/40 py-8 font-medium">No saved workspaces yet.</div>
                ) : (
                  savedSnippets.map((s: any) => (
                    <motion.button 
                      whileHover={{ scale: 1.01, x: 2 }} whileTap={{ scale: 0.99 }}
                      key={s.id} 
                      className="text-left rounded-xl border border-white/5 bg-white/5 p-4 hover:border-accentBlue/40 hover:bg-white/10 transition-all duration-200 group relative overflow-hidden"
                      onClick={() => { setCode(s.code); setCurrentLanguage(s.language); setSelectedExampleId("custom"); setShowWorkspaces(false); }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-accentBlue/0 via-accentBlue/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                      <div className="font-semibold text-sm text-white/90 group-hover:text-white relative z-10">{s.title}</div>
                      <div className="text-xs font-medium text-white/40 mt-1.5 flex justify-between relative z-10">
                        <span className="capitalize text-accentBlue/70">{s.language}</span>
                        <span>{new Date(s.createdAt).toLocaleDateString()}</span>
                      </div>
                    </motion.button>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <DiffMode
        isOpen={isDiffModeOpen}
        onClose={() => setIsDiffModeOpen(false)}
        language={currentLanguage}
        colorblindMode={colorblindMode}
        prefersReducedMotion={prefersReducedMotion}
      />
      <RaceMode
        isOpen={isRaceModeOpen}
        onClose={() => setIsRaceModeOpen(false)}
        language={currentLanguage}
        colorblindMode={colorblindMode}
        prefersReducedMotion={prefersReducedMotion}
      />
      
      <DailyChallenge 
        isOpen={isDailyChallengeOpen}
        onClose={() => setIsDailyChallengeOpen(false)}
      />
    </main>
  );
}
