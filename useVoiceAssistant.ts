import { useCallback, useEffect, useRef, useState } from 'react';
import { AppModuleId, VoiceCommandAction } from '../types/horizon';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const MODULE_ROUTE_MATCHES: [string[], AppModuleId, string][] = [
  [['course hub', 'courses', 'course'], 'course_hub', 'Course'],
  [['ai and practice', 'ai & practice', 'ai practice'], 'ai_practice_hub', 'AI & Practice'],
  [['workspace studio', 'workspace'], 'workspace_hub', 'Workspace'],
  [['automation studio', 'automations', 'workflows'], 'automation_studio', 'Automation Studio'],
  [['personal universe', 'universe', 'constellation', 'knowledge graph'], 'personal_universe', 'Personal Universe'],
  [['smart practice', 'question generator', 'qotd', 'question of the day', 'mistake notebook'], 'smart_practice', 'Smart Practice'],
  [['home', 'dashboard', 'overview'], 'dashboard', 'Home Dashboard'],
  [['study planner', 'planner', 'tasks', 'goals', 'timer'], 'planner', 'Study Planner'],
  [['coding space', 'code runner', 'playground', 'sandbox', 'scratchpad'], 'coding_space', 'Coding Space'],
  [['dsa', 'algorithms', 'dsa tracker'], 'dsa', 'DSA & Coding'],
  [['cybersecurity', 'cyber', 'security'], 'cybersecurity', 'Cybersecurity'],
  [['data analytics', 'power bi', 'analytics center'], 'analytics_center', 'Data Analytics'],
  [['youtube', 'cinema', 'videos'], 'youtube', 'YouTube Cinema'],
  [['project studio', 'projects', 'idea board'], 'projects', 'Project Studio'],
  [['career center', 'career', 'resume', 'jobs'], 'career', 'Career Center'],
  [['ai tutor', 'horizon ai', 'ai hub', 'ai memory'], 'ai_tutor', 'HORIZON AI Hub'],
  [['notes', 'revision', 'flashcards'], 'notes', 'Notes & Flashcards'],
  [['analytics', 'charts', 'progress'], 'analytics', 'Analytics'],
  [['notifications', 'alerts'], 'notifications', 'Notifications'],
  [['settings', 'preferences'], 'settings', 'Settings'],
];

export function parseVoiceNavigationCommand(transcript: string): AppModuleId | null {
  const t = transcript.toLowerCase().trim();
  if (!t) return null;

  const commandHints = ['open ', 'go to ', 'show ', 'navigate to ', 'switch to ', 'launch '];
  const looksLikeNav = commandHints.some((h) => t.startsWith(h)) || t.split(/\s+/).length <= 4;
  if (!looksLikeNav) return null;

  for (const [keywords, tab] of MODULE_ROUTE_MATCHES) {
    if (keywords.some((k) => t.includes(k))) {
      return tab;
    }
  }
  return null;
}

