import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  FileText, Folder, HardDrive, Cpu, Activity, 
  Mic, MicOff, Terminal as TerminalIcon, 
  Command, Layers, X, Globe, MessageSquare, 
  Monitor, Power, FileSpreadsheet, PlayCircle, Settings, ArrowDown,
  ChevronUp, ChevronDown, ChevronsUp, ChevronsDown,
  Clock, Timer, Calendar,
  ArrowLeft, ArrowRight, ArrowUp,
  Trash2, AlertTriangle, Filter, Youtube, Video,
  FolderPlus, Check, Plus, FilePlus,
  Play, Pause, Volume2, VolumeX, Square,
  RefreshCw, Cloud, Share2
} from 'lucide-react';
import { processVoiceCommand } from './services/geminiService';
import { SystemActionType, VirtualFile, ScheduledTask, SyncDirection } from './types';
import { generateExcel, generatePPT } from './utils/automation';

// --- Utility Components ---

const Panel = ({ title, children, className = "" }: { title: string, children: React.ReactNode, className?: string }) => (
  <div className={`glass-panel p-4 flex flex-col h-full bg-black/60 border-[#00f2ff]/20 ${className}`}>
    <div className="flex items-center justify-between mb-4 border-b border-[#00f2ff]/10 pb-2">
      <h3 className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
        <Layers size={14} className="text-[#00f2ff]" />
        {title}
      </h3>
      <div className="flex gap-1">
        <div className="w-2 h-2 rounded-full bg-[#00f2ff]/20"></div>
        <div className="w-2 h-2 rounded-full bg-[#00f2ff]/50"></div>
      </div>
    </div>
    <div className="flex-1 overflow-auto">
      {children}
    </div>
  </div>
);

// --- Main Application ---

