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