export function parseVoiceActionCommand(transcript: string): VoiceCommandAction {
  const raw = transcript.trim();
  const t = raw.toLowerCase();

  if (!t) {
    return { type: 'ai_chat', payload: '', label: 'Ask HORIZON AI' };
  }

  // 1. Destructive or sensitive requests always require explicit confirmation
  if (
    /\b(delete|remove|clear|wipe|erase)\b/.test(t) &&
    /\b(task|note|project|memory|memories|account|data|automation|goal|flashcard|chat)\b/.test(t)
  ) {
    return {
      type: 'delete_request',
      payload: raw,
      requiresConfirmation: true,
      label: `Confirm destructive action: "${raw}"`,
    };
  }

  // 2. Task creation
  const addTaskMatch = raw.match(/^(?:add|create|schedule|new)\s+(?:a\s+)?(?:study\s+)?task\s+(?:to\s+|for\s+)?(.+)$/i);
  if (addTaskMatch && addTaskMatch[1]) {
    return {
      type: 'create_task',
      targetTab: 'planner',
      payload: addTaskMatch[1].trim(),
      requiresConfirmation: true,
      label: `Create Study Task: "${addTaskMatch[1].trim()}"`,
    };
  }

  // 3. Summarize notes
  if (/\bsummarize\b.*\b(notes?|study notes?)\b/.test(t)) {
    return {
      type: 'summarize_notes',
      targetTab: 'ai_tutor',
      payload: raw,
      label: 'Summarize Saved Notes with Note Assistant',
    };
  }

  // 4. Generate flashcards
  if (/\b(generate|create|make)\b.*\bflashcards?\b/.test(t)) {
    return {
      type: 'generate_flashcards',
      targetTab: 'notes',
      payload: raw,
      label: 'Open Flashcards Generator',
    };
  }

  // 5. Start revision / mistakes
  if (/\b(start|open)\b.*\b(revision|mistakes?|flashcards?)\b/.test(t)) {
    return {
      type: 'start_revision',
      targetTab: t.includes('mistake') ? 'smart_practice' : 'notes',
      payload: raw,
      label: t.includes('mistake') ? 'Open Mistake Notebook' : 'Start Flashcard Revision',
    };
  }

  // 6. Check Streak / Progress
  if (/\b(check|what is|show|tell me)\b.*\b(streak|progress|stats)\b/.test(t)) {
    return {
      type: 'check_xp',
      targetTab: 'analytics',
      payload: raw,
      label: 'View Learning Analytics & Streak',
    };
  }

  // 7. Open DSA & Coding topic
  const codingMatch = raw.match(/^(?:open|practice|code|solve)\s+(?:coding\s+)?(?:in\s+|for\s+)?(arrays?|recursion|sorting|linked list|trees?|graphs?|dp)\b(.*)$/i);
  if (codingMatch) {
    return {
      type: 'open_coding_topic',
      targetTab: 'dsa',
      payload: (codingMatch[1] + (codingMatch[2] || '')).trim(),
      label: `Open DSA & Coding (${codingMatch[1]})`,
    };
  }

  // 8. Navigation commands
  const navTab = parseVoiceNavigationCommand(raw);
  if (navTab) {
    const matched = MODULE_ROUTE_MATCHES.find(([, id]) => id === navTab);
    return {
      type: 'navigate',
      targetTab: navTab,
      payload: raw,
      label: `Navigate to ${matched ? matched[2] : navTab.replace('_', ' ')}`,
    };
  }

  // 9. Explain topic
  if (/^(?:explain|teach me|what is|how does)\b/i.test(t)) {
    return {
      type: 'explain_topic',
      payload: raw,
      label: 'Explain Topic via HORIZON AI',
    };
  }

  return {
    type: 'ai_chat',
    payload: raw,
    label: 'Ask HORIZON AI',
  };
}

export interface UseVoiceAssistantOptions {
  continuous?: boolean;
  rate?: number;
  lang?: string;
  voiceName?: string;
  enableAudioMeter?: boolean;
  onFinalTranscript?: (text: string) => void;
  onSpeechEnd?: () => void;
  onAudioLevel?: (level: number) => void;
}

