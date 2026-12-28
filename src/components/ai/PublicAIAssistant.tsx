
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Bot, Send, BookOpen, AlertCircle, ShieldCheck, ExternalLink,
  Cpu, Copy, Check, Square, RefreshCw, History, MessageSquare,
  Plus, Download, ThumbsUp, ThumbsDown, Mic, MicOff, Settings,
  Sun, Moon, RotateCcw, X, Menu, Trash2, PanelLeftClose
} from 'lucide-react';

import { aiProvider } from '../../services/aiProvider';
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

type ThemeMode = 'light' | 'dark';

const ACCENTS = [
  { name: 'Blue', value: '#2563eb' },
  { name: 'Purple', value: '#7c3aed' },
  { name: 'Green', value: '#059669' },
  { name: 'Pink', value: '#db2777' },
  { name: 'Orange', value: '#ea580c' },
  { name: 'Red', value: '#dc2626' }
];

const WELCOME_MESSAGE: Message = {
  id: 'welcome',
  sender: 'assistant',
  text: "👋 Hello! Welcome to UpToSkills AI Assistant!\n\nI'm here to help you learn, grow, and prepare for your career.\n\n✨ **What I can help you with:**\n\n💻 **Technical Learning**\nPython, AI/ML, Cloud and Web Development.\n\n🎯 **Career Preparation**\nInterview preparation, resume tips and professional emails.\n\n🚀 **UpToSkills Programs**\nInternships, Skill Leagues and AI career tools.\n\nWhat would you like to explore today?",
  timestamp: 'Just now'
};