export default function App() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [logs, setLogs] = useState<string[]>(["SYSTEM BOOT SEQUENCES COMPLETE...", "AMO OS v1.0.0 READY.", "WAITING FOR INPUT..."]);
  const [files, setFiles] = useState<VirtualFile[]>([
    { id: '1', name: 'Reports', type: 'folder', size: '-', lastModified: '2026-05-04' },
    { id: '2', name: 'sales_data', type: 'file', extension: 'xlsx', size: '12KB', lastModified: '2026-05-03' },
    { id: '3', name: 'strategy_v2', type: 'file', extension: 'pptx', size: '4.5MB', lastModified: '2026-05-01' },
    { id: '4', name: 'system_log', type: 'file', extension: 'txt', size: '2KB', lastModified: '2026-05-04' },
    { id: '10', name: 'YouTube Stream', type: 'file', extension: 'url', size: '-', lastModified: '2026-05-04' },
  ]);
  const [operating, setOperating] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(80);
  const [fileSearch, setFileSearch] = useState("");
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [draggedFileId, setDraggedFileId] = useState<string | null>(null);
  const [syncConfig, setSyncConfig] = useState<{
    mode: SyncDirection;
    active: boolean;
    status: 'idle' | 'syncing' | 'error';
    directoryHandle: FileSystemDirectoryHandle | null;
  }>({
    mode: 'TWO_WAY',
    active: false,
    status: 'idle',
    directoryHandle: null
  });
  const [sortBy, setSortBy] = useState<'name' | 'size' | 'date'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [isCreatingFile, setIsCreatingFile] = useState(false);
  const [newFileName, setNewFileName] = useState("");
  const [newFileExt, setNewFileExt] = useState("txt");
  const [tasks, setTasks] = useState<ScheduledTask[]>([]);
  const [isUrdu, setIsUrdu] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{isOpen: boolean, id: string | null, name: string}>({
    isOpen: false,
    id: null,
    name: ''
  });
  const [actionConfirm, setActionConfirm] = useState<{
    isOpen: boolean,
    title: string,
    message: string,
    onConfirm: () => void,
    confirmText: string
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
    confirmText: ''
  });
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showLeftSidebar, setShowLeftSidebar] = useState(true);
  const [showRightSidebar, setShowRightSidebar] = useState(true);
  const [config, setConfig] = useState({
    sensitivity: 85,
    responseMode: 'concise',
    autoApprove: true,
    voiceEnabled: true,
    voicePitch: 1.0,
    voiceRate: 1.0
  });
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);

  const t = {
    ops: isUrdu ? "حالیہ مہمات" : "Recent Operations",
    controllers: isUrdu ? "فعال کنٹرولرز" : "Active Controllers",
    guard: isUrdu ? "حفاظتی شیلڈ" : "Shell Guard",
    guardDesc: isUrdu ? "حذف کرنے کی کمانڈز کے لیے دستی تصدیق ضروری ہے۔" : "Voice commands requiring deletions must be manually confirmed in the secure buffer.",
    listening: isUrdu ? "بات چیت سن رہا ہوں..." : "Listening for instruction...",
    import: isUrdu ? "پی سی سے لائیں" : "IMPORT FROM PC",
    search: isUrdu ? "فائل تلاش کریں..." : "Search files...",
    scheduler: isUrdu ? "ٹاسک شیڈولر" : "Task Scheduler",
    noTasks: isUrdu ? "کوئی ٹاسک شیڈول نہیں ہے۔" : "No tasks scheduled.",
    settings: isUrdu ? "سسٹم کنفیگ" : "SYSTEM_CONFIG",
    sync: isUrdu ? "تبدیلی محفوظ کریں" : "Sync Configuration"
  };

  const scrollToBottom = () => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const isUrduText = (text: string) => {
    const urduPattern = /[\u0600-\u06FF]/;
    return urduPattern.test(text);
  };

  const speak = (text: string) => {
    if (!config.voiceEnabled) return;
    
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    
    // Find a Urdu or sleek voice
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find(v => 
      v.lang.includes('ur') || 
      v.name.includes('Google US English') || 
      v.name.includes('Natural')
    );
    
    if (preferredVoice) utterance.voice = preferredVoice;
    utterance.lang = preferredVoice?.lang || 'ur-PK';
    utterance.pitch = config.voicePitch;
    utterance.rate = config.voiceRate;
    utterance.volume = 1.0;
    
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    // Task Scheduler Runner
    const interval = setInterval(() => {
      const now = new Date();
      setTasks(prev => prev.map(task => {
        if (task.status === 'PENDING' && new Date(task.time) <= now) {
          handleCommand(task.command);
          return { ...task, status: 'EXECUTED' as const };
        }
        return task;
      }));
    }, 10000); // Check every 10 seconds

    return () => clearInterval(interval);
  }, [tasks]);

  useEffect(() => {
    // Setup Speech Recognition if available
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      
      recognitionRef.current.onresult = (event: any) => {
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            const text = event.results[i][0].transcript;
            setTranscript(text);
            handleCommand(text);
            // After processing final, we usually stop to avoid echoing or unintended double commands
            recognitionRef.current?.stop();
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }
        if (interimTranscript) setTranscript(interimTranscript);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, []);

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      setTranscript("");
      recognitionRef.current?.start();
      setIsListening(true);
      addLog("LISTENING FOR AUDIO INPUT...");
    }
  };

  const addLog = (msg: string) => {
    setLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`].slice(-30));
  };

  const handleCommand = async (command: string) => {
    addLog(`USER_HARIS: "${command}"`);
    setOperating(true);
    addLog("ROUTING THROUGH GEMINI QUANTUM CORE...");
    
    try {
      const action = await processVoiceCommand(command);
      addLog(`PROTOCOL IDENTIFIED: ${action.type}`);
      addLog(`TARGET_PROC: ${action.description}`);

      if (action.spokenResponse) {
        speak(action.spokenResponse);
      }

      if (action.type === SystemActionType.UNKNOWN) {
        addLog(`CRITICAL: ${action.description}`);
        if (action.logicPreview) addLog(action.logicPreview);
        setOperating(false);
        return;
      }

    // Execute logic
    setTimeout(() => {
      switch (action.type) {
        case SystemActionType.OFFICE_EXCEL:
          addLog("COMPUTING EXCEL CELL ARCHITECTURE...");
          generateExcel("AMO_Sales_Report", [
            { item: "AI Cycles", value: 450, status: "Optimized" },
            { item: "System Latency", value: "12ms", status: "Nominal" }
          ]);
          addLog("XLSX PIPELINE SUCCESS. FILE DOWNLOADED.");
          break;
        case SystemActionType.OFFICE_PPT:
          addLog("COMPOSING SLIDE HIERARCHY...");
          generatePPT("AMO_Project", "AMO System Architecture", [
            "- Voice Recognition (Whisper v3)",
            "- Logic Engine (Gemini 3 Flash)",
            "- UI Layer (Sleek Interface React)"
          ]);
          addLog("PPTX RENDER COMPLETE.");
          break;
        case SystemActionType.SYSTEM_CMD:
          if (action.description.toLowerCase().includes('shut down')) {
            addLog("SECURITY OVERRIDE: SHUTDOWN SIGNAL CONFIRMED.");
            setLogs(p => [...p, "UNLINKING FROM USER...", "AMO OFFLINE.", "GOODBYE HARIS."]);
          }
          break;
        case SystemActionType.MESSAGING:
          addLog(`BRIDGE_WHATSAPP: Sending to ${action.parameters?.recipient || 'contact'}...`);
          addLog(`TX_CONTENT: "${action.parameters?.content || 'Status: Operational'}"`);
          break;
        case SystemActionType.BROWSER_OP:
          addLog(`INITIATING BROWSER SEARCH: ${action.parameters?.query || command}`);
          addLog("SCRAPING COMPLETED. RESULTS CACHED.");
          break;
        case SystemActionType.MANAGE_FILES:
          addLog(`FILE_CONTROLLER: ${action.description}`);
          if (action.parameters?.action === 'create') {
              const fileName = action.parameters?.filename || 'amo_doc';
              const newFile: VirtualFile = {
                id: Date.now().toString(),
                name: fileName,
                type: 'file',
                extension: 'txt',
                size: '1KB',
                lastModified: new Date().toISOString().split('T')[0]
              };
              setFiles(prev => [newFile, ...prev]);
              addLog(`VIRTUAL DISK UPDATED: ${fileName}.txt`);
          }
          break;
        case SystemActionType.SCHEDULE_TASK:
          const delay = action.parameters?.delayInMinutes || 1;
          const targetCmd = action.parameters?.targetAction || "System Check";
          const scheduledTime = new Date(Date.now() + delay * 60000).toISOString();
          
          const newTask: ScheduledTask = {
            id: Date.now().toString(),
            command: targetCmd,
            time: scheduledTime,
            status: 'PENDING',
            interval: action.parameters?.intervalInMinutes
          };
          
          setTasks(prev => [...prev, newTask]);
          addLog(`SCHEDULER: Registered "${targetCmd}" for T+${delay}m.`);
          break;
        case SystemActionType.UI_SCROLL:
          const direction = action.parameters?.direction || 'down';
          addLog(`UI_SCROLL: Navigating ${direction.toUpperCase()}`);
          if (direction === 'down') {
            window.scrollBy({ top: window.innerHeight * 0.7, behavior: 'smooth' });
          } else if (direction === 'up') {
            window.scrollBy({ top: -window.innerHeight * 0.7, behavior: 'smooth' });
          } else if (direction === 'top') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else if (direction === 'bottom') {
            window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
          }
          break;
        case SystemActionType.MEDIA_ACCESS:
          addLog(`MEDIA_SYNC: Connecting to YouTube Stream...`);
          addLog(`SEARCH_QUERY: "${action.parameters?.query || 'Trending Content'}"`);
          if (action.parameters?.url) {
            window.open(action.parameters.url, '_blank');
          } else {
            const query = action.parameters?.query || 'youtube';
            window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`, '_blank');
          }
          break;
        case SystemActionType.SETTINGS_TOGGLE:
          const setting = action.parameters?.setting;
          const state = action.parameters?.state;
          if (setting === 'urdu') {
            setIsUrdu(state === true);
            addLog(`UI_ENGINE: ${state ? 'URDU_MODE_ACTIVE' : 'ENGLISH_MODE_ACTIVE'}`);
          } else if (setting === 'voice') {
            setConfig(prev => ({ ...prev, voiceEnabled: state === true }));
            addLog(`AUDIO_ENGINE: Voice feedback ${state ? 'ENABLED' : 'DISABLED'}`);
          } else if (setting === 'open') {
            setShowSettings(true);
            addLog("UI_ENGINE: CONFIG_MODAL DEPLOYED.");
          } else if (setting === 'close') {
            setShowSettings(false);
            addLog("UI_ENGINE: CONFIG_MODAL TERMINATED.");
          }
          break;
        case SystemActionType.MEDIA_CONTROL:
          const operation = action.parameters?.operation;
          const val = action.parameters?.value;
          
          if (operation === 'play') {
            setIsPlaying(true);
            addLog("MEDIA_SYNERGY: Data stream initialized.");
          } else if (operation === 'pause' || operation === 'stop') {
            setIsPlaying(false);
            addLog("MEDIA_SYNERGY: Data stream suspended.");
          } else if (operation === 'volume') {
            if (val !== undefined) {
              setVolume(Math.min(100, Math.max(0, val)));
              addLog(`AUDIO_CORE: Amplitude adjusted to ${val}%.`);
            }
          }
          break;
        case SystemActionType.FS_SYNC:
          addLog(`FS_SYNC: Initializing ${action.parameters?.mode || 'TWO_WAY'} link...`);
          if (action.parameters?.mode) {
             setSyncConfig(prev => ({ ...prev, mode: action.parameters?.mode }));
          }
          pickDirectory();
          break;
        default:
          addLog("EXECUTING GENERAL SYSTEM AUTOMATION...");
      }
      setOperating(false);
    }, 2000);
  } catch (error: any) {
    addLog(`SYSTEM_HALT: Process failed significantly.`);
    addLog(`ERROR_TRACE: ${error?.message || "Internal core exception"}`);
    setOperating(false);
  }
};

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  const scrollToBottomPage = () => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  const scrollUp = () => window.scrollBy({ top: -window.innerHeight * 0.4, behavior: 'smooth' });
  const scrollDown = () => window.scrollBy({ top: window.innerHeight * 0.4, behavior: 'smooth' });
  
  const initiateDelete = (e: React.MouseEvent, file: VirtualFile) => {
    e.stopPropagation();
    setDeleteConfirm({
      isOpen: true,
      id: file.id,
      name: file.name + (file.extension ? `.${file.extension}` : '')
    });
  };

  const confirmDelete = () => {
    if (deleteConfirm.id) {
      setFiles(prev => prev.filter(f => f.id !== deleteConfirm.id));
      addLog(`FS_SYSTEM: Permanently erased "${deleteConfirm.name}"`);
    }
    setDeleteConfirm({ isOpen: false, id: null, name: '' });
  };

  const parseSize = (size: string) => {
    if (size === '-') return 0;
    const num = parseFloat(size);
    if (size.includes('MB')) return num * 1024;
    if (size.includes('GB')) return num * 1024 * 1024;
    return num; // Default KB
  };

  const getSortedAndFilteredFiles = () => {
    const filtered = files.filter(f => {
      // Filter by parent folder
      if (f.parentId !== (currentFolderId || undefined)) return false;

      const query = fileSearch.toLowerCase().trim();
      if (!query) return true;
      const target = `${f.name}${f.extension ? '.' + f.extension : ''}`.toLowerCase();
      
      let qIdx = 0;
      for (let i = 0; i < target.length && qIdx < query.length; i++) {
        if (target[i] === query[qIdx]) qIdx++;
      }
      return qIdx === query.length;
    });

    return [...filtered].sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (sortBy === 'size') {
        comparison = parseSize(a.size) - parseSize(b.size);
      } else if (sortBy === 'date') {
        comparison = new Date(a.lastModified).getTime() - new Date(b.lastModified).getTime();
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  };

  const createFolder = () => {
    const name = newFolderName.trim() || (isUrdu ? "نیا فولڈر" : "New Folder");
    
    // Check for collisions
    const exists = files.find(f => f.name === name && f.type === 'folder' && f.parentId === (currentFolderId || undefined));
    if (exists) {
      addLog(`FS_ERROR: Directory "${name}" already exists in current workspace.`);
      return;
    }

    const executeCreate = () => {
      const newFolder: VirtualFile = {
        id: Date.now().toString(),
        name,
        type: 'folder',
        parentId: currentFolderId || undefined,
        size: '-',
        lastModified: new Date().toISOString().split('T')[0]
      };
      setFiles(prev => [newFolder, ...prev]);
      setNewFolderName("");
      setIsCreatingFolder(false);
      addLog(`FS_SYSTEM: Initialized storage directory "${name}"`);
    };

    setActionConfirm({
      isOpen: true,
      title: isUrdu ? 'فولڈر بنائیں' : 'Initialize Directory',
      message: `${isUrdu ? 'کیا آپ نیا فولڈر بنانا چاہتے ہیں' : 'Do you want to create a new folder named'} "${name}"?`,
      confirmText: isUrdu ? 'بنائیں' : 'Confirm',
      onConfirm: executeCreate
    });
  };

  const createFile = () => {
    const name = newFileName.trim() || (isUrdu ? "نئی فائل" : "new_document");
    const ext = newFileExt.trim().replace('.', '') || "txt";

    // Check for collisions
    const exists = files.find(f => f.name === name && f.extension === ext && f.type === 'file' && f.parentId === (currentFolderId || undefined));
    if (exists) {
      addLog(`FS_ERROR: Object "${name}.${ext}" name collision detected.`);
      return;
    }

    const executeCreateFile = () => {
      const newFile: VirtualFile = {
        id: Date.now().toString(),
        name,
        type: 'file',
        parentId: currentFolderId || undefined,
        extension: ext,
        size: '0KB',
        lastModified: new Date().toISOString().split('T')[0]
      };
      setFiles(prev => [newFile, ...prev]);
      setNewFileName("");
      setNewFileExt("txt");
      setIsCreatingFile(false);
      addLog(`FS_SYSTEM: Registered new data object "${name}.${ext}"`);
    };

    setActionConfirm({
      isOpen: true,
      title: isUrdu ? 'فائل بنائیں' : 'Register Object',
      message: `${isUrdu ? 'کیا آپ نئی فائل بنانا چاہتے ہیں' : 'Do you want to create a new file named'} "${name}.${ext}"?`,
      confirmText: isUrdu ? 'بنائیں' : 'Confirm',
      onConfirm: executeCreateFile
    });
  };

  const deleteTask = (taskId: string) => {
    setActionConfirm({
      isOpen: true,
      title: isUrdu ? 'ٹاسک حذف کریں' : 'Secure Purge: Task',
      message: isUrdu ? 'کیا آپ واقعی اس ٹاسک کو ہٹانا چاہتے ہیں؟' : 'Are you sure you want to decouple this scheduled instruction from logs?',
      confirmText: isUrdu ? 'حذف کریں' : 'Purge',
      onConfirm: () => {
        setTasks(prev => prev.filter(t => t.id !== taskId));
        addLog(`SCHEDULER: Purged task ID ${taskId}`);
      }
    });
  };

  const executeTaskImmediately = (task: ScheduledTask) => {
    setActionConfirm({
      isOpen: true,
      title: isUrdu ? 'ٹاسک پر عمل کریں' : 'Manual Override: Execute',
      message: `${isUrdu ? 'کیا آپ ابھی اس ٹاسک پر عمل کرنا چاہتے ہیں؟' : 'Force immediate execution of protocol'} "${task.command}"?`,
      confirmText: isUrdu ? 'عمل کریں' : 'Execute Now',
      onConfirm: () => {
        handleCommand(task.command);
        setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: 'EXECUTED' } : t));
      }
    });
  };

  const startRecordingAudio = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        const name = `audio_record_${Date.now()}`;
        const newFile: VirtualFile = {
          id: Date.now().toString(),
          name,
          type: 'file',
          parentId: currentFolderId || undefined,
          extension: 'wav',
          size: `${(audioBlob.size / 1024).toFixed(1)}KB`,
          lastModified: new Date().toISOString().split('T')[0]
        };
        setFiles(prev => [newFile, ...prev]);
        addLog(`FS_SYSTEM: Audio recording saved as "${name}.wav"`);
        
        // Stop all tracks in the stream
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start();
      setIsRecordingAudio(true);
      addLog("AUDIO_LINK: Capturing raw acoustic data stream.");
    } catch (err: any) {
      addLog(`AUDIO_ERROR: ${err.message}`);
    }
  };

  const stopRecordingAudio = () => {
    if (mediaRecorderRef.current && isRecordingAudio) {
      mediaRecorderRef.current.stop();
      setIsRecordingAudio(false);
      addLog("AUDIO_LINK: Decoupling stream. Saving buffer...");
    }
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedFileId(id);
    e.dataTransfer.setData("fileId", id);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, targetFolderId: string | null) => {
    e.preventDefault();
    const fileId = e.dataTransfer.getData("fileId") || draggedFileId;
    
    if (fileId && fileId !== targetFolderId) {
      const movedFile = files.find(f => f.id === fileId);
      const targetFolder = targetFolderId ? files.find(f => f.id === targetFolderId) : null;
      
      const executeMove = () => {
        setFiles(prev => prev.map(f => 
          f.id === fileId ? { ...f, parentId: targetFolderId || undefined } : f
        ));
        
        if (movedFile) {
          addLog(`FS_SYSTEM: Relocated "${movedFile.name}" to ${targetFolder ? `"${targetFolder.name}"` : 'root directory'}`);
        }
      };

      if (movedFile) {
        setActionConfirm({
          isOpen: true,
          title: isUrdu ? 'فائل منتقل کریں' : 'Execute Relocation',
          message: `${isUrdu ? 'کیا آپ واقعی منتقل کرنا چاہتے ہیں' : 'Are you sure you want to relocate'} "${movedFile.name}" ${isUrdu ? 'میں' : 'to'} ${targetFolder ? targetFolder.name : 'root'}?`,
          confirmText: isUrdu ? 'منتقل کریں' : 'Apply Move',
          onConfirm: executeMove
        });
      }
    }
    setDraggedFileId(null);
  };

  const pickDirectory = async () => {
    try {
      if (!('showDirectoryPicker' in window)) {
        addLog("FS_ERROR: Browser does not support File System Access API.");
        return;
      }
      const handle = await (window as any).showDirectoryPicker();
      setSyncConfig(prev => ({ ...prev, directoryHandle: handle, active: true, status: 'idle' }));
      addLog(`FS_SYNC: Permission granted for directory "${handle.name}".`);
      // Initial sync
      await performSync(handle);
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        addLog(`FS_SYNC_ERROR: ${err.message}`);
      }
    }
  };

  const performSync = async (handle?: FileSystemDirectoryHandle | null) => {
    const dirHandle = handle || syncConfig.directoryHandle;
    if (!dirHandle) return;

    const executeSync = async () => {
      setSyncConfig(prev => ({ ...prev, status: 'syncing' }));
      addLog(`FS_SYNC: Mirroring local structure "${dirHandle.name}"...`);

      try {
        // Use setFiles callback to avoid stale state
        setFiles(prevFiles => {
          const currentFiles = [...prevFiles];
          return currentFiles; 
        });

        // Simple implementation: Read local and add to VFS what's missing
        const syncInternal = async (dir: any, parentId?: string) => {
          for await (const entry of dir.values()) {
            const entryId = `${parentId || 'root'}-${entry.name}`;
            
            if (entry.kind === 'file') {
              const file = await entry.getFile();
              const parts = entry.name.split('.');
              const ext = parts.length > 1 ? parts.pop() : 'txt';
              const name = parts.join('.');
              
              setFiles(prev => {
                const exists = prev.find(f => f.name === name && f.extension === ext && f.parentId === parentId);
                if (exists) return prev;
                
                const newFile: VirtualFile = {
                  id: entryId,
                  name: name || 'unnamed',
                  type: 'file',
                  extension: ext,
                  size: `${(file.size / 1024).toFixed(1)}KB`,
                  lastModified: new Date(file.lastModified).toISOString().split('T')[0],
                  parentId
                };
                return [newFile, ...prev];
              });
            } else if (entry.kind === 'directory') {
              setFiles(prev => {
                const exists = prev.find(f => f.name === entry.name && f.type === 'folder' && f.parentId === parentId);
                if (exists) return prev;
                
                const newFolder: VirtualFile = {
                  id: entryId,
                  name: entry.name,
                  type: 'folder',
                  size: '-',
                  lastModified: new Date().toISOString().split('T')[0],
                  parentId
                };
                return [newFolder, ...prev];
              });
              await syncInternal(entry, entryId);
            }
          }
        };

        await syncInternal(dirHandle);
        
        setSyncConfig(prev => ({ ...prev, status: 'idle' }));
        addLog(`FS_SYNC: Local node bridge established successfully.`);
      } catch (err: any) {
        setSyncConfig(prev => ({ ...prev, status: 'error' }));
        addLog(`FS_SYNC_ERROR: Link corruption during mirroring.`);
      }
    };

    if (handle) {
      // Auto sync on first pick
      await executeSync();
    } else {
      setActionConfirm({
        isOpen: true,
        title: isUrdu ? 'ڈائریکٹری سنک' : 'Execution: Sync Node',
        message: `${isUrdu ? 'کیا آپ اس فولڈر کے ساتھ فائلیں سنکرونائز کرنا چاہتے ہیں؟' : 'Synchronize clusters with local directory'} "${dirHandle.name}"?`,
        confirmText: isUrdu ? 'سنک کریں' : 'Execute Sync',
        onConfirm: executeSync
      });
    }
  };

  return (
    <div className="bg-[#05070A] text-slate-200 font-sans min-h-screen flex flex-col overflow-x-hidden relative">
      {/* Floating Navigation Dock */}
      <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1 p-1 bg-[#0A0D14]/80 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl shadow-cyan-500/10">
        <button 
          onClick={() => addLog("NAV: Back Sequence Initiated")}
          className="p-3 text-slate-400 hover:text-cyan-400 hover:bg-white/5 rounded-xl transition-all"
          title="Back"
        >
          <ArrowLeft size={18} />
        </button>
        <button 
          onClick={scrollToTop}
          className="p-3 text-slate-400 hover:text-cyan-400 hover:bg-white/5 rounded-xl transition-all border-l border-white/5"
          title="Go to Top"
        >
          <ChevronsUp size={18} />
        </button>
        <button 
          onClick={scrollUp}
          className="p-3 text-slate-400 hover:text-cyan-400 hover:bg-white/5 rounded-xl transition-all"
          title="Scroll Up"
        >
          <ChevronUp size={18} />
        </button>
        
        <div className="w-px h-6 bg-white/10 mx-1"></div>
        
        <button 
          onClick={scrollDown}
          className="p-3 text-slate-400 hover:text-cyan-400 hover:bg-white/5 rounded-xl transition-all"
          title="Scroll Down"
        >
          <ChevronDown size={18} />
        </button>
        <button 
          onClick={scrollToBottomPage}
          className="p-3 text-slate-400 hover:text-cyan-400 hover:bg-white/5 rounded-xl transition-all"
          title="Go to Bottom"
        >
          <ChevronsDown size={18} />
        </button>
        <button 
          onClick={() => addLog("NAV: Forward Sequence Initiated")}
          className="p-3 text-slate-400 hover:text-cyan-400 hover:bg-white/5 rounded-xl transition-all border-l border-white/5"
          title="Forward"
        >
          <ArrowRight size={18} />
        </button>
      </div>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-md glass-panel p-8 border-cyan-500/30"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold italic text-white flex items-center gap-3">
                  <Settings className="text-cyan-500" />
                  {t.settings}
                </h2>
                <button onClick={() => setShowSettings(false)} className="hover:text-white">
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-6">
                <div className="flex items-center justify-between p-3 border border-white/5 rounded-xl bg-white/5">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-white uppercase">Urdu Language Mode</span>
                    <span className="text-[10px] text-slate-500">AMO will use Urdu for all UI and Speech</span>
                  </div>
                  <button 
                    onClick={() => setIsUrdu(!isUrdu)}
                    className={`w-12 h-6 rounded-full transition-colors relative ${isUrdu ? 'bg-green-500' : 'bg-slate-700'}`}
                  >
                    <motion.div 
                      animate={{ x: isUrdu ? 24 : 4 }}
                      className="absolute top-1 w-4 h-4 rounded-full bg-white shadow-md"
                    />
                  </button>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    <span>Microphone Sensitivity</span>
                    <span className="text-cyan-500">{config.sensitivity}%</span>
                  </div>
                  <input 
                    type="range" 
                    value={config.sensitivity}
                    onChange={(e) => setConfig({...config, sensitivity: parseInt(e.target.value)})}
                    className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                  />
                </div>

                <div className="space-y-4 pt-4 border-t border-white/5">
                  <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-slate-500">
                      <span>Vocal Purity (Pitch)</span>
                      <span className="text-cyan-500">{config.voicePitch.toFixed(1)}</span>
                    </div>
                    <input 
                      type="range" min="0.5" max="2" step="0.1"
                      value={config.voicePitch}
                      onChange={(e) => setConfig({...config, voicePitch: parseFloat(e.target.value)})}
                      className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-slate-500">
                      <span>Response Velocity (Rate)</span>
                      <span className="text-cyan-500">{config.voiceRate.toFixed(1)}x</span>
                    </div>
                    <input 
                      type="range" min="0.5" max="2" step="0.1"
                      value={config.voiceRate}
                      onChange={(e) => setConfig({...config, voiceRate: parseFloat(e.target.value)})}
                      className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 border border-white/5 rounded-xl bg-white/5">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-white uppercase">Voice Response</span>
                    <span className="text-[10px] text-slate-500">AMO will speak back to you</span>
                  </div>
                  <button 
                    onClick={() => setConfig({...config, voiceEnabled: !config.voiceEnabled})}
                    className={`w-12 h-6 rounded-full transition-colors relative ${config.voiceEnabled ? 'bg-cyan-500' : 'bg-slate-700'}`}
                  >
                    <motion.div 
                      animate={{ x: config.voiceEnabled ? 24 : 4 }}
                      className="absolute top-1 w-4 h-4 rounded-full bg-white shadow-md"
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 border border-white/5 rounded-xl bg-white/5">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-white uppercase">Autonomous Mode</span>
                    <span className="text-[10px] text-slate-500">Auto-approve all system scripts</span>
                  </div>
                  <button 
                    onClick={() => setConfig({...config, autoApprove: !config.autoApprove})}
                    className={`w-12 h-6 rounded-full transition-colors relative ${config.autoApprove ? 'bg-cyan-500' : 'bg-slate-700'}`}
                  >
                    <motion.div 
                      animate={{ x: config.autoApprove ? 24 : 4 }}
                      className="absolute top-1 w-4 h-4 rounded-full bg-white shadow-md"
                    />
                  </button>
                </div>

                <div className="space-y-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Response Personality</span>
                  <div className="grid grid-cols-2 gap-2">
                    {['concise', 'verbose'].map(m => (
                      <button 
                        key={m}
                        onClick={() => setConfig({...config, responseMode: m})}
                        className={`py-2 rounded-lg border text-[10px] font-bold uppercase tracking-widest transition-all ${config.responseMode === m ? 'bg-cyan-500 border-cyan-500 text-white' : 'border-white/10 hover:border-white/30 text-slate-500'}`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button 
                onClick={() => setShowSettings(false)}
                className="w-full mt-8 py-3 bg-white text-black font-bold uppercase tracking-widest text-xs rounded-xl hover:bg-cyan-400 transition-colors"
              >
                {t.sync}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Navigation */}
      <nav className="h-16 border-b border-white/10 flex items-center justify-between px-8 bg-[#0A0D14]/80 backdrop-blur-md z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
            <span className="text-white font-bold text-lg italic">A</span>
          </div>
          <span className="font-semibold tracking-tight text-xl text-white uppercase italic">
            AMO <span className="font-light text-slate-400 not-italic">V1.0</span>
          </span>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 px-3 py-1 bg-green-500/10 border border-green-500/20 rounded-full">
            <div className={`w-2 h-2 rounded-full bg-green-500 ${operating ? 'animate-ping' : 'animate-pulse'}`}></div>
            <span className="text-[11px] font-medium text-green-400 uppercase tracking-widest">
              {operating ? 'Processing' : 'System Online'}
            </span>
          </div>
          <button 
            onClick={() => setShowSettings(true)}
            className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center cursor-pointer hover:bg-white/5 transition-colors"
          >
            <Settings size={20} className="text-slate-400" />
          </button>
        </div>
      </nav>

      <main className="flex-1 flex gap-0 relative">
        {/* Slide Controls - Floating Handles */}
        <button 
          onClick={() => setShowLeftSidebar(!showLeftSidebar)}
          className={`absolute left-0 top-1/2 -translate-y-1/2 z-40 p-1 bg-white/5 border border-white/10 rounded-r-lg hover:bg-cyan-500/10 transition-all ${showLeftSidebar ? 'translate-x-72' : 'translate-x-0'}`}
        >
          <motion.div animate={{ rotate: showLeftSidebar ? 180 : 0 }}>
            <PlayCircle size={14} className="text-cyan-500" />
          </motion.div>
        </button>

        <button 
          onClick={() => setShowRightSidebar(!showRightSidebar)}
          className={`absolute right-0 top-1/2 -translate-y-1/2 z-40 p-1 bg-white/5 border border-white/10 rounded-l-lg hover:bg-cyan-500/10 transition-all ${showRightSidebar ? '-translate-x-72' : 'translate-x-0'}`}
        >
          <motion.div animate={{ rotate: showRightSidebar ? 0 : 180 }}>
            <PlayCircle size={14} className="text-cyan-500 ml-auto" />
          </motion.div>
        </button>

        {/* Sidebar Left: Recent Operations (Logs) */}
        <AnimatePresence mode="wait">
          {showLeftSidebar && (
            <motion.aside 
              initial={{ x: -288 }}
              animate={{ x: 0 }}
              exit={{ x: -288 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="w-72 bg-[#0A0D14]/50 border-r border-white/5 p-6 flex flex-col z-10"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{t.ops}</h3>
                <button 
                  onClick={scrollToBottom}
                  className="p-1 hover:bg-white/5 rounded-md transition-colors group"
                  title="Scroll to latest"
                >
                  <ArrowDown size={14} className="text-slate-600 group-hover:text-cyan-400" />
                </button>
              </div>
              <div className="space-y-4 flex-1 overflow-y-auto pr-2 custom-scrollbar">
                {logs.slice().map((log, i) => (
                  <div key={i} className={`sidebar-item ${i === logs.length - 1 && operating ? 'border-cyan-500/30' : ''} ${isUrduText(log) ? 'text-right font-urdu' : 'text-left'}`}>
                    <p className="text-[11px] text-slate-500 mb-1 font-mono uppercase tracking-tighter">
                      {i === logs.length - 1 ? (isUrdu ? 'تازہ ترین' : 'LATEST') : (isUrdu ? 'تاریخ' : 'HISTORIC')}
                    </p>
                    <p className={`text-xs font-medium leading-tight ${log.includes('USER_HARIS') ? 'text-cyan-400 italic' : 'text-slate-200'}`}>
                      {log}
                    </p>
                  </div>
                ))}
                <div ref={logEndRef} />
              </div>
              <div className="mt-6 p-4 bg-gradient-to-br from-blue-600/20 to-purple-600/20 rounded-2xl border border-white/10">
                <p className="text-[11px] font-semibold text-blue-300 uppercase mb-2 tracking-wider">Model Confidence</p>
                <p className="text-2xl font-bold text-white">{(config.sensitivity * 1.1 + 5).toFixed(1)}%</p>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Center: Voice Core */}
        <section className="flex-1 relative flex flex-col items-center bg-[radial-gradient(circle_at_center,_var(--color-brand-blue)/0.05_via-transparent_to-transparent)] overflow-hidden">
          <div className="absolute inset-0 opacity-5 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
          
          {/* Locked Stationary Core */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <div className="relative w-64 h-64 flex items-center justify-center pointer-events-auto">
              <div className={`absolute inset-0 blur-[100px] rounded-full transition-colors duration-500 ${isListening ? 'bg-red-500/20' : isSpeaking ? 'bg-cyan-400/20' : 'bg-cyan-500/20'}`}></div>
              <div className={`absolute w-[110%] h-[110%] border rounded-full transition-colors duration-500 ${isListening ? 'border-red-500/20 animate-pulse' : isSpeaking ? 'border-cyan-400/20 animate-pulse' : 'border-cyan-500/20 animate-[pulse_4s_infinite]'}`}></div>
              
              <button 
                onClick={toggleListening}
                className={`relative w-48 h-48 rounded-full bg-black flex flex-col items-center justify-center border border-white/10 overflow-hidden group shadow-2xl transition-all active:scale-95 z-30 ${isListening ? 'shadow-red-500/10 border-red-500/30' : isSpeaking ? 'shadow-cyan-400/30 border-cyan-400/50 scale-105' : 'shadow-cyan-500/10 hover:border-white/20'}`}
              >
                {isListening ? (
                  <div className="flex items-end gap-1.5 h-24">
                    {[32, 64, 96, 48, 80, 56, 24].map((h, i) => (
                      <motion.div 
                        key={i}
                        animate={{ height: [h/2, h, h/2] }}
                        transition={{ repeat: Infinity, duration: 0.6, delay: i * 0.1 }}
                        className="w-1.5 bg-red-400 rounded-full" 
                      />
                    ))}
                  </div>
                ) : isSpeaking ? (
                  <div className="flex items-center gap-2">
                    {[...Array(5)].map((_, i) => (
                      <motion.div 
                        key={i}
                        animate={{ 
                          height: [15, 60, 15], 
                          backgroundColor: i % 2 === 0 ? '#22d3ee' : '#3b82f6',
                          opacity: [0.5, 1, 0.5]
                        }}
                        transition={{ 
                          repeat: Infinity, 
                          duration: 1.2, 
                          delay: i * 0.15,
                          ease: "easeInOut" 
                        }}
                        className="w-2 rounded-full blur-[1px]" 
                      />
                    ))}
                  </div>
                ) : (
                  <>
                    <Mic size={48} className="text-white mb-2 group-hover:scale-110 transition-transform" />
                    <div className="flex gap-1 h-2 opacity-50">
                      <div className="w-1 h-1 bg-cyan-400 rounded-full animate-bounce"></div>
                      <div className="w-1 h-1 bg-cyan-400 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                      <div className="w-1 h-1 bg-cyan-400 rounded-full animate-bounce [animation-delay:0.4s]"></div>
                    </div>
                  </>
                )}
              </button>
            </div>
          </div>

            <div className="mt-8 relative group w-full max-w-lg px-8 pointer-events-auto">
            <div className="absolute inset-y-0 left-10 flex items-center pointer-events-none">
              <TerminalIcon size={14} className="text-cyan-500/50 group-hover:text-cyan-400 transition-colors" />
            </div>
            <input 
              type="text"
              placeholder={isUrdu ? "یہاں اپنی کمانڈ لکھیں..." : "Type system override command..."}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && e.currentTarget.value.trim()) {
                  handleCommand(e.currentTarget.value);
                  e.currentTarget.value = "";
                }
              }}
              className={`w-full bg-[#0A0D14]/60 backdrop-blur-md border border-white/10 rounded-2xl pl-10 pr-4 py-3 text-xs focus:outline-none focus:border-cyan-500/50 focus:shadow-[0_0_20px_rgba(6,182,212,0.1)] transition-all placeholder:text-slate-700 placeholder:uppercase placeholder:tracking-widest ${isUrdu ? 'text-right font-urdu italic' : 'text-left font-mono'}`}
            />
            <div className="absolute inset-y-0 right-10 flex items-center">
              <div className="px-1.5 py-0.5 rounded border border-white/10 text-[8px] text-slate-700 font-bold group-hover:border-cyan-500/30 transition-colors uppercase">Enter</div>
            </div>
          </div>

          <div className="mt-6 flex gap-4 pointer-events-auto">
            <button 
              onClick={isRecordingAudio ? stopRecordingAudio : startRecordingAudio}
              className={`flex items-center gap-3 px-6 py-3 rounded-2xl border transition-all ${isRecordingAudio ? 'bg-red-500 border-red-400 text-white shadow-[0_0_20px_rgba(239,68,68,0.3)] animate-pulse' : 'bg-white/5 border-white/10 text-slate-400 hover:border-cyan-500/30 hover:bg-cyan-500/5 hover:text-cyan-400'}`}
            >
              {isRecordingAudio ? <Square size={16} fill="currentColor" /> : <Mic size={16} />}
              <span className="text-[11px] font-bold uppercase tracking-[0.2em]">
                {isRecordingAudio ? (isUrdu ? 'ریکارڈنگ روکیں' : 'Stop Rec') : (isUrdu ? 'آڈیو ریکارڈ کریں' : 'Audio Note')}
              </span>
            </button>
          </div>

            <div className="mt-12 text-center w-full max-w-xl px-8 pointer-events-none">
            <h2 
              className={`text-2xl font-light text-slate-300 tracking-tight leading-relaxed min-h-[80px] ${isUrduText(transcript || '') ? 'font-urdu' : ''}`}
            >
              {transcript ? (
                <span className="text-white font-medium italic">"{transcript}"</span>
              ) : (
                <span>{t.listening}</span>
              )}
            </h2>
            <div className="mt-4 flex items-center justify-center gap-2">
              <div className={`w-1.5 h-1.5 rounded-full animate-bounce ${isListening ? 'bg-red-500' : 'bg-cyan-400'}`}></div>
              <p className={`text-[10px] font-mono tracking-[0.2em] uppercase ${isListening ? 'text-red-400' : 'text-cyan-400'}`}>
                {isListening ? (isUrdu ? 'آڈیو براڈکاسٹ...' : 'Streaming audio...') : t.listening}
              </p>
            </div>
          </div>

          {/* Interpretation Bar */}
          <AnimatePresence>
            {operating && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="absolute bottom-12 w-[85%] bg-[#0D111A]/80 backdrop-blur-xl border border-white/10 rounded-2xl p-5 shadow-2xl flex items-center gap-4 z-20"
              >
                <div className="w-10 h-10 rounded-xl bg-cyan-500/10 flex items-center justify-center border border-cyan-500/20">
                  <Activity size={20} className="text-cyan-500 animate-pulse" />
                </div>
                <div className="flex-1">
                  <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest mb-0.5">AMO Core Logic</p>
                  <p className={`text-sm text-white font-mono ${isUrduText(logs[logs.length-1] || '') ? 'font-urdu' : ''}`}>{logs[logs.length-1]}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Sidebar Right: Active Modules (Files & Systems) */}
        <AnimatePresence mode="wait">
          {showRightSidebar && (
            <motion.aside 
              initial={{ x: 288 }}
              animate={{ x: 0 }}
              exit={{ x: 288 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="w-72 bg-[#0A0D14]/50 border-l border-white/5 p-6 flex flex-col z-10"
            >
              <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-6">{t.controllers}</h3>
              
              <div className="flex-1 space-y-3 overflow-y-auto pr-2 custom-scrollbar">
                <div className="controller-card bg-gradient-to-r from-green-500/10 to-transparent border-green-500/20">
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-xs font-bold text-green-400 uppercase tracking-wider">{isUrdu ? 'ایکسل ایجنٹ' : 'Excel Agent'}</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-green-500/20 text-green-400 text-[9px] uppercase font-bold">{isUrdu ? 'تیار' : 'Ready'}</span>
                  </div>
                  <p className="text-[11px] text-slate-400">{isUrdu ? 'اوپن پکسل انجن کے ذریعے انٹرفیسنگ' : 'Interfacing via OpenPyXL Engine'}</p>
                </div>

                {/* Task Scheduler Panel */}
                <div className="mt-8">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">{t.scheduler}</h4>
                    <Timer size={14} className="text-slate-600" />
                  </div>
                  <div className="space-y-2">
                    {tasks.length === 0 ? (
                      <p className="text-[10px] text-slate-600 italic px-2">{t.noTasks}</p>
                    ) : (
                      tasks.slice(-5).map(task => (
                        <div key={task.id} className="p-3 rounded-xl bg-white/5 border border-white/5 hover:border-cyan-500/30 transition-all group relative">
                          <div className="flex justify-between items-start mb-1">
                            <span className="text-[11px] font-bold text-slate-300 truncate w-32">{task.command}</span>
                            <span className={`text-[8px] px-1.5 py-0.5 rounded uppercase font-bold ${task.status === 'EXECUTED' ? 'bg-green-500/20 text-green-400' : 'bg-cyan-500/20 text-cyan-400'}`}>
                              {isUrdu ? (task.status === 'EXECUTED' ? 'مکمل' : 'باقی') : task.status}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-[9px] text-slate-500">
                               <Clock size={10} />
                               <span>{new Date(task.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              {task.status === 'PENDING' && (
                                <button 
                                  onClick={() => executeTaskImmediately(task)}
                                  className="p-1 hover:text-cyan-400 transition-colors"
                                  title="Execute Now"
                                >
                                  <Play size={10} />
                                </button>
                              )}
                              <button 
                                onClick={() => deleteTask(task.id)}
                                className="p-1 hover:text-red-400 transition-colors"
                                title="Delete Task"
                              >
                                <Trash2 size={10} />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Network Resources */}
                <div className="mt-8">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3 block flex items-center gap-2 px-1">
                    <Globe size={12} className="text-cyan-500" />
                    {isUrdu ? 'نیٹ ورک وسائل' : 'Network Resources'}
                  </label>
                  <a 
                    href="https://youtube.com" 
                    target="_blank" 
                    rel="noreferrer"
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-red-500/5 border border-red-500/10 hover:bg-red-500/10 hover:border-red-500/30 transition-all group no-underline"
                  >
                    <div className="w-9 h-9 rounded-lg bg-red-500/10 flex items-center justify-center border border-red-500/10 group-hover:border-red-500/30 transition-colors text-red-500">
                      <Youtube size={16} />
                    </div>
                    <div className="overflow-hidden">
                      <p className="text-[11px] font-bold text-slate-200 truncate group-hover:text-red-400 transition-colors">YOUTUBE.COM</p>
                      <p className="text-[9px] text-slate-600 uppercase tracking-tight">Active Visual Interface</p>
                    </div>
                  </a>
                </div>

                {/* Media Core (Video Player) */}
                <div className="mt-8">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3 block flex items-center gap-2 px-1">
                    <Video size={12} className="text-purple-500" />
                    {isUrdu ? 'میڈیا کنٹرولز' : 'Media Core'}
                  </label>
                  <div className="glass-panel overflow-hidden border-purple-500/20 bg-purple-500/5">
                    {/* Video Placeholder */}
                    <div className="aspect-video bg-black flex items-center justify-center relative group">
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-60"></div>
                      <AnimatePresence>
                        {isPlaying ? (
                          <motion.div 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex items-center gap-1"
                          >
                             {[...Array(8)].map((_, i) => (
                               <motion.div 
                                 key={i}
                                 animate={{ height: [4, 16, 4] }}
                                 transition={{ repeat: Infinity, duration: 0.6, delay: i * 0.1 }}
                                 className="w-1 bg-purple-500 rounded-full blur-[0.5px]"
                               />
                             ))}
                          </motion.div>
                        ) : (
                          <div className="flex flex-col items-center gap-2">
                            <PlayCircle size={32} className="text-white/20 group-hover:text-purple-400 transition-colors" />
                            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">{isUrdu ? 'توقف شدہ' : 'Stream Paused'}</span>
                          </div>
                        )}
                      </AnimatePresence>
                      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
                        <span className="text-[9px] font-mono text-purple-300/50 uppercase tracking-tighter">V-LINK_STREAM_01</span>
                        <div className="flex items-center gap-1">
                          <div className={`w-1 h-1 rounded-full ${isPlaying ? 'bg-red-500 animate-pulse' : 'bg-slate-700'}`}></div>
                          <span className={`text-[8px] font-bold uppercase ${isPlaying ? 'text-red-500' : 'text-slate-700'}`}>{isUrdu ? 'لائیو' : 'Live'}</span>
                        </div>
                      </div>
                    </div>
                    
                    {/* Controls */}
                    <div className="p-3 flex items-center justify-between bg-black/40">
                      <div className="flex items-center gap-3">
                        <button 
                          onClick={() => setIsPlaying(!isPlaying)}
                          className="text-slate-400 hover:text-white transition-all transform hover:scale-110 active:scale-95"
                          title={isPlaying ? 'Pause' : 'Play'}
                        >
                          {isPlaying ? <Pause size={16} fill="white" className="text-white" /> : <Play size={16} fill="white" className="text-white" />}
                        </button>
                        <div className="flex items-center gap-2 group/vol">
                          <button onClick={() => setVolume(volume === 0 ? 80 : 0)} className="text-slate-500 hover:text-white transition-colors">
                            {volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
                          </button>
                          <input 
                            type="range" min="0" max="100" 
                            value={volume}
                            onChange={(e) => setVolume(parseInt(e.target.value))}
                            className="w-12 h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-purple-500 group-hover/vol:w-16 transition-all"
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 opacity-40 hover:opacity-100 transition-opacity">
                        <span className="text-[9px] font-bold text-slate-500 uppercase">HD</span>
                        <div className="w-1.5 h-1.5 rounded-full bg-green-500/50 border border-green-500/20"></div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Virtual Files Panel */}
                <div className="mt-8">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">{isUrdu ? 'فائل ڈائریکٹری' : 'Directory Trace'}</h4>
                    <div className="flex items-center gap-1">
                      <button 
                        onClick={() => {
                          setIsCreatingFile(true);
                          setIsCreatingFolder(false);
                        }}
                        className="p-1.5 bg-white/5 border border-white/10 rounded hover:bg-cyan-500/10 hover:border-cyan-500/30 transition-all text-slate-400 group"
                        title="New File"
                      >
                        <FilePlus size={12} className="group-hover:text-cyan-400" />
                      </button>
                      <button 
                        onClick={() => {
                          setIsCreatingFolder(true);
                          setIsCreatingFile(false);
                        }}
                        className="p-1.5 bg-white/5 border border-white/10 rounded hover:bg-cyan-500/10 hover:border-cyan-500/30 transition-all text-slate-400 group"
                        title="New Folder"
                      >
                        <FolderPlus size={12} className="group-hover:text-cyan-400" />
                      </button>
                      <label className="text-[9px] bg-white/5 border border-white/10 px-2 py-1 rounded hover:bg-cyan-500/10 cursor-pointer transition-colors text-slate-400 uppercase">
                        {t.import}
                        <input 
                          type="file" 
                          className="hidden" 
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const executeImport = () => {
                                const newFile: VirtualFile = {
                                  id: Math.random().toString(),
                                  name: file.name.split('.')[0],
                                  type: 'file',
                                  extension: file.name.split('.').pop(),
                                  size: (file.size / 1024).toFixed(1) + 'KB',
                                  lastModified: new Date().toISOString().split('T')[0]
                                };
                                setFiles(prev => [newFile, ...prev]);
                                addLog(`AMO_FS: Imported ${file.name} from local storage.`);
                              };

                              setActionConfirm({
                                isOpen: true,
                                title: isUrdu ? 'فائل درآمد کریں' : 'Import Resource',
                                message: `${isUrdu ? 'کیا آپ اس فائل کو سسٹم میں لانا چاہتے ہیں' : 'Do you want to import'} "${file.name}" ${isUrdu ? '؟' : 'into the virtual disk?'}`,
                                confirmText: isUrdu ? 'درآمد کریں' : 'Confirm Import',
                                onConfirm: executeImport
                              });
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  
                  {/* Cloud/Local Sync Control */}
                  <div className="mb-6 p-4 bg-cyan-500/5 border border-cyan-500/10 rounded-2xl">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                        <Cloud size={12} className="text-cyan-500" />
                        {isUrdu ? 'کلاؤڈ سنک' : 'Cloud Sync'}
                      </h4>
                      <div className="flex items-center gap-1.5">
                        <button 
                          onClick={pickDirectory}
                          className={`p-2 rounded-xl border transition-all ${syncConfig.active ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300' : 'bg-white/5 border-white/10 text-slate-500 hover:border-white/30'}`}
                          title="Configure Local Directory Sync"
                        >
                          <Monitor size={14} />
                        </button>
                        {syncConfig.active && (
                          <button 
                            onClick={() => performSync()}
                            disabled={syncConfig.status === 'syncing'}
                            className={`p-2 rounded-xl border bg-white/5 border-white/10 text-slate-500 hover:border-white/30 transition-all ${syncConfig.status === 'syncing' ? 'animate-spin border-cyan-500/50 text-cyan-400' : ''}`}
                            title="Force Re-Sync"
                          >
                            <RefreshCw size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    {syncConfig.active ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-bold text-cyan-500/70 uppercase">Node Active</span>
                          <span className="text-[8px] font-mono text-slate-700 bg-white/5 px-1.5 rounded">{syncConfig.mode}</span>
                        </div>
                        <p className="text-[10px] text-slate-400 truncate font-mono bg-black/20 p-2 rounded-lg border border-white/5">
                           {syncConfig.directoryHandle?.name || 'V-PATH://ROOT'}
                        </p>
                        <div className="flex gap-1">
                          {(['ONE_WAY_UPLOAD', 'ONE_WAY_DOWNLOAD', 'TWO_WAY'] as SyncDirection[]).map(m => (
                            <button 
                              key={m}
                              onClick={() => setSyncConfig({ ...syncConfig, mode: m })}
                              className={`flex-1 py-1.5 rounded-lg text-[7px] font-bold uppercase transition-all ${syncConfig.mode === m ? 'bg-cyan-500 text-white shadow-lg shadow-cyan-500/20' : 'bg-white/5 text-slate-500 hover:bg-white/10 border border-transparent'}`}
                            >
                              {m === 'ONE_WAY_UPLOAD' ? '↑' : m === 'ONE_WAY_DOWNLOAD' ? '↓' : '↔'}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[9px] text-slate-600 font-medium uppercase tracking-tighter italic">
                        {isUrdu ? 'لوکل فائل سسٹم لنک کریں' : 'Link local directory to synchronize clusters'}
                      </p>
                    )}
                  </div>
                  
                  {/* Sorting & Search Controls */}
                  <div className="space-y-3 mb-4">
                    {isCreatingFolder && (
                      <motion.div 
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="flex items-center gap-2 p-2 bg-cyan-500/5 border border-cyan-500/20 rounded-xl"
                      >
                        <input 
                          autoFocus
                          type="text"
                          placeholder={isUrdu ? 'نام لکھیں...' : 'Folder Name...'}
                          value={newFolderName}
                          onChange={(e) => setNewFolderName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') createFolder();
                            if (e.key === 'Escape') setIsCreatingFolder(false);
                          }}
                          className="flex-1 bg-transparent border-none text-[11px] focus:outline-none placeholder:text-slate-600"
                        />
                        <div className="flex items-center gap-1">
                          <button onClick={createFolder} className="text-cyan-500 hover:text-cyan-400">
                            <Check size={14} />
                          </button>
                          <button onClick={() => setIsCreatingFolder(false)} className="text-slate-500 hover:text-white">
                            <X size={14} />
                          </button>
                        </div>
                      </motion.div>
                    )}

                    {isCreatingFile && (
                      <motion.div 
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="flex items-center gap-2 p-2 bg-purple-500/5 border border-purple-500/20 rounded-xl"
                      >
                        <div className="flex flex-1 items-center gap-1 min-w-0">
                          <input 
                            autoFocus
                            type="text"
                            placeholder={isUrdu ? 'فائل کا نام...' : 'Filename'}
                            value={newFileName}
                            onChange={(e) => setNewFileName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') createFile();
                              if (e.key === 'Escape') setIsCreatingFile(false);
                            }}
                            className="flex-1 bg-transparent border-none text-[11px] focus:outline-none placeholder:text-slate-600 min-w-0"
                          />
                          <span className="text-slate-600">.</span>
                          <input 
                            type="text"
                            placeholder="txt"
                            value={newFileExt}
                            onChange={(e) => setNewFileExt(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') createFile();
                              if (e.key === 'Escape') setIsCreatingFile(false);
                            }}
                            className="w-12 bg-transparent border-none text-[11px] focus:outline-none placeholder:text-slate-600 text-purple-400 font-mono"
                          />
                        </div>
                        <div className="flex items-center gap-1">
                          <button onClick={createFile} className="text-purple-500 hover:text-purple-400">
                            <Check size={14} />
                          </button>
                          <button onClick={() => setIsCreatingFile(false)} className="text-slate-500 hover:text-white">
                            <X size={14} />
                          </button>
                        </div>
                      </motion.div>
                    )}
                    <div className="flex items-center gap-1 overflow-x-auto pb-1 custom-scrollbar">
                      {[
                        { label: 'Name', val: 'name' },
                        { label: 'Size', val: 'size' },
                        { label: 'Date', val: 'date' }
                      ].map((opt) => (
                        <button
                          key={opt.val}
                          onClick={() => {
                            if (sortBy === opt.val) {
                              setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                            } else {
                              setSortBy(opt.val as any);
                              setSortOrder('asc');
                            }
                          }}
                          className={`flex items-center gap-1 px-2 py-1 rounded text-[9px] font-bold uppercase tracking-wider transition-all border ${
                            sortBy === opt.val 
                              ? 'bg-cyan-500/10 border-cyan-500/50 text-cyan-400' 
                              : 'bg-white/5 border-white/5 text-slate-500 hover:border-white/20'
                          }`}
                        >
                          {opt.label}
                          {sortBy === opt.val && (
                            sortOrder === 'asc' ? <ArrowUp size={8} /> : <ArrowDown size={8} />
                          )}
                        </button>
                      ))}
                    </div>

                    <div className="relative group">
                      <input 
                        type="text"
                        placeholder={t.search}
                        value={fileSearch}
                        onChange={(e) => setFileSearch(e.target.value)}
                        className={`w-full bg-white/5 border border-white/5 rounded-lg pl-3 pr-8 py-2 text-[11px] focus:outline-none focus:border-cyan-500/50 transition-all placeholder:text-slate-600 ${isUrdu ? 'text-right' : 'text-left'}`}
                      />
                      {fileSearch && (
                        <button 
                          onClick={() => setFileSearch("")}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors"
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {currentFolderId && (
                      <div 
                        onClick={() => {
                          const currentFolder = files.find(f => f.id === currentFolderId);
                          setCurrentFolderId(currentFolder?.parentId || null);
                        }}
                        onDragOver={handleDragOver}
                        onDrop={(e) => {
                          const currentFolder = files.find(f => f.id === currentFolderId);
                          handleDrop(e, currentFolder?.parentId || null);
                        }}
                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 transition-colors group cursor-pointer border border-dashed border-white/5"
                      >
                        <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center border border-white/5">
                          <ArrowLeft size={14} className="text-slate-500" />
                        </div>
                        <div className="flex-1">
                          <p className="text-[11px] font-medium text-slate-500 uppercase tracking-widest">{isUrdu ? 'واپس جائیں' : 'Go Back'}</p>
                        </div>
                      </div>
                    )}
                    {getSortedAndFilteredFiles().map(file => (
                      <div 
                        key={file.id} 
                        draggable 
                        onDragStart={(e) => handleDragStart(e, file.id)}
                        onDragOver={file.type === 'folder' ? handleDragOver : undefined}
                        onDrop={file.type === 'folder' ? (e) => handleDrop(e, file.id) : undefined}
                        onClick={() => {
                          if (file.type === 'folder') {
                            setCurrentFolderId(file.id);
                          }
                        }}
                        className={`flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 transition-colors group cursor-default ${file.type === 'folder' ? 'cursor-pointer' : ''} ${draggedFileId === file.id ? 'opacity-50' : ''}`}
                      >
                        <div className={`w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center border border-white/5 group-hover:border-cyan-500/30 transition-colors ${file.type === 'folder' ? 'bg-cyan-500/5' : ''}`}>
                          {file.type === 'folder' ? <Folder size={14} className="text-cyan-400/70" /> : <FileText size={14} className="text-slate-400" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-medium text-slate-300 truncate">{file.name}{file.extension ? `.${file.extension}` : ''}</p>
                          <p className="text-[9px] text-slate-600 uppercase">{file.size} • {file.type}</p>
                        </div>
                        <button 
                          onClick={(e) => initiateDelete(e, file)}
                          className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-500/10 hover:text-red-400 text-slate-600 rounded-md transition-all"
                          title="Delete"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                    {getSortedAndFilteredFiles().length === 0 && !currentFolderId && (
                      <p className="text-[10px] text-slate-600 italic text-center py-4">{isUrdu ? 'کوئی فائل موجود نہیں' : 'Virtual disk empty'}</p>
                    )}
                  </div>
                </div>
              </div>
              
              {/* Safety Guard */}
              <div className="p-4 rounded-2xl bg-orange-500/5 border border-orange-500/20 mt-6">
                <div className="flex items-center gap-2 mb-2">
                  <TerminalIcon size={14} className="text-orange-400" />
                  <span className="text-xs font-bold text-orange-400 uppercase tracking-wider">{t.guard}</span>
                </div>
                <p className={`text-[10px] text-orange-400/70 leading-relaxed font-mono ${isUrdu ? 'text-right' : 'text-left'}`}>
                  {t.guardDesc}
                </p>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Info Bar */}
      <footer className="h-12 px-8 flex items-center justify-between border-t border-white/5 bg-[#05070A] text-[10px] text-slate-500 font-mono">
        <div className="flex gap-8">
          <span>GEMINI CORE: <span className="text-cyan-500">3-FLASH</span></span>
          <div className="flex items-center gap-2">
            <div className="w-1 h-3 flex items-end gap-0.5">
              <div className="w-px h-1 bg-cyan-500/40"></div>
              <div className="w-px h-2 bg-cyan-500/60"></div>
              <div className="w-px h-3 bg-cyan-500"></div>
            </div>
            <span>LATENCY: <span className="text-cyan-500">42MS</span></span>
          </div>
          <span>SESSION: <span className="text-cyan-500 uppercase">HARIS_DEV</span></span>
        </div>
        <div className="flex gap-6">
          <span className="hover:text-white transition-colors cursor-pointer flex items-center gap-1.5">
            <Command size={12} />
            DEBUG_CONSOLE
          </span>
          <span className="hover:text-white transition-colors cursor-pointer flex items-center gap-1.5">
            <Activity size={12} />
            SECURITY_AUDIT
          </span>
        </div>
      </footer>

      {/* Shutdown Overlay */}
      <AnimatePresence>
        {deleteConfirm.isOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 backdrop-blur-md p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-sm glass-panel p-8 border-red-500/30 text-center"
            >
              <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20 mx-auto mb-6">
                <AlertTriangle size={32} className="text-red-500 animate-pulse" />
              </div>
              <h2 className="text-lg font-bold text-white mb-2 uppercase tracking-tight">Security Override Required</h2>
              <p className="text-xs text-slate-400 mb-8 leading-relaxed">
                {isUrdu ? 'کیا آپ واقعی اس فائل کو مستقل طور پر حذف کرنا چاہتے ہیں؟' : 'You are about to permanently erase'} <span className="text-red-400 font-mono font-bold italic">"{deleteConfirm.name}"</span>. {isUrdu ? 'اس عمل کو واپس نہیں لیا جا سکتا۔' : 'This operation is irreversible and cannot be unlinked.'}
              </p>
              
              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => setDeleteConfirm({ isOpen: false, id: null, name: '' })}
                  className="py-3 bg-white/5 border border-white/10 text-slate-400 font-bold uppercase tracking-widest text-[10px] rounded-xl hover:bg-white/10 transition-all"
                >
                  {isUrdu ? 'منسوخ کریں' : 'Abort'}
                </button>
                <button 
                  onClick={confirmDelete}
                  className="py-3 bg-red-500 text-white font-bold uppercase tracking-widest text-[10px] rounded-xl hover:bg-red-600 shadow-lg shadow-red-500/20 transition-all"
                >
                  {isUrdu ? 'تصدیق کریں' : 'Confirm Wipe'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {actionConfirm.isOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 backdrop-blur-md p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-sm glass-panel p-8 border-cyan-500/30 text-center"
            >
              <div className="w-16 h-16 rounded-full bg-cyan-500/10 flex items-center justify-center border border-cyan-500/20 mx-auto mb-6">
                <Command size={32} className="text-cyan-500 animate-pulse" />
              </div>
              <h2 className="text-lg font-bold text-white mb-2 uppercase tracking-tight">{actionConfirm.title}</h2>
              <p className="text-xs text-slate-400 mb-8 leading-relaxed">
                {actionConfirm.message}
              </p>
              
              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => setActionConfirm(prev => ({ ...prev, isOpen: false }))}
                  className="py-3 bg-white/5 border border-white/10 text-slate-400 font-bold uppercase tracking-widest text-[10px] rounded-xl hover:bg-white/10 transition-all"
                >
                  {isUrdu ? 'منسوخ کریں' : 'Cancel'}
                </button>
                <button 
                  onClick={() => {
                    actionConfirm.onConfirm();
                    setActionConfirm(prev => ({ ...prev, isOpen: false }));
                  }}
                  className="py-3 bg-cyan-500 text-white font-bold uppercase tracking-widest text-[10px] rounded-xl hover:bg-cyan-600 shadow-lg shadow-cyan-500/20 transition-all"
                >
                  {actionConfirm.confirmText}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {logs[logs.length-1]?.includes('GOODBYE') && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 bg-[#05070A] z-[100] flex flex-col items-center justify-center font-mono"
          >
            <div className="max-w-md w-full px-8 text-center">
               <p className="text-sm mb-4 tracking-widest text-cyan-500">AMO OS - SHUTDOWN INITIALIZED</p>
               <div className="text-left space-y-1 mb-8 opacity-40 text-[10px]">
                  <p>Terminating quantum bridges...</p>
                  <p>Flushing virtual memory buffers...</p>
                  <p>Syncing local state identifiers...</p>
               </div>
               <p className="text-2xl font-bold text-white tracking-widest italic uppercase">GOODBYE HARIS.</p>
               <motion.div 
                 initial={{ width: 0 }}
                 animate={{ width: "100%" }}
                 transition={{ duration: 3 }}
                 className="h-1 bg-cyan-500 mt-8 rounded-full shadow-[0_0_10px_rgba(6,182,212,0.5)]" 
               />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

