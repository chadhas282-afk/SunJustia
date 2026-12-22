import { useState, useRef, useEffect } from "react";
import { 
  Moon, 
  Sun, 
  Mic, 
  MicOff, 
  Scale, 
  BookOpen, 
  Download, 
  Save, 
  Loader2, 
  CheckCircle2, 
  Gavel, 
  Briefcase, 
  User as UserIcon, 
  FileText 
} from "lucide-react";
import ReactMarkdown from "react-markdown";

type Role = "CLIENT" | "LAWYER" | "JUDGE";

interface SectionMapping {
  bns_section: string;
  ipc_section: string;
  change_explanation: string;
}

interface AnalysisResult {
  legalAdvice: string;
  applicableSections: SectionMapping[];
}

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  [index: number]: SpeechRecognitionResultItem;
}

interface SpeechRecognitionResultList {
  length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function App() {
  const [role, setRole] = useState<Role | null>(null);
  const [caseFacts, setCaseFacts] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"BNS" | "IPC">("BNS");
  
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [draftContent, setDraftContent] = useState("");
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const handleSelectRole = (selectedRole: Role | null) => {
    setRole(selectedRole);
    setCaseFacts("");
    setAnalysisResult(null);
    setDraftContent("");
  };

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [isDarkMode]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const windowWithSpeech = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstance;
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      };
      const SpeechRecognition = windowWithSpeech.SpeechRecognition || windowWithSpeech.webkitSpeechRecognition;
      if (SpeechRecognition) {
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = true;
        recognitionRef.current.interimResults = true;
        recognitionRef.current.lang = "en-IN";

        recognitionRef.current.onresult = (event: SpeechRecognitionEvent) => {
          let finalTranscript = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += transcript + " ";
            }
          }
          if (finalTranscript) {
            setCaseFacts((prev) => prev + finalTranscript);
          }
        };

        recognitionRef.current.onerror = () => setIsRecording(false);
        recognitionRef.current.onend = () => setIsRecording(false);
      }
    }
  }, []);

  const toggleRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
    } else {
      recognitionRef.current?.start();
      setIsRecording(true);
    }
  };

  const handleAnalyzeCase = async () => {
    if (!caseFacts.trim()) return;
    setIsLoading(true);

    const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

    try {
      const consultRes = await fetch(`${API_BASE}/api/v1/legal/consult`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: caseFacts }),
      });
      
      if (!consultRes.ok) {
        throw new Error(`Consult request failed: ${consultRes.statusText}`);
      }

      const consultData = await consultRes.json();
      setAnalysisResult({
        legalAdvice: consultData.advice || "No advice returned.",
        applicableSections: consultData.applicable_sections || [],
      });
      
      const draftRes = await fetch(`${API_BASE}/api/v1/documents/draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          doc_type: role === "CLIENT" ? "AFFIDAVIT" : "LEGAL_NOTICE", 
          case_facts: caseFacts 
        }),
      });
      
      if (!draftRes.ok) {
        throw new Error(`Draft request failed: ${draftRes.statusText}`);
      }

      const draftData = await draftRes.json();
      setDraftContent(draftData.markdown_draft || "");

    } catch (error) {
      console.error("Error analyzing case:", error);
      setTimeout(() => {
        setAnalysisResult({
          legalAdvice: "There was an error connecting to the backend server. Displaying fallback advice: Under the new Bhartiya Nyaya Sanhita (BNS), 2023, the provisions regarding financial fraud have been significantly updated to include broader digital contexts. It is advised to file a formal complaint under Section 318 of the BNS immediately. Ensure all transaction records are documented and presented as evidence.",
          applicableSections: [
            {
              bns_section: "Section 318, BNS",
              ipc_section: "Section 420, IPC",
              change_explanation: "Cheating and dishonestly inducing delivery of property. The new law has streamlined the definition and tightened penal consequences for digital frauds."
            },
            {
              bns_section: "Section 316, BNS",
              ipc_section: "Section 406, IPC",
              change_explanation: "Criminal breach of trust. Penalties have been made more severe for repeat offenders under BNS."
            }
          ]
        });
        setDraftContent("# Legal Notice\n\n**To:** The Accused\n\n**Subject:** Legal notice for financial fraud under Section 318 of BNS, 2023.\n\nSir/Madam,\n\nUnder instructions from my client, I hereby serve upon you the following legal notice:\n\n1. That you have unlawfully retained the sum of money.\n2. You are hereby called upon to return the said amount within 15 days of the receipt of this notice.\n\n*This is an AI generated draft for reference.*");
        setIsLoading(false);
      }, 1500);
      return;
    }

    setIsLoading(false);
  };

  const handleExportPDF = async () => {
    if (!draftContent) return;
    setIsExporting(true);
    
    const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

    try {
      const res = await fetch(`${API_BASE}/api/v1/documents/export-pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown_content: draftContent }),
      });
      
      if (!res.ok) throw new Error("Failed to export PDF");
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "SunJustia_Draft.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (error) {
      console.error("PDF Export failed:", error);
    } finally {
      setIsExporting(false);
    }
  };

  if (!role) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col items-center justify-center p-6 selection:bg-amber-500/30 selection:text-amber-200">
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.02]">
          <Scale className="w-[800px] h-[800px] text-zinc-900 dark:text-zinc-100" />
        </div>
        
        <div className="z-10 text-center mb-12">
          <img 
            src="/logo.png" 
            alt="SunJustia Logo" 
            className="w-24 h-24 rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-800 mx-auto mb-8 object-contain" 
          />
          <h1 className="text-4xl md:text-5xl font-bold text-zinc-900 dark:text-zinc-100 mb-4 tracking-tight">
            Welcome to SunJustia <span className="text-amber-500">AI</span>
          </h1>
          <p className="text-lg text-zinc-600 dark:text-zinc-400">Please select your role to configure your workspace.</p>
        </div>

        <div className="z-10 flex flex-col sm:flex-row gap-6">
          {(["CLIENT", "LAWYER", "JUDGE"] as Role[]).map((r) => (
            <button
              key={r}
              onClick={() => handleSelectRole(r)}
              className="flex flex-col items-center gap-4 p-8 bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 rounded-2xl hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:border-amber-500/50 hover:shadow-2xl hover:shadow-amber-500/10 transition-all duration-300 w-full sm:w-48 group cursor-pointer"
            >
              <div className="p-4 bg-zinc-50 dark:bg-zinc-950 rounded-xl group-hover:text-amber-500 text-zinc-600 dark:text-zinc-400 transition-colors border border-zinc-200 dark:border-zinc-800 group-hover:border-amber-500/30">
                {r === "CLIENT" && <UserIcon className="w-8 h-8" />}
                {r === "LAWYER" && <Briefcase className="w-8 h-8" />}
                {r === "JUDGE" && <Gavel className="w-8 h-8" />}
              </div>
              <span className="font-bold text-zinc-800 dark:text-zinc-200 capitalize tracking-wide text-lg">{r.toLowerCase()}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 font-sans selection:bg-amber-500/30 selection:text-amber-200 flex flex-col">
      
      <header className="sticky top-0 z-50 w-full border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/80 backdrop-blur-md">
        <div className="container mx-auto px-6 h-20 flex items-center justify-between">
          
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-500/10 rounded-xl">
              <img 
                src="/logo.png" 
                alt="SunJustia Logo" 
                className="w-8 h-8 rounded-md object-contain" 
              />
            </div>
            <span className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              SunJustia <span className="text-amber-500 font-normal">AI</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-2 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
              aria-label="Toggle dark mode"
            >
              {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button 
              onClick={() => handleSelectRole(null)}
              className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors text-sm font-medium cursor-pointer"
            >
              Switch Role ({role.toLowerCase()})
            </button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8 flex-1 flex flex-col lg:flex-row gap-8 min-h-0">
        
        <div className="w-full lg:w-1/2 flex flex-col gap-6 h-full">
          
          <section className="bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-2xl relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
            
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 mb-4 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-amber-500" />
              Case Facts & Query Search
            </h2>
            
            <div className="relative">
              <textarea
                value={caseFacts}
                onChange={(e) => setCaseFacts(e.target.value)}
                placeholder="Dictate or type your case facts, incidents, or legal queries here. Our AI will analyze them against the new BNS framework..."
                className="w-full h-40 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 pr-14 resize-none focus:outline-none focus:ring-2 focus:ring-amber-500/50 text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-500 transition-all shadow-inner"
              />
              
              <button
                onClick={toggleRecording}
                className={`absolute bottom-4 right-4 p-3 rounded-xl transition-all duration-300 shadow-lg cursor-pointer ${
                  isRecording 
                    ? "bg-red-500 text-white animate-pulse shadow-red-500/20" 
                    : "bg-zinc-100 dark:bg-zinc-800 text-amber-400 hover:bg-zinc-200 dark:hover:bg-zinc-700 hover:scale-105"
                }`}
                title={isRecording ? "Stop Recording" : "Start Voice Dictation"}
              >
                {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
            </div>
            
            <button
              onClick={handleAnalyzeCase}
              disabled={isLoading || !caseFacts.trim()}
              className="mt-6 w-full flex items-center justify-center gap-3 py-4 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-zinc-950 font-bold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-amber-500/20 transform hover:-translate-y-0.5 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Analyzing Legal Nuances...
                </>
              ) : (
                <>
                  <Scale className="w-5 h-5" />
                  Analyze Case & Generate Draft
                </>
              )}
            </button>
          </section>

          {analysisResult && (
            <div className="flex-1 flex flex-col gap-6 overflow-hidden animate-in slide-in-from-bottom-8 duration-700 fade-in">
              
              <section className="bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-2xl flex-shrink-0">
                <div className="flex border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/50">
                  <button 
                    onClick={() => setActiveTab("BNS")} 
                    className={`flex-1 py-4 text-sm font-semibold tracking-wide transition-colors cursor-pointer ${
                      activeTab === "BNS" ? "text-amber-500 border-b-2 border-amber-500 bg-white dark:bg-zinc-900/50" : "text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
                    }`}
                  >
                    BNS (New Law)
                  </button>
                  <button 
                    onClick={() => setActiveTab("IPC")} 
                    className={`flex-1 py-4 text-sm font-semibold tracking-wide transition-colors cursor-pointer ${
                      activeTab === "IPC" ? "text-amber-500 border-b-2 border-amber-500 bg-white dark:bg-zinc-900/50" : "text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
                    }`}
                  >
                    IPC (Historical)
                  </button>
                </div>
                
                <div className="p-5 max-h-[250px] overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-transparent">
                  <ul className="space-y-4">
                    {analysisResult.applicableSections.length > 0 ? (
                      analysisResult.applicableSections.map((sec, idx) => (
                        <li key={idx} className="bg-zinc-50 dark:bg-zinc-950/50 border border-zinc-200 dark:border-zinc-800 p-4 rounded-xl relative overflow-hidden group hover:border-amber-500/30 transition-colors">
                          <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-500/50 group-hover:bg-amber-500 transition-colors" />
                          <div className="font-bold text-amber-500 dark:text-amber-400 flex items-center gap-2 mb-2">
                            <CheckCircle2 className="w-4 h-4 text-amber-500" />
                            {activeTab === "BNS" ? sec.bns_section : sec.ipc_section}
                          </div>
                          <div className="text-zinc-600 dark:text-zinc-400 text-sm leading-relaxed pl-6">
                            <span className="text-zinc-700 dark:text-zinc-300 font-medium mr-2">Context:</span> 
                            {sec.change_explanation}
                          </div>
                        </li>
                      ))
                    ) : (
                      <li className="text-center text-zinc-500 py-4 italic">No specific sections identified.</li>
                    )}
                  </ul>
                </div>
              </section>

              <section className="bg-gradient-to-br from-amber-500/10 to-transparent border border-amber-500/20 rounded-2xl p-6 flex-1 overflow-y-auto shadow-2xl scrollbar-thin scrollbar-thumb-amber-500/20 scrollbar-track-transparent">
                <h3 className="font-bold text-amber-500 mb-4 flex items-center gap-2">
                  <Sun className="w-5 h-5" /> AI Legal Analysis (Bilingual)
                </h3>
                <div className="prose dark:prose-invert prose-amber max-w-none prose-p:leading-relaxed prose-p:text-zinc-700 dark:prose-p:text-zinc-300 prose-headings:text-amber-500 dark:prose-headings:text-amber-400 text-sm">
                  <ReactMarkdown>{analysisResult.legalAdvice}</ReactMarkdown>
                </div>
              </section>

            </div>
          )}
        </div>

        <div className="w-full lg:w-1/2 h-full flex flex-col bg-zinc-100 dark:bg-zinc-900 rounded-3xl overflow-hidden shadow-2xl border border-zinc-200 dark:border-zinc-800 relative shadow-amber-500/5 min-h-[500px]">
          
          <div className="h-16 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between px-6 flex-shrink-0">
            <div className="flex items-center gap-3 text-zinc-900 dark:text-zinc-100">
              <FileText className="w-5 h-5 text-amber-500" />
              <h2 className="font-bold tracking-wide">Court-Ready Draft</h2>
            </div>
            
            <div className="flex gap-3">
              <button className="flex items-center gap-2 px-4 py-2 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-700 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors text-sm font-medium border border-zinc-300 dark:border-zinc-700 cursor-pointer">
                <Save className="w-4 h-4" /> 
                <span className="hidden sm:inline">Save Draft</span>
              </button>
              <button 
                onClick={handleExportPDF}
                disabled={isExporting || !draftContent}
                className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded-lg transition-colors text-sm font-bold shadow-lg disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
              >
                {isExporting ? <Loader2 className="w-4 h-4 animate-spin text-zinc-950" /> : <Download className="w-4 h-4 text-zinc-950" />}
                <span className="hidden sm:inline">{isExporting ? "Exporting..." : "Export PDF"}</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950 p-8 sm:p-12 relative scrollbar-thin scrollbar-thumb-zinc-300 dark:scrollbar-thumb-zinc-800 scrollbar-track-transparent">
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.03]">
              <Scale className="w-96 h-96 text-zinc-900 dark:text-zinc-100" />
            </div>

            {isLoading && (
              <div className="absolute inset-0 bg-zinc-50/95 dark:bg-zinc-950/95 flex flex-col items-center justify-center z-20 animate-in fade-in duration-300 rounded-b-3xl">
                <img 
                  src="/logo.png" 
                  alt="SunJustia Logo" 
                  className="w-24 h-24 rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-800 mb-8 animate-pulse object-contain" 
                />
                <h3 className="text-2xl font-bold tracking-wider text-amber-500 mb-2 animate-pulse">SUN is checking the LAW books...</h3>
                <p className="text-zinc-600 dark:text-zinc-400">Cross-referencing BNS and IPC sections for your case</p>
              </div>
            )}

            {draftContent ? (
              <textarea
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                className="w-full min-h-full bg-transparent resize-none focus:outline-none text-zinc-900 dark:text-zinc-100 font-serif leading-loose text-base"
                style={{ 
                  backgroundImage: isDarkMode 
                    ? "repeating-linear-gradient(transparent, transparent 31px, rgba(255,255,255,0.05) 31px, rgba(255,255,255,0.05) 32px)" 
                    : "repeating-linear-gradient(transparent, transparent 31px, #e5e7eb 31px, #e5e7eb 32px)",
                  backgroundAttachment: "local",
                  lineHeight: "32px",
                  paddingTop: "4px"
                }}
              />
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-zinc-600 dark:text-zinc-400 font-serif text-center px-10 gap-4">
                <div className="w-20 h-20 bg-zinc-200 dark:bg-zinc-800 rounded-full flex items-center justify-center mb-4">
                  <FileText className="w-8 h-8 text-zinc-600 dark:text-zinc-400" />
                </div>
                <p className="text-xl">Your drafted legal document will seamlessly appear here.</p>
                <p className="text-sm">Provide your case facts and click &apos;Analyze Case&apos; to generate a formal, editable draft formatted for the Indian judicial system.</p>
              </div>
            )}
          </div>
        </div>

      </main>
    </div>
  );
}