export const PublicAIAssistant: React.FC<{ initiallyOpen?: boolean }> = ({
  initiallyOpen = false
}) => {
  const [isOpen, setIsOpen] = useState(initiallyOpen);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, 'up' | 'down'>>({});
  const [providerStatus, setProviderStatus] = useState(() => aiProvider.getStatus());

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return (localStorage.getItem('public-ai-theme') as ThemeMode) || 'dark';
    } catch {
      return 'dark';
    }
  });

  const [fontFamily, setFontFamily] = useState(() => {
    try {
      return localStorage.getItem('public-ai-font') || 'Inter';
    } catch {
      return 'Inter';
    }
  });

  const [fontSize, setFontSize] = useState(() => {
    try {
      return Number(localStorage.getItem('public-ai-font-size')) || 14;
    } catch {
      return 14;
    }
  });

  const [accent, setAccent] = useState(() => {
    try {
      return localStorage.getItem('public-ai-accent') || '#2563eb';
    } catch {
      return '#2563eb';
    }
  });

  const [chatHistory, setChatHistory] = useState<ChatSession[]>(() => {
    try {
      const saved = localStorage.getItem('public-ai-chat-history');
      return saved ? JSON.parse(saved) as ChatSession[] : [];
    } catch {
      return [];
    }
  });

  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);

  const recognitionRef = useRef<any>(null);
  const activeChatIdRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const revealTimers = useRef<Map<string, number>>(new Map());

  const progressiveRevealEnabled = isAssistantProgressiveRevealEnabled();

  const isLight = theme === 'light';

  const colors = {
    background: isLight ? '#ffffff' : '#111827',
    sidebar: isLight ? '#f3f4f6' : '#0b1220',
    surface: isLight ? '#ffffff' : '#1f2937',
    message: isLight ? '#f3f4f6' : '#243247',
    text: isLight ? '#111827' : '#f9fafb',
    muted: isLight ? '#6b7280' : '#9ca3af',
    border: isLight ? '#d1d5db' : '#374151',
    input: isLight ? '#ffffff' : '#111827'
  };

  useEffect(() => {
    localStorage.setItem('public-ai-theme', theme);
    localStorage.setItem('public-ai-font', fontFamily);
    localStorage.setItem('public-ai-font-size', String(fontSize));
    localStorage.setItem('public-ai-accent', accent);
  }, [theme, fontFamily, fontSize, accent]);

  useEffect(() => {
    if (!isOpen) return;

    let active = true;

    void aiProvider.refreshStatus().then(status => {
      if (active) setProviderStatus(status);
    }).catch(() => {});

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (messages.length <= 1) return;

    const sessionId = activeChatIdRef.current ?? `chat-${Date.now()}`;
    activeChatIdRef.current = sessionId;

    setChatHistory(previous => {
      const firstUserMessage = messages.find(message => message.sender === 'user');

      const session: ChatSession = {
        id: sessionId,
        title: firstUserMessage?.text.slice(0, 40) || 'New conversation',
        updatedAt: new Date().toISOString(),
        messages
      };

      const updated = [
        session,
        ...previous.filter(chat => chat.id !== sessionId)
      ].slice(0, 20);

      try {
        localStorage.setItem('public-ai-chat-history', JSON.stringify(updated));
      } catch (error) {
        console.error('Unable to save chat history:', error);
      }

      return updated;
    });
  }, [messages]);

  useEffect(() => {
    if (!isOpen || showSettings || showHistory) return;

    const conversation = conversationRef.current;
    if (conversation) {
      conversation.scrollTo({
        top: conversation.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages, isTyping, isOpen, showSettings, showHistory]);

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

  useEffect(() => {
    return () => cancelReveal();
  }, [cancelReveal]);

  const revealMessage = useCallback((messageId: string, fullText: string) => {
    if (!progressiveRevealEnabled) {
      setMessages(previous => previous.map(message =>
        message.id === messageId
          ? { ...message, revealedText: fullText, isRevealing: false }
          : message
      ));
      return;
    }

    let index = 0;
    const chunkSize = fullText.length > 1200 ? 14 : 7;

    const step = () => {
      index = Math.min(fullText.length, index + chunkSize);
      const done = index >= fullText.length;

      setMessages(previous => previous.map(message =>
        message.id === messageId
          ? {
              ...message,
              revealedText: fullText.slice(0, index),
              isRevealing: !done
            }
          : message
      ));

      if (!done) {
        const timer = window.setTimeout(step, 18);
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
    setIsTyping(false);

    setMessages(previous => previous.map(message =>
      message.isRevealing
        ? {
            ...message,
            revealedText: message.fullText ?? message.text,
            isRevealing: false
          }
        : message
    ));
  };

  const handleNewChat = () => {
    handleStop();
    activeChatIdRef.current = null;
    setMessages([WELCOME_MESSAGE]);
    setInput('');
    setShowHistory(false);
    setShowSettings(false);
  };

  const openChatFromHistory = (chat: ChatSession) => {
    handleStop();
    activeChatIdRef.current = chat.id;
    setMessages(chat.messages);
    setShowHistory(false);
    setShowSettings(false);
  };

  const handleDeleteChat = (chatId: string) => {
    setChatHistory(previous => {
      const updated = previous.filter(chat => chat.id !== chatId);
      localStorage.setItem('public-ai-chat-history', JSON.stringify(updated));
      return updated;
    });

    if (activeChatIdRef.current === chatId) {
      handleNewChat();
    }
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDownloadChat = () => {
    const chatText = messages.map(message => {
      const sender = message.sender === 'user' ? 'You' : 'UpToSkills AI Assistant';
      return `[${message.timestamp}] ${sender}:\n${message.text}`;
    }).join('\n\n----------------------------------------\n\n');

    const blob = new Blob([
      'UpToSkills AI Assistant - Chat History\n',
      `Downloaded: ${new Date().toLocaleString()}\n\n`,
      chatText
    ], { type: 'text/plain;charset=utf-8' });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `UpToSkills-Chat-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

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
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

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

  const submitQuery = async (queryText: string) => {
    const query = queryText.trim();
    if (!query || isTyping) return;

    const userMessage: Message = {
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

    setMessages(previous => [...previous, userMessage]);
    setInput('');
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

      if (controller.signal.aborted) return;

      const assistantId = String(Date.now() + 1);

      const assistantMessage: Message = {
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

      setMessages(previous => [...previous, assistantMessage]);

      if (progressiveRevealEnabled) {
        revealMessage(assistantId, ragResult.answer);
      }
    } catch (error) {
      if (controller.signal.aborted) return;

      try {
        const { publicRagService } = await import('../../services/publicRagService');
        const fallback = publicRagService.query(query, currentHistory);

        setMessages(previous => [...previous, {
          id: String(Date.now() + 1),
          sender: 'assistant',
          text: fallback.answer,
          responseMeta: fallback,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
          })
        }]);
      } catch {
        setMessages(previous => [...previous, {
          id: String(Date.now() + 1),
          sender: 'assistant',
          text: error instanceof Error
            ? error.message
            : 'The UpToSkills knowledge service could not be loaded. Please try again.',
          failedPrompt: query,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
          })
        }]);
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsTyping(false);
    }
  };

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    await submitQuery(input);
  };

  const resetAppearance = () => {
    setTheme('dark');
    setFontFamily('Inter');
    setFontSize(14);
    setAccent('#2563eb');
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3 bg-blue-600 text-white shadow-xl hover:bg-blue-700 transition-colors"
        >
          <Bot size={21} />
          <span className="font-semibold text-sm">AI Assistant</span>
        </button>
      )}

      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex overflow-hidden"
          style={{
            backgroundColor: colors.background,
            color: colors.text,
            fontFamily,
            fontSize: `${fontSize}px`
          }}
        >
          {/* SIDEBAR */}
          <aside
            className={`${
              sidebarOpen ? 'flex' : 'hidden'
            } w-[260px] shrink-0 flex-col border-r`}
            style={{
              backgroundColor: colors.sidebar,
              borderColor: colors.border
            }}
          >
            <div className="h-16 flex items-center justify-between px-4 border-b"
              style={{ borderColor: colors.border }}>
              <BrandLogo className="w-[115px]" />
              <button
                onClick={() => setSidebarOpen(false)}
                title="Close sidebar"
                className="p-2 hover:bg-gray-500/10"
              >
                <PanelLeftClose size={18} />
              </button>
            </div>

            <div className="p-3">
              <button
                onClick={handleNewChat}
                className="w-full flex items-center gap-3 p-3 text-white font-semibold text-sm hover:opacity-90"
                style={{ backgroundColor: accent }}
              >
                <Plus size={18} />
                New Chat
              </button>
            </div>

            <div className="px-4 pt-3 pb-2">
              <p className="text-xs font-bold uppercase tracking-wider"
                style={{ color: colors.muted }}>
                Recent Chats
              </p>
            </div>

            <div className="flex-1 overflow-y-auto px-2">
              {chatHistory.length === 0 ? (
                <p className="text-xs px-3 py-4" style={{ color: colors.muted }}>
                  No recent conversations yet.
                </p>
              ) : (
                chatHistory.map(chat => (
                  <div
                    key={chat.id}
                    className="group flex items-center gap-1 mb-1"
                  >
                    <button
                      onClick={() => openChatFromHistory(chat)}
                      className="flex-1 min-w-0 flex items-center gap-2 p-3 text-left text-sm hover:bg-gray-500/10"
                    >
                      <MessageSquare size={15} className="shrink-0"
                        style={{ color: accent }} />
                      <span className="truncate">{chat.title}</span>
                    </button>

                    <button
                      onClick={() => handleDeleteChat(chat.id)}
                      title="Delete conversation"
                      className="p-2 opacity-0 group-hover:opacity-100 hover:text-red-500"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="p-3 border-t" style={{ borderColor: colors.border }}>
              <button
                onClick={() => {
                  setShowSettings(true);
                  setShowHistory(false);
                }}
                className="w-full flex items-center gap-3 p-3 text-sm font-medium hover:bg-gray-500/10"
                style={{
                  color: showSettings ? accent : colors.text
                }}
              >
                <Settings size={18} />
                Settings
              </button>

              <button
                onClick={() => setIsOpen(false)}
                className="w-full flex items-center gap-3 p-3 text-sm hover:bg-gray-500/10"
                style={{ color: colors.muted }}
              >
                <X size={18} />
                Close Assistant
              </button>
            </div>
          </aside>

          {/* MAIN AREA */}
          <main className="flex-1 min-w-0 flex flex-col">
            {/* HEADER */}
            <header
              className="h-16 shrink-0 flex items-center justify-between px-4 sm:px-6 border-b"
              style={{
                backgroundColor: colors.surface,
                borderColor: colors.border
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                {!sidebarOpen && (
                  <button
                    onClick={() => setSidebarOpen(true)}
                    className="p-2 hover:bg-gray-500/10"
                    title="Open sidebar"
                  >
                    <Menu size={20} />
                  </button>
                )}

                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-bold">
                    <Bot size={20} style={{ color: accent }} />
                    <span>UpToSkills AI Assistant</span>
                    <ShieldCheck size={16} className="text-emerald-500" />
                  </div>

                  <div className="text-[11px] truncate"
                    style={{ color: colors.muted }}>
                    <Cpu size={11} className="inline mr-1" />
                    {providerStatus.providerName} · {providerStatus.model}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={handleDownloadChat}
                  title="Download conversation"
                  className="p-2 hover:bg-gray-500/10"
                >
                  <Download size={18} />
                </button>

                <button
                  onClick={() => {
                    setShowHistory(true);
                    setShowSettings(false);
                  }}
                  title="Chat history"
                  className="p-2 hover:bg-gray-500/10"
                >
                  <History size={18} />
                </button>

                <button
                  onClick={() => setIsOpen(false)}
                  title="Close assistant"
                  className="p-2 hover:bg-gray-500/10"
                >
                  <X size={20} />
                </button>
              </div>
            </header>

            {/* SETTINGS */}
            {showSettings ? (
              <section className="flex-1 overflow-y-auto p-5 sm:p-8"
                style={{ backgroundColor: colors.background }}>
                <div className="max-w-2xl mx-auto">
                  <div className="flex items-center gap-3 mb-2">
                    <Settings size={25} style={{ color: accent }} />
                    <h2 className="text-2xl font-bold">Settings</h2>
                  </div>

                  <p className="text-sm mb-8" style={{ color: colors.muted }}>
                    Customize the appearance of your AI Assistant.
                  </p>

                  {/* THEME */}
                  <div className="border p-5 mb-5"
                    style={{ borderColor: colors.border }}>
                    <h3 className="font-bold mb-1">Appearance</h3>
                    <p className="text-xs mb-4" style={{ color: colors.muted }}>
                      Choose your preferred theme.
                    </p>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => setTheme('light')}
                        className="border p-4 flex flex-col items-center gap-2"
                        style={{
                          borderColor: theme === 'light' ? accent : colors.border,
                          backgroundColor: isLight ? '#f9fafb' : '#ffffff',
                          color: '#111827'
                        }}
                      >
                        <Sun size={23} />
                        <span className="text-sm font-semibold">Light Mode</span>
                        {theme === 'light' && (
                          <Check size={16} style={{ color: accent }} />
                        )}
                      </button>

                      <button
                        onClick={() => setTheme('dark')}
                        className="border p-4 flex flex-col items-center gap-2"
                        style={{
                          borderColor: theme === 'dark' ? accent : '#4b5563',
                          backgroundColor: '#111827',
                          color: '#ffffff'
                        }}
                      >
                        <Moon size={23} />
                        <span className="text-sm font-semibold">Dark Mode</span>
                        {theme === 'dark' && (
                          <Check size={16} style={{ color: '#60a5fa' }} />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* FONT FAMILY */}
                  <div className="border p-5 mb-5"
                    style={{ borderColor: colors.border }}>
                    <h3 className="font-bold mb-3">Font Family</h3>
                    <select
                      value={fontFamily}
                      onChange={event => setFontFamily(event.target.value)}
                      className="w-full border p-3 outline-none"
                      style={{
                        backgroundColor: colors.input,
                        color: colors.text,
                        borderColor: colors.border
                      }}
                    >
                      <option value="Inter">Inter</option>
                      <option value="Arial">Arial</option>
                      <option value="Georgia">Georgia</option>
                      <option value="Verdana">Verdana</option>
                      <option value="monospace">Monospace</option>
                    </select>
                  </div>

                  {/* FONT SIZE */}
                  <div className="border p-5 mb-5"
                    style={{ borderColor: colors.border }}>
                    <div className="flex justify-between mb-3">
                      <h3 className="font-bold">Font Size</h3>
                      <span className="text-sm" style={{ color: accent }}>
                        {fontSize}px
                      </span>
                    </div>

                    <input
                      type="range"
                      min="12"
                      max="20"
                      step="1"
                      value={fontSize}
                      onChange={event => setFontSize(Number(event.target.value))}
                      className="w-full"
                      style={{ accentColor: accent }}
                    />

                    <div className="flex justify-between text-xs mt-2"
                      style={{ color: colors.muted }}>
                      <span>Small</span>
                      <span>Large</span>
                    </div>
                  </div>

                  {/* ACCENT COLOUR */}
                  <div className="border p-5 mb-5"
                    style={{ borderColor: colors.border }}>
                    <h3 className="font-bold mb-1">Accent Colour</h3>
                    <p className="text-xs mb-4" style={{ color: colors.muted }}>
                      Choose your preferred highlight colour.
                    </p>

                    <div className="flex flex-wrap gap-3">
                      {ACCENTS.map(item => (
                        <button
                          key={item.name}
                          onClick={() => setAccent(item.value)}
                          title={item.name}
                          aria-label={`${item.name} accent colour`}
                          className="w-9 h-9 border-2 flex items-center justify-center"
                          style={{
                            backgroundColor: item.value,
                            borderColor: accent === item.value ? colors.text : 'transparent'
                          }}
                        >
                          {accent === item.value && (
                            <Check size={17} className="text-white" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={resetAppearance}
                    className="flex items-center gap-2 px-5 py-3 border text-sm font-semibold hover:bg-gray-500/10"
                    style={{ borderColor: colors.border }}
                  >
                    <RotateCcw size={16} />
                    Reset to Default Settings
                  </button>
                </div>
              </section>
            ) : showHistory ? (
              <section className="flex-1 overflow-y-auto p-6"
                style={{ backgroundColor: colors.background }}>
                <h2 className="text-xl font-bold mb-5">Chat History</h2>

                {chatHistory.length === 0 ? (
                  <p style={{ color: colors.muted }}>No saved conversations yet.</p>
                ) : (
                  chatHistory.map(chat => (
                    <button
                      key={chat.id}
                      onClick={() => openChatFromHistory(chat)}
                      className="w-full text-left border p-4 mb-2 hover:bg-gray-500/10"
                      style={{ borderColor: colors.border }}
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        <MessageSquare size={16} style={{ color: accent }} />
                        {chat.title}
                      </div>
                      <p className="text-xs mt-2" style={{ color: colors.muted }}>
                        {new Date(chat.updatedAt).toLocaleString()}
                      </p>
                    </button>
                  ))
                )}

                <button
                  onClick={() => setShowHistory(false)}
                  className="mt-4 px-4 py-2 text-sm font-semibold"
                  style={{ backgroundColor: accent, color: '#ffffff' }}
                >
                  Back to Chat
                </button>
              </section>
            ) : (
              <>
                {/* MESSAGES */}
                <div
                  ref={conversationRef}
                  className="flex-1 overflow-y-auto px-4 sm:px-8 py-6"
                  style={{ backgroundColor: colors.background }}
                  role="log"
                  aria-live="polite"
                >
                  <div className="max-w-4xl mx-auto space-y-6">
                    {messages.map(message => (
                      <div
                        key={message.id}
                        className={`flex flex-col ${
                          message.sender === 'user' ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className="max-w-[90%] sm:max-w-[82%] border px-4 sm:px-5 py-4"
                          style={{
                            backgroundColor: message.sender === 'user'
                              ? accent
                              : colors.message,
                            color: message.sender === 'user'
                              ? '#ffffff'
                              : colors.text,
                            borderColor: message.sender === 'user'
                              ? accent
                              : colors.border
                          }}
                        >
                          <SafeMarkdownRenderer
                            content={message.revealedText ?? message.text}
                          />

                          {message.sender === 'assistant' && message.id !== 'welcome' && (
                            <div
                              className="mt-4 pt-3 border-t flex flex-wrap items-center justify-between gap-3 text-xs"
                              style={{
                                borderColor: colors.border,
                                color: colors.muted
                              }}
                            >
                              <div className="flex items-center gap-2">
                                {message.responseMeta?.model && (
                                  <span>
                                    {message.responseMeta.provider?.name || 'Local'}
                                    {' · '}
                                    {message.responseMeta.model}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                {message.failedPrompt && (
                                  <button
                                    onClick={() => void submitQuery(message.failedPrompt!)}
                                    className="flex items-center gap-1 text-orange-500"
                                  >
                                    <RefreshCw size={13} /> Retry
                                  </button>
                                )}

                                {message.isRevealing && (
                                  <button
                                    onClick={() => {
                                      cancelReveal(message.id);
                                      setMessages(previous => previous.map(item =>
                                        item.id === message.id
                                          ? {
                                              ...item,
                                              revealedText: item.fullText ?? item.text,
                                              isRevealing: false
                                            }
                                          : item
                                      ));
                                    }}
                                    className="text-blue-500"
                                  >
                                    Skip
                                  </button>
                                )}

                                <button
                                  onClick={() => handleCopyMessage(message.id, message.text)}
                                  className="flex items-center gap-1 hover:opacity-70"
                                >
                                  {copiedId === message.id
                                    ? <Check size={14} />
                                    : <Copy size={14} />}
                                  {copiedId === message.id ? 'Copied' : 'Copy'}
                                </button>

                                <button
                                  onClick={() => setFeedback(previous => ({
                                    ...previous,
                                    [message.id]: 'up'
                                  }))}
                                  className="p-1 hover:opacity-70"
                                  style={{
                                    color: feedback[message.id] === 'up'
                                      ? '#16a34a'
                                      : colors.muted
                                  }}
                                  title="Helpful"
                                >
                                  <ThumbsUp size={15} />
                                </button>

                                <button
                                  onClick={() => setFeedback(previous => ({
                                    ...previous,
                                    [message.id]: 'down'
                                  }))}
                                  className="p-1 hover:opacity-70"
                                  style={{
                                    color: feedback[message.id] === 'down'
                                      ? '#dc2626'
                                      : colors.muted
                                  }}
                                  title="Not helpful"
                                >
                                  <ThumbsDown size={15} />
                                </button>
                              </div>
                            </div>
                          )}

                          {message.responseMeta?.citations?.length ? (
                            <div className="mt-4 pt-3 border-t space-y-2"
                              style={{ borderColor: colors.border }}>
                              <div className="text-xs font-bold text-emerald-500 flex items-center gap-2">
                                <BookOpen size={14} />
                                SOURCES
                              </div>

                              {message.responseMeta.citations.map((citation, index) => {
                                const safeHref = sanitizeHttpUrl(citation.sourceUrl);

                                return (
                                  <div
                                    key={index}
                                    className="p-3 border text-xs"
                                    style={{
                                      borderColor: colors.border,
                                      backgroundColor: colors.background
                                    }}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-semibold">
                                        {citation.title}
                                        {citation.section ? ` · ${citation.section}` : ''}
                                      </span>

                                      {safeHref && (
                                        <a
                                          href={safeHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="flex items-center gap-1 text-blue-500 shrink-0"
                                        >
                                          Verify <ExternalLink size={12} />
                                        </a>
                                      )}
                                    </div>

                                    <p className="mt-2 text-xs"
                                      style={{ color: colors.muted }}>
                                      {citation.excerpt}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          ) : null}

                          {message.responseMeta?.blocked && (
                            <div className="mt-3 flex items-center gap-2 text-red-500 text-xs font-semibold">
                              <AlertCircle size={14} />
                              Security Policy Enforced
                            </div>
                          )}
                        </div>

                        <span className="text-[11px] mt-2"
                          style={{ color: colors.muted }}>
                          {message.timestamp}
                        </span>
                      </div>
                    ))}

                    {isTyping && (
                      <div
                        className="border p-4 text-sm"
                        style={{
                          backgroundColor: colors.message,
                          borderColor: colors.border,
                          color: colors.muted
                        }}
                      >
                        <span className="animate-pulse">UpToSkills AI is thinking...</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* SUGGESTED PROMPTS */}
                <div
                  className="px-4 sm:px-8 py-3 border-t"
                  style={{
                    backgroundColor: colors.surface,
                    borderColor: colors.border
                  }}
                >
                  <div className="max-w-4xl mx-auto flex flex-wrap gap-2">
                    {[
                      'What is UpToSkills?',
                      'How can I find internship opportunities?',
                      'What learning resources are available?',
                      'How do I access my dashboard?'
                    ].map(prompt => (
                      <button
                        key={prompt}
                        onClick={() => {
                          setInput(prompt);
                          inputRef.current?.focus();
                        }}
                        className="px-3 py-2 border text-xs hover:opacity-75"
                        style={{
                          borderColor: colors.border,
                          color: colors.text
                        }}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* INPUT */}
                <form
                  onSubmit={handleSend}
                  className="px-4 sm:px-8 py-4 border-t"
                  style={{
                    backgroundColor: colors.surface,
                    borderColor: colors.border
                  }}
                >
                  <div className="max-w-4xl mx-auto flex items-center gap-2">
                    <input
                      ref={inputRef}
                      type="text"
                      value={input}
                      maxLength={4000}
                      onChange={event => setInput(event.target.value)}
                      disabled={isTyping}
                      placeholder="Ask anything about Python, AI, internships, resumes..."
                      className="flex-1 min-w-0 border px-4 py-3 outline-none"
                      style={{
                        backgroundColor: colors.input,
                        borderColor: colors.border,
                        color: colors.text
                      }}
                    />

                    <button
                      type="button"
                      onClick={toggleVoiceInput}
                      disabled={isTyping}
                      title={isListening ? 'Stop voice input' : 'Start voice input'}
                      className="p-3 border"
                      style={{
                        borderColor: colors.border,
                        backgroundColor: isListening ? '#dc2626' : colors.message,
                        color: isListening ? '#ffffff' : colors.text
                      }}
                    >
                      {isListening ? <MicOff size={19} /> : <Mic size={19} />}
                    </button>

                    {isTyping ? (
                      <button
                        type="button"
                        onClick={handleStop}
                        className="p-3 text-white"
                        style={{ backgroundColor: '#dc2626' }}
                        title="Stop generating"
                      >
                        <Square size={19} />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={!input.trim()}
                        className="p-3 text-white disabled:opacity-40"
                        style={{ backgroundColor: accent }}
                        title="Send message"
                      >
                        <Send size={19} />
                      </button>
                    )}
                  </div>
                </form>
              </>
            )}
          </main>
        </div>
      )}
    </>
  );
};
