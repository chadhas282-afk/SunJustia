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