export function useVoiceAssistant(options: UseVoiceAssistantOptions = {}) {
  const {
    continuous = false,
    rate = 1.0,
    lang = 'en-US',
    voiceName = '',
    enableAudioMeter = false,
    onFinalTranscript,
    onSpeechEnd,
    onAudioLevel,
  } = options;

  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const meterRafRef = useRef<number>(0);

  const onFinalRef = useRef(onFinalTranscript);
  const onSpeechEndRef = useRef(onSpeechEnd);
  const onAudioLevelRef = useRef(onAudioLevel);

  onFinalRef.current = onFinalTranscript;
  onSpeechEndRef.current = onSpeechEnd;
  onAudioLevelRef.current = onAudioLevel;

  const recognitionSupported = Boolean(getSpeechRecognitionCtor());
  const synthesisSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!synthesisSupported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) setAvailableVoices(list);
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [synthesisSupported]);

  const stopAudioMeter = useCallback(() => {
    if (meterRafRef.current) {
      window.cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = 0;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
    onAudioLevelRef.current?.(0);
  }, []);

  const startAudioMeter = useCallback(async () => {
    if (!enableAudioMeter || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return;
    }
    try {
      stopAudioMeter();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);

      mediaStreamRef.current = stream;
      audioCtxRef.current = ctx;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const sample = () => {
        if (!mediaStreamRef.current || !audioCtxRef.current) return;
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / (dataArray.length * 255);
        const normalized = Math.min(1, Math.max(0, avg * 2.6));
        setAudioLevel(normalized);
        onAudioLevelRef.current?.(normalized);
        meterRafRef.current = window.requestAnimationFrame(sample);
      };
      meterRafRef.current = window.requestAnimationFrame(sample);
    } catch {
      // If user denied mic meter or browser blocks duplicate capture, keep graceful 0 level
    }
  }, [enableAudioMeter, stopAudioMeter]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors if already ended
    }
    stopAudioMeter();
    setIsListening(false);
  }, [stopAudioMeter]);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError('Voice input is unavailable in this browser. Try Chrome or Edge, or use text fallback.');
      return false;
    }
    setVoiceError(null);
    setInterimTranscript('');

    // Interrupt speech smoothly when user starts speaking
    if (synthesisSupported && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      setIsPaused(false);
    }

    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }

    const recognition = new Ctor();
    recognition.continuous = continuous;
    recognition.interimResults = true;
    recognition.lang = lang || 'en-US';

    recognition.onresult = (event) => {
      let interim = '';
      let finalized = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const phrase = res?.[0]?.transcript || '';
        if (res.isFinal) {
          finalized += phrase + ' ';
        } else {
          interim += phrase;
        }
      }
      setInterimTranscript(interim.trim());
      if (finalized.trim()) {
        onFinalRef.current?.(finalized.trim());
        setInterimTranscript('');
      }
    };

    recognition.onerror = (event) => {
      const code = event?.error || 'unknown';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setVoiceError('Microphone permission denied. Allow mic access in your browser bar or use text fallback.');
      } else if (code === 'no-speech') {
        setVoiceError('No speech detected. Click the mic and speak clearly.');
      } else if (code !== 'aborted') {
        setVoiceError(`Voice recognition error (${code}).`);
      }
      stopAudioMeter();
      setIsListening(false);
    };

    recognition.onend = () => {
      stopAudioMeter();
      setIsListening(false);
      setInterimTranscript('');
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
      if (enableAudioMeter) {
        void startAudioMeter();
      }
      return true;
    } catch {
      setVoiceError('Could not start microphone capture.');
      setIsListening(false);
      return false;
    }
  }, [continuous, enableAudioMeter, lang, startAudioMeter, stopAudioMeter, synthesisSupported]);

  const stopSpeaking = useCallback(() => {
    if (!synthesisSupported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setIsPaused(false);
  }, [synthesisSupported]);

  const pauseSpeaking = useCallback(() => {
    if (!synthesisSupported || !window.speechSynthesis.speaking) return;
    window.speechSynthesis.pause();
    setIsPaused(true);
  }, [synthesisSupported]);

  const resumeSpeaking = useCallback(() => {
    if (!synthesisSupported || !window.speechSynthesis.paused) return;
    window.speechSynthesis.resume();
    setIsPaused(false);
  }, [synthesisSupported]);

  const speak = useCallback(
    (rawText: string) => {
      if (!synthesisSupported) {
        setVoiceError('Text-to-speech is not supported in this browser.');
        return false;
      }
      const clean = rawText.replace(/[#*`>_~]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 3200);
      if (!clean) return false;

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = Math.min(1.6, Math.max(0.7, rate || 1.0));
      utterance.lang = lang || 'en-US';
      utterance.pitch = 1.0;

      if (voiceName) {
        const chosen = window.speechSynthesis.getVoices().find((v) => v.name === voiceName);
        if (chosen) utterance.voice = chosen;
      }

      utterance.onstart = () => {
        setIsSpeaking(true);
        setIsPaused(false);
      };
      utterance.onend = () => {
        setIsSpeaking(false);
        setIsPaused(false);
        onSpeechEndRef.current?.();
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        setIsPaused(false);
        onSpeechEndRef.current?.();
      };
      window.speechSynthesis.speak(utterance);
      setIsSpeaking(true);
      setIsPaused(false);
      return true;
    },
    [lang, rate, synthesisSupported, voiceName]
  );

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      stopAudioMeter();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [stopAudioMeter]);

  return {
    recognitionSupported,
    synthesisSupported,
    isListening,
    isSpeaking,
    isPaused,
    interimTranscript,
    voiceError,
    audioLevel,
    availableVoices,
    clearVoiceError: () => setVoiceError(null),
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    pauseSpeaking,
    resumeSpeaking,
  };
}
