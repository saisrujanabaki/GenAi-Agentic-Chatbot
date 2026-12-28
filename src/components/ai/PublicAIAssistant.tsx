
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Bot, X, Send, BookOpen, AlertCircle, ShieldCheck, ExternalLink,
  Cpu, Copy, Check, Square, RefreshCw, History, MessageSquare,
  Plus, Download, ThumbsUp, ThumbsDown, Mic, MicOff,
  Settings, Sun, Moon, RotateCcw, Maximize2, Minimize2
} from 'lucide-react';
import { aiProvider } from '../../services/aiProvider';
import { useDraggableAssistant } from '../../hooks/useDraggableAssistant';
import { isAssistantProgressiveRevealEnabled } from '../../services/assistantReveal';
import type { RagResponse, ConversationMessage } from '../../types';
import { BrandLogo } from '../common/BrandLogo';
import { SafeMarkdownRenderer } from './SafeMarkdownRenderer';
import { sanitizeHttpUrl } from '../../services/runtimeConfig';

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  fullText?: string;
  revealedText?: string;
  isRevealing?: boolean;
  responseMeta?: RagResponse;
  timestamp: string;
  failedPrompt?: string;
}

interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
  messages: Message[];
}

export const PublicAIAssistant: React.FC<{ initiallyOpen?: boolean }> = ({
  initiallyOpen = false
}) => {
  const [isOpen, setIsOpen] = useState(initiallyOpen);
  const [isExpanded, setIsExpanded] = useState(false);
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const [chatHistory, setChatHistory] = useState<ChatSession[]>(() => {
    try {
      const saved = localStorage.getItem('public-ai-chat-history');
      return saved ? JSON.parse(saved) as ChatSession[] : [];
    } catch {
      return [];
    }
  });

  const [showHistory, setShowHistory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState('Appearance');
  const [mobileSettingsMenu, setMobileSettingsMenu] = useState(false);

  const [aiTheme, setAiTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('public-ai-theme') === 'light'
        ? 'light'
        : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [aiFont, setAiFont] = useState(() => {
    try {
      return localStorage.getItem('public-ai-font') || 'Inter';
    } catch {
      return 'Inter';
    }
  });

  const [aiFontSize, setAiFontSize] = useState(() => {
    try {
      return Number(localStorage.getItem('public-ai-font-size')) || 14;
    } catch {
      return 14;
    }
  });

  const [aiAccent, setAiAccent] = useState(() => {
    try {
      return localStorage.getItem('public-ai-accent') || '#2563eb';
    } catch {
      return '#2563eb';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('public-ai-theme', aiTheme);
      localStorage.setItem('public-ai-font', aiFont);
      localStorage.setItem('public-ai-font-size', String(aiFontSize));
      localStorage.setItem('public-ai-accent', aiAccent);
    } catch {
      // Appearance settings are optional.
    }
  }, [aiTheme, aiFont, aiFontSize, aiAccent]);

  const resetSettings = () => {
    setAiTheme('dark');
    setAiFont('Inter');
    setAiFontSize(14);
    setAiAccent('#2563eb');
  };

  const activeChatIdRef = useRef<string | null>(null);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: "👋 Hello! Welcome to UpToSkills AI Assistant!\n\nI'm here to help you learn, grow, and prepare for your career.\n\n✨ **What I can help you with:**\n\n💻 **Technical Learning**\nPython, AI/ML, Cloud and Web Development.\n\n🎯 **Career Preparation**\nInterview preparation, resume tips and professional emails.\n\n🚀 **UpToSkills Programs**\nInternships, Skill Leagues and AI career tools.\n\nWhat would you like to explore today?",
      timestamp: 'Just now'
    }
  ]);

  const [isTyping, setIsTyping] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, 'up' | 'down'>>({});
  const [providerStatus, setProviderStatus] = useState(() => aiProvider.getStatus());

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const drag = useDraggableAssistant({ scope: 'public' });

  const [viewport, setViewport] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800
  });

  const shouldAutoScrollRef = useRef(true);
  const revealTimers = useRef<Map<string, number>>(new Map());
  const progressiveRevealEnabled = isAssistantProgressiveRevealEnabled();

  const cancelReveal = useCallback((messageId?: string) => {
    if (messageId) {
      const timer = revealTimers.current.get(messageId);
      if (timer) window.clearTimeout(timer);
      revealTimers.current.delete(messageId);
    } else {
      revealTimers.current.forEach(timer => window.clearTimeout(timer));
      revealTimers.current.clear();
    }
  }, []);

  const revealMessage = useCallback((messageId: string, fullText: string) => {
    if (!progressiveRevealEnabled) {
      setMessages(prev => prev.map(message =>
        message.id === messageId
          ? { ...message, revealedText: fullText, isRevealing: false }
          : message
      ));
      return;
    }

    const chunkSize = fullText.length > 1200 ? 14 : 7;
    const delay = 18;
    let index = 0;

    const step = () => {
      index = Math.min(fullText.length, index + chunkSize);
      const done = index >= fullText.length;

      setMessages(prev => prev.map(message =>
        message.id === messageId
          ? {
              ...message,
              revealedText: fullText.slice(0, index),
              isRevealing: !done
            }
          : message
      ));

      if (!done) {
        const timer = window.setTimeout(step, delay);
        revealTimers.current.set(messageId, timer);
      } else {
        revealTimers.current.delete(messageId);
      }
    };

    step();
  }, [progressiveRevealEnabled]);

  const handleStop = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    cancelReveal();

    setMessages(prev => prev.map(message =>
      message.isRevealing
        ? {
            ...message,
            revealedText: message.fullText ?? message.text,
            isRevealing: false
          }
        : message
    ));

    setIsTyping(false);
  };

  const openChatFromHistory = (chat: ChatSession) => {
    handleStop();
    activeChatIdRef.current = chat.id;
    setMessages(chat.messages);
    setShowHistory(false);
    setShowSettings(false);
  };

  useEffect(() => {
    if (messages.length <= 1) return;

    const sessionId = activeChatIdRef.current ?? `chat-${Date.now()}`;
    activeChatIdRef.current = sessionId;

    setChatHistory(previous => {
      const firstUserMessage = messages.find(
        message => message.sender === 'user'
      );

      const session: ChatSession = {
        id: sessionId,
        title: firstUserMessage?.text.slice(0, 40) || 'New conversation',
        updatedAt: new Date().toISOString(),
        messages
      };

      const updatedHistory = [
        session,
        ...previous.filter(chat => chat.id !== sessionId)
      ].slice(0, 20);

      try {
        localStorage.setItem(
          'public-ai-chat-history',
          JSON.stringify(updatedHistory)
        );
      } catch (error) {
        console.error('Unable to save chat history:', error);
      }

      return updatedHistory;
    });
  }, [messages]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    void aiProvider.refreshStatus()
      .then(status => {
        if (active) setProviderStatus(status);
      })
      .catch(() => {
        // Local engine remains available.
      });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (showSettings) {
          setShowSettings(false);
        } else if (showHistory) {
          setShowHistory(false);
        } else if (isExpanded) {
          setIsExpanded(false);
        } else {
          setIsOpen(false);
          launcherRef.current?.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, showSettings, showHistory, isExpanded]);

  useEffect(() => {
    if (!isOpen) return;
    const conversation = conversationRef.current;
    if (conversation) conversation.scrollTop = 0;
  }, [isOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const onResize = () => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight
      });
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const conversation = conversationRef.current;
    if (!conversation) return;

    const handleScroll = () => {
      const nearBottom =
        conversation.scrollHeight -
        conversation.scrollTop -
        conversation.clientHeight < 100;

      shouldAutoScrollRef.current = nearBottom;
    };

    conversation.addEventListener('scroll', handleScroll, { passive: true });
    return () => conversation.removeEventListener('scroll', handleScroll);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !shouldAutoScrollRef.current) return;
    const conversation = conversationRef.current;

    if (conversation) {
      conversation.scrollTo({
        top: conversation.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages, isTyping, isOpen]);

  const toggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const speechWindow = window as typeof window & {
      SpeechRecognition?: new () => any;
      webkitSpeechRecognition?: new () => any;
    };

    const SpeechRecognition =
      speechWindow.SpeechRecognition ||
      speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('Voice input is not supported. Please use Google Chrome.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results)
        .map((result: any) => result[0]?.transcript || '')
        .join(' ');
      setInput(transcript);
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognition.onerror = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDownloadChat = () => {
    if (messages.length === 0) {
      alert('There is no conversation to download.');
      return;
    }

    const chatText = messages.map(message => {
      const sender =
        message.sender === 'user' ? 'You' : 'UpToSkills AI Assistant';
      return `[${message.timestamp}] ${sender}:\n${message.text}`;
    }).join('\n\n----------------------------------------\n\n');

    const content = [
      'UpToSkills AI Assistant - Chat History',
      `Downloaded: ${new Date().toLocaleString()}`,
      '',
      chatText
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `UpToSkills-Chat-${new Date().toISOString().slice(0, 10)}.txt`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const submitQuery = async (queryText: string) => {
    const query = queryText.trim();
    if (!query || isTyping) return;

    const userMsg: Message = {
      id: String(Date.now()),
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
      })
    };

    const currentHistory: ConversationMessage[] = messages.map(message => ({
      role: message.sender,
      content: message.text
    }));

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    shouldAutoScrollRef.current = true;
    setIsTyping(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const { publicRagService } = await import('../../services/publicRagService');

      const ragResult = await publicRagService.queryAsync(
        query,
        currentHistory,
        { signal: controller.signal }
      );

      const assistantId = String(Date.now() + 1);

      const assistantMsg: Message = {
        id: assistantId,
        sender: 'assistant',
        text: ragResult.answer,
        fullText: ragResult.answer,
        revealedText: progressiveRevealEnabled ? '' : ragResult.answer,
        isRevealing: progressiveRevealEnabled,
        responseMeta: ragResult,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit'
        })
      };

      setMessages(prev => [...prev, assistantMsg]);

      if (progressiveRevealEnabled) {
        revealMessage(assistantId, ragResult.answer);
      }
    } catch (err) {
      if (controller.signal.aborted) {
        setMessages(prev => [...prev, {
          id: String(Date.now() + 1),
          sender: 'assistant',
          text: 'Generation stopped.',
          failedPrompt: query,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
          })
        }]);
      } else {
        try {
          const { publicRagService } = await import('../../services/publicRagService');
          const fallbackResult = publicRagService.query(query, currentHistory);

          setMessages(prev => [...prev, {
            id: String(Date.now() + 1),
            sender: 'assistant',
            text: fallbackResult.answer,
            responseMeta: fallbackResult,
            timestamp: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit'
            })
          }]);
        } catch {
          setMessages(prev => [...prev, {
            id: String(Date.now() + 1),
            sender: 'assistant',
            text: err instanceof Error
              ? err.message
              : 'The UpToSkills knowledge service could not be loaded. Please try again.',
            failedPrompt: query,
            timestamp: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit'
            })
          }]);
        }
      }
    } finally {
      abortControllerRef.current = null;
      setIsTyping(false);
    }
  };

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    await submitQuery(input);
  };

  const panelWidth = Math.min(520, viewport.width - 16);
  const panelHeight = Math.min(560, viewport.height - 88);
  const panelMargin = 8;

  let baseLeft = drag.position?.left ?? viewport.width - 187 - 16;
  let baseTop = drag.position?.top ?? viewport.height - 46 - 16;

  const globalLeft = Math.min(
    Math.max(panelMargin, baseLeft),
    viewport.width - panelWidth - panelMargin
  );

  const globalTop = Math.min(
    Math.max(panelMargin, baseTop),
    viewport.height - panelHeight - panelMargin
  );

  const panelOffsetX = globalLeft - baseLeft;
  const panelOffsetY = globalTop - baseTop;

  const settingsTabs = ['Appearance', 'Typography', 'Accent Colour'];

  const dark = aiTheme === 'dark';
  const settingsBackground = dark ? '#111827' : '#ffffff';
  const settingsSidebar = dark ? '#0b1220' : '#f3f4f6';
  const settingsText = dark ? '#f9fafb' : '#111827';
  const settingsBorder = dark ? '#374151' : '#e5e7eb';

  return (
    <div
      ref={drag.containerRef}
      style={
        isExpanded
          ? {
              position: 'fixed',
              inset: 0,
              left: 0,
              top: 0,
              transform: 'none',
              zIndex: 100
            }
          : drag.style
      }
      className={`fixed ${isExpanded ? 'inset-0 z-[100]' : 'z-50'}`}
    >
      {!isOpen && (
        <button
          ref={launcherRef}
          type="button"
          onPointerDown={drag.startDrag}
          onClick={() => {
            if (drag.consumeDrag()) return;
            setIsOpen(true);
          }}
          aria-expanded={false}
          title="Drag to move; click to open"
          className="flex items-center gap-2.5 px-4 py-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white font-bold shadow-2xl hover:scale-105 active:scale-95 transition-all duration-200 border border-white/20 min-h-[44px] touch-none select-none"
          style={{
            userSelect: 'none',
            WebkitUserSelect: 'none',
            WebkitTouchCallout: 'none',
            touchAction: 'none'
          }}
          aria-label="Open UpToSkills AI Assistant"
        >
          <Bot className="w-5 h-5" />
          <span className="text-sm">AI Assistant</span>
          <span className="w-2 h-2 bg-emerald-400" />
        </button>
      )}

      {isOpen && (
        <div
          role="dialog"
          aria-label="UpToSkills AI Assistant"
          aria-modal={isExpanded}
          className={`${
            isExpanded
              ? 'w-screen h-[100dvh] max-w-none'
              : 'w-[calc(100vw-1rem)] sm:w-[650px] max-w-[min(650px,calc(100vw-1rem))] h-[min(560px,calc(100dvh-5.5rem))]'
          } bg-[#1f2937] border border-gray-700 shadow-2xl flex flex-col overflow-hidden`}
          style={
            isExpanded
              ? { transform: 'none' }
              : { transform: `translate(${panelOffsetX}px, ${panelOffsetY}px)` }
          }
        >
          {/* Header */}
          <div
            onPointerDown={event => {
              if ((event.target as HTMLElement).closest('button')) return;
              if (!isExpanded) drag.startDrag(event);
            }}
            className="bg-gradient-to-r from-slate-950 via-blue-900/80 to-indigo-950 p-4 sm:p-5 border-b border-blue-500/20 flex items-center justify-between gap-3 shadow-lg"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandLogo className="w-[96px] shrink-0" />

              <div className="min-w-0">
                <div className="text-sm font-bold text-white flex items-center gap-1.5 truncate">
                  <span className="truncate">UpToSkills AI</span>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                </div>
                <div className="text-[10px] sm:text-[11px] text-gray-300 flex items-center gap-1 truncate">
                  <Cpu className="w-3 h-3 text-blue-400 shrink-0" />
                  <span className="truncate">
                    {providerStatus.providerName} · {providerStatus.model}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowHistory(prev => !prev);
                  setShowSettings(false);
                }}
                title="Chat History"
                aria-label="Chat History"
                className={`w-9 h-9 flex items-center justify-center bg-transparent border-0 transition-colors ${
                  showHistory ? 'text-blue-400' : 'text-white hover:text-blue-400'
                }`}
              >
                <History className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleDownloadChat}
                title="Download Chat"
                aria-label="Download Chat"
                className="w-9 h-9 flex items-center justify-center bg-transparent border-0 text-white hover:text-blue-400"
              >
                <Download className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  handleStop();
                  activeChatIdRef.current = null;
                  setMessages([messages[0]]);
                  setInput('');
                  setShowHistory(false);
                  setShowSettings(false);
                }}
                title="New Chat"
                aria-label="New Chat"
                className="w-9 h-9 flex items-center justify-center bg-transparent border-0 text-white hover:text-blue-400"
              >
                <Plus className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowSettings(true);
                  setShowHistory(false);
                  setSettingsTab('Appearance');
                }}
                title="Settings"
                aria-label="Settings"
                className={`w-9 h-9 flex items-center justify-center bg-transparent border-0 ${
                  showSettings ? 'text-blue-400' : 'text-white hover:text-blue-400'
                }`}
              >
                <Settings className="w-4 h-4" />
              </button>

              {/* Full screen / Restore button */}
              <button
                type="button"
                onClick={() => setIsExpanded(prev => !prev)}
                title={isExpanded ? 'Restore floating chatbot' : 'Expand to full screen'}
                aria-label={isExpanded ? 'Restore floating chatbot' : 'Expand to full screen'}
                aria-pressed={isExpanded}
                className="w-9 h-9 flex items-center justify-center bg-transparent border-0 text-white hover:text-blue-400"
              >
                {isExpanded ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={drag.moveToCenter}
                disabled={isExpanded}
                title="Move assistant to center"
                aria-label="Move assistant to center"
                className="h-9 px-2 bg-transparent border-0 text-xs font-medium text-white hover:text-blue-400 disabled:opacity-40"
              >
                Center
              </button>

              <button
                type="button"
                onClick={drag.moveToCorner}
                disabled={isExpanded}
                title="Move assistant to corner"
                aria-label="Move assistant to corner"
                className="h-9 px-2 bg-transparent border-0 text-xs font-medium text-white hover:text-blue-400 disabled:opacity-40"
              >
                Corner
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsExpanded(false);
                  setIsOpen(false);
                }}
                title="Close AI Assistant"
                aria-label="Close AI Assistant"
                className="w-9 h-9 flex items-center justify-center bg-transparent border-0 text-white hover:text-blue-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Settings screen */}
          {showSettings ? (
            <div
              className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden"
              style={{
                background: settingsBackground,
                color: settingsText,
                fontFamily: aiFont,
                fontSize: `${aiFontSize}px`
              }}
            >
              <aside
                className="shrink-0 sm:w-48 border-b sm:border-b-0 sm:border-r"
                style={{
                  background: settingsSidebar,
                  borderColor: settingsBorder
                }}
              >
                <div
                  className="hidden sm:block p-4 font-bold text-sm border-b"
                  style={{ borderColor: settingsBorder }}
                >
                  Settings
                </div>

                <div className="sm:hidden flex items-center justify-between px-3 pt-3">
                  <span className="font-bold text-sm">Settings navigation</span>
                  <button
                    type="button"
                    onClick={() => setMobileSettingsMenu(prev => !prev)}
                    className="px-3 py-1.5 border text-xs"
                    style={{ borderColor: settingsBorder }}
                  >
                    {mobileSettingsMenu ? 'Hide menu' : 'Show menu'}
                  </button>
                </div>

                <nav className={`${
                  mobileSettingsMenu ? 'flex' : 'hidden'
                } sm:flex flex-col gap-1 p-2`}>
                  {settingsTabs.map(tab => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setSettingsTab(tab);
                        setMobileSettingsMenu(false);
                      }}
                      className="w-full text-left px-3 py-3 text-xs border-l-2 transition-colors"
                      style={{
                        borderColor: settingsTab === tab ? aiAccent : 'transparent',
                        color: settingsTab === tab ? aiAccent : settingsText,
                        background: settingsTab === tab
                          ? `${aiAccent}18`
                          : 'transparent'
                      }}
                    >
                      {tab}
                    </button>
                  ))}
                </nav>

                <div className="hidden sm:block p-2 mt-2">
                  <button
                    type="button"
                    onClick={resetSettings}
                    className="w-full flex items-center gap-2 px-3 py-3 text-xs hover:bg-gray-500/10"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Reset defaults
                  </button>
                </div>
              </aside>

              <main className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
                <div className="flex items-center justify-between gap-3 mb-6">
                  <h2 className="text-lg font-bold">{settingsTab}</h2>
                  <button
                    type="button"
                    onClick={() => setShowSettings(false)}
                    className="px-3 py-2 border text-xs hover:opacity-70"
                    style={{ borderColor: settingsBorder }}
                  >
                    Back to chat
                  </button>
                </div>

                {settingsTab === 'Appearance' && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="font-semibold text-sm mb-3">Theme</h3>
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => setAiTheme('light')}
                          className="flex items-center gap-2 px-4 py-3 border"
                          style={{
                            borderColor: aiTheme === 'light' ? aiAccent : settingsBorder,
                            background: aiTheme === 'light' ? `${aiAccent}18` : 'transparent'
                          }}
                        >
                          <Sun size={18} /> Light
                        </button>

                        <button
                          type="button"
                          onClick={() => setAiTheme('dark')}
                          className="flex items-center gap-2 px-4 py-3 border"
                          style={{
                            borderColor: aiTheme === 'dark' ? aiAccent : settingsBorder,
                            background: aiTheme === 'dark' ? `${aiAccent}18` : 'transparent'
                          }}
                        >
                          <Moon size={18} /> Dark
                        </button>
                      </div>
                    </div>

                    <p className="text-xs opacity-70">
                      Your selected theme is saved automatically.
                    </p>
                  </div>
                )}

                {settingsTab === 'Typography' && (
                  <div className="space-y-6">
                    <div>
                      <label className="block text-sm font-semibold mb-2">
                        Font family
                      </label>
                      <select
                        value={aiFont}
                        onChange={event => setAiFont(event.target.value)}
                        className="w-full max-w-xs p-3 border bg-transparent"
                        style={{ borderColor: settingsBorder, color: settingsText }}
                      >
                        <option value="Inter">Inter</option>
                        <option value="Arial">Arial</option>
                        <option value="Georgia">Georgia</option>
                        <option value="Verdana">Verdana</option>
                        <option value="monospace">Monospace</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold mb-2">
                        Font size: {aiFontSize}px
                      </label>
                      <input
                        type="range"
                        min="12"
                        max="20"
                        value={aiFontSize}
                        onChange={event => setAiFontSize(Number(event.target.value))}
                        className="w-full max-w-xs"
                        style={{ accentColor: aiAccent }}
                      />
                    </div>
                  </div>
                )}

                {settingsTab === 'Accent Colour' && (
                  <div>
                    <h3 className="font-semibold text-sm mb-3">
                      Choose accent colour
                    </h3>
                    <div className="flex flex-wrap gap-3">
                      {[
                        '#2563eb',
                        '#7c3aed',
                        '#059669',
                        '#dc2626',
                        '#ea580c',
                        '#db2777'
                      ].map(colour => (
                        <button
                          key={colour}
                          type="button"
                          onClick={() => setAiAccent(colour)}
                          aria-label={`Choose ${colour}`}
                          title={colour}
                          className="w-10 h-10 border-2"
                          style={{
                            backgroundColor: colour,
                            borderColor: aiAccent === colour ? settingsText : 'transparent',
                            outline: aiAccent === colour
                              ? `2px solid ${colour}`
                              : 'none'
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div
                  className="sm:hidden mt-8 border-t pt-4"
                  style={{ borderColor: settingsBorder }}
                >
                  <button
                    type="button"
                    onClick={resetSettings}
                    className="flex items-center gap-2 text-sm"
                  >
                    <RotateCcw size={16} />
                    Reset defaults
                  </button>
                </div>
              </main>
            </div>
          ) : showHistory ? (
            /* Chat history */
            <div className="flex-1 overflow-y-auto p-4 bg-[#111827]/80">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-white font-bold">Chat History</h3>
                <button
                  type="button"
                  onClick={() => setShowHistory(false)}
                  className="text-blue-400 text-sm hover:text-blue-300"
                >
                  Back to chat
                </button>
              </div>

              {chatHistory.length === 0 ? (
                <p className="text-gray-400 text-sm">
                  No saved conversations yet.
                </p>
              ) : (
                chatHistory.map(chat => (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => openChatFromHistory(chat)}
                    className="w-full text-left p-3 mb-2 bg-gray-800 hover:bg-gray-700 text-white border border-gray-700"
                  >
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-blue-400" />
                      <span className="text-sm font-medium">{chat.title}</span>
                    </div>
                    <p className="text-xs text-gray-400 mt-1">
                      {new Date(chat.updatedAt).toLocaleString()}
                    </p>
                  </button>
                ))
              )}
            </div>
          ) : (
            /* Conversation */
            <div
              ref={conversationRef}
              role="log"
              aria-live="polite"
              aria-label="AI conversation messages"
              className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#111827]/80 overscroll-contain"
            >
              {messages.map(msg => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.sender === 'user' ? 'items-end' : 'items-start'
                  } ai-message-in`}
                >
                  <div
                    className={`max-w-[90%] px-4 sm:px-5 py-3 text-xs sm:text-sm leading-relaxed transition-all duration-200 ${
                      msg.sender === 'user'
                        ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg'
                        : 'bg-gradient-to-br from-[#243247] to-[#1e293b] text-white border border-slate-600/50 shadow-lg'
                    }`}
                  >
                    <SafeMarkdownRenderer content={msg.revealedText ?? msg.text} />

                    {msg.sender === 'assistant' && msg.id !== 'welcome' && (
                      <div className="mt-2 pt-1.5 border-t border-gray-700/50 flex flex-wrap items-center justify-between gap-2 text-[10px] text-gray-400">
                        <div className="flex items-center gap-2">
                          {msg.responseMeta?.model && (
                            <span>
                              {msg.responseMeta.provider?.name || 'Local'} · {msg.responseMeta.model}
                            </span>
                          )}
                          {msg.responseMeta?.usage?.totalTokens && (
                            <span>· {msg.responseMeta.usage.totalTokens} tokens</span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          {msg.failedPrompt && (
                            <button
                              type="button"
                              onClick={() => void submitQuery(msg.failedPrompt!)}
                              className="inline-flex items-center gap-1 text-orange-300 hover:text-orange-200"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Retry</span>
                            </button>
                          )}

                          {msg.isRevealing && (
                            <button
                              type="button"
                              onClick={() => {
                                cancelReveal(msg.id);
                                setMessages(prev => prev.map(message =>
                                  message.id === msg.id
                                    ? {
                                        ...message,
                                        revealedText: message.fullText ?? message.text,
                                        isRevealing: false
                                      }
                                    : message
                                ));
                              }}
                              className="inline-flex items-center gap-1 text-blue-300"
                            >
                              Skip
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg.id, msg.text)}
                            className="inline-flex items-center gap-1 text-gray-300 hover:text-white"
                          >
                            {copiedId === msg.id
                              ? <Check className="w-3 h-3 text-emerald-400" />
                              : <Copy className="w-3 h-3" />}
                            <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setFeedback(prev => ({ ...prev, [msg.id]: 'up' }))}
                            className={`inline-flex items-center gap-1 px-2 py-1 border ${
                              feedback[msg.id] === 'up'
                                ? 'text-green-400 border-green-500'
                                : 'text-gray-300 border-gray-600 hover:text-green-400'
                            }`}
                          >
                            <ThumbsUp className="w-4 h-4" />
                            <span>Like</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setFeedback(prev => ({ ...prev, [msg.id]: 'down' }))}
                            className={`inline-flex items-center gap-1 px-2 py-1 border ${
                              feedback[msg.id] === 'down'
                                ? 'text-red-400 border-red-500'
                                : 'text-gray-300 border-gray-600 hover:text-red-400'
                            }`}
                          >
                            <ThumbsDown className="w-4 h-4" />
                            <span>Dislike</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {msg.responseMeta && msg.responseMeta.citations.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-gray-700/80 space-y-1.5">
                        <div className="text-[10px] font-bold text-emerald-400 flex items-center gap-1 uppercase tracking-wider">
                          <BookOpen className="w-3 h-3" />
                          <span>Sources:</span>
                        </div>

                        {msg.responseMeta.citations.map((citation, index) => {
                          const safeHref = sanitizeHttpUrl(citation.sourceUrl);

                          return (
                            <div
                              key={index}
                              className="text-[11px] text-gray-300 bg-gray-900/80 p-2 border border-gray-800 space-y-0.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-gray-100 truncate">
                                  {citation.title}{citation.section ? ` · ${citation.section}` : ''}
                                </span>

                                {safeHref && (
                                  <a
                                    href={safeHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-blue-400 hover:underline flex items-center gap-0.5 shrink-0"
                                  >
                                    <span>Verify</span>
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                )}
                              </div>

                              <p className="text-[10px] text-gray-400 line-clamp-2">
                                {citation.excerpt}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {msg.responseMeta?.blocked && (
                      <div className="mt-1.5 text-[11px] text-red-400 flex items-center gap-1 font-semibold">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>Security Policy Enforced</span>
                      </div>
                    )}
                  </div>

                  <span className="text-[10px] text-gray-400 mt-1 px-1">
                    {msg.timestamp}
                  </span>
                </div>
              ))}

              {isTyping && (
                <div
                  role="status"
                  aria-live="polite"
                  aria-label="Assistant is thinking"
                  className="flex items-center gap-3 text-xs text-gray-200 bg-gray-800/80 p-3 w-56 border border-gray-700/80"
                >
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-blue-400 ai-thinking-dot" />
                    <span className="w-1.5 h-1.5 bg-indigo-400 ai-thinking-dot" />
                    <span className="w-1.5 h-1.5 bg-purple-400 ai-thinking-dot" />
                  </span>
                  <span className="ai-status-shimmer">Thinking…</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}

          {/* Quick prompts */}
          {!showSettings && !showHistory && (
            <div className="px-3 py-2 bg-gray-900/90 border-t border-gray-800 flex flex-wrap items-center gap-1.5 text-[11px]">
              {[
                ['What is UpToSkills?', 'What is UpToSkills?'],
                ['Internships', 'How can I find internship opportunities?'],
                ['Learning Resources', 'What learning resources are available?'],
                ['Dashboard', 'How do I access my dashboard?']
              ].map(([label, query]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setInput(query);
                    inputRef.current?.focus();
                  }}
                  className="px-3.5 py-2 bg-gradient-to-r from-blue-900/70 to-indigo-900/70 text-blue-100 hover:from-blue-700 hover:to-indigo-700 hover:text-white border border-blue-500/30 whitespace-nowrap transition-all duration-200"
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Input area */}
          {!showSettings && !showHistory && (
            <form
              onSubmit={handleSend}
              className="p-3 bg-[#1f2937] border-t border-gray-700 flex items-center gap-2"
            >
              <label htmlFor="public-ai-input" className="sr-only">
                Ask the UpToSkills AI Assistant
              </label>

              <input
                id="public-ai-input"
                ref={inputRef}
                type="text"
                maxLength={4000}
                value={input}
                onChange={event => setInput(event.target.value)}
                disabled={isTyping}
                placeholder="Ask anything (Python, AI, internships, resumes)..."
                className="flex-1 min-w-0 px-3 py-2 bg-gray-900 border border-gray-700 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
              />

              <button
                type="button"
                onClick={toggleVoiceInput}
                disabled={isTyping}
                title={isListening ? 'Stop voice input' : 'Start voice input'}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                aria-pressed={isListening}
                className={`p-2 sm:p-2.5 text-white transition-colors shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center ${
                  isListening
                    ? 'bg-red-600 hover:bg-red-500 animate-pulse'
                    : 'bg-gray-700 hover:bg-gray-600'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              {isTyping ? (
                <button
                  type="button"
                  onClick={handleStop}
                  className="p-2 sm:p-2.5 bg-red-600 text-white hover:bg-red-500 shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center"
                  aria-label="Stop response generation"
                >
                  <Square className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="p-2 sm:p-2.5 bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-40 disabled:hover:bg-blue-600 shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center"
                  aria-label="Send query"
                >
                  <Send className="w-4 h-4" />
                </button>
              )}
            </form>
          )}
        </div>
      )}
    </div>
  );
};
