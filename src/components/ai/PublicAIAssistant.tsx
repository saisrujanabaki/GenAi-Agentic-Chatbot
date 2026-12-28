import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Bot,
  X,
  Send,
  BookOpen,
  AlertCircle,
  ShieldCheck,
  ExternalLink,
  Cpu,
  Copy,
  Check,
  Square,
  RefreshCw,
  MessageSquare,
  Plus,
  Download,
  ThumbsUp,
  ThumbsDown,
  Mic,
  MicOff,
  Settings,
  Sun,
  Moon,
  RotateCcw,
  PanelLeftClose,
  PanelLeftOpen,
  Maximize2,
  Minimize2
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

const WELCOME_MESSAGE: Message = {
  id: 'welcome',
  sender: 'assistant',
  text: `👋 Hello! Welcome to UpToSkills AI Assistant!

I'm here to help you learn, grow, and prepare for your career.

✨ **What I can help you with:**

💻 **Technical Learning**
Python, AI/ML, Cloud and Web Development.

🎯 **Career Preparation**
Interview preparation, resume tips and professional emails.

🚀 **UpToSkills Programs**
Internships, Skill Leagues and AI career tools.

What would you like to explore today?`,
  timestamp: 'Just now'
};

const ACCENT_PRESETS = [
  { name: 'Blue', value: '#2563eb' },
  { name: 'Purple', value: '#7c3aed' },
  { name: 'Teal', value: '#0d9488' },
  { name: 'Rose', value: '#e11d48' },
  { name: 'Orange', value: '#ea580c' }
];

export const PublicAIAssistant: React.FC<{
  initiallyOpen?: boolean;
}> = ({ initiallyOpen = false }) => {

  const [isOpen, setIsOpen] = useState(initiallyOpen);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showSettings, setShowSettings] = useState(false);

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

  const [messages, setMessages] = useState<Message[]>([
    WELCOME_MESSAGE
  ]);

  const [isTyping, setIsTyping] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<
    Record<string, 'up' | 'down'>
  >({});

  const [providerStatus, setProviderStatus] = useState(
    () => aiProvider.getStatus()
  );

  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    localStorage.getItem('public-ai-theme') === 'light'
      ? 'light'
      : 'dark'
  );

  const [fontSize, setFontSize] = useState(
    localStorage.getItem('public-ai-font-size') || '14'
  );

  const [fontFamily, setFontFamily] = useState(
    localStorage.getItem('public-ai-font-family') ||
    'Inter, system-ui, sans-serif'
  );

  const [accent, setAccent] = useState(
    localStorage.getItem('public-ai-accent') || '#2563eb'
  );

  const activeChatIdRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const drag = useDraggableAssistant({ scope: 'public' });

  const shouldAutoScrollRef = useRef(true);
  const revealTimers = useRef<Map<string, number>>(new Map());

  const progressiveRevealEnabled =
    isAssistantProgressiveRevealEnabled();

  const [viewport, setViewport] = useState({
    width: typeof window !== 'undefined'
      ? window.innerWidth
      : 1280,
    height: typeof window !== 'undefined'
      ? window.innerHeight
      : 800
  });

  const cancelReveal = useCallback((messageId?: string) => {
    if (messageId) {
      const timer = revealTimers.current.get(messageId);

      if (timer) {
        window.clearTimeout(timer);
      }

      revealTimers.current.delete(messageId);
    } else {
      revealTimers.current.forEach(timer =>
        window.clearTimeout(timer)
      );

      revealTimers.current.clear();
    }
  }, []);

  const handleStop = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;

    cancelReveal();

    setMessages(previous =>
      previous.map(message =>
        message.isRevealing
          ? {
              ...message,
              revealedText: message.fullText ?? message.text,
              isRevealing: false
            }
          : message
      )
    );

    setIsTyping(false);
  };

  const revealMessage = useCallback(
    (messageId: string, fullText: string) => {

      if (!progressiveRevealEnabled) {
        setMessages(previous =>
          previous.map(message =>
            message.id === messageId
              ? {
                  ...message,
                  revealedText: fullText,
                  isRevealing: false
                }
              : message
          )
        );

        return;
      }

      const chunkSize = fullText.length > 1200 ? 14 : 7;
      let index = 0;

      const step = () => {
        index = Math.min(fullText.length, index + chunkSize);

        const done = index >= fullText.length;

        setMessages(previous =>
          previous.map(message =>
            message.id === messageId
              ? {
                  ...message,
                  revealedText: fullText.slice(0, index),
                  isRevealing: !done
                }
              : message
          )
        );

        if (!done) {
          revealTimers.current.set(
            messageId,
            window.setTimeout(step, 18)
          );
        } else {
          revealTimers.current.delete(messageId);
        }
      };

      step();
    },
    [progressiveRevealEnabled]
  );

  useEffect(() => {
    if (messages.length <= 1) return;

    const sessionId =
      activeChatIdRef.current ?? `chat-${Date.now()}`;

    activeChatIdRef.current = sessionId;

    setChatHistory(previous => {
      const firstUserMessage = messages.find(
        message => message.sender === 'user'
      );

      const session: ChatSession = {
        id: sessionId,
        title: firstUserMessage?.text.slice(0, 40) ||
          'New conversation',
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
    localStorage.setItem('public-ai-theme', theme);
    localStorage.setItem('public-ai-font-size', fontSize);
    localStorage.setItem('public-ai-font-family', fontFamily);
    localStorage.setItem('public-ai-accent', accent);
  }, [theme, fontSize, fontFamily, accent]);

  useEffect(() => {
    if (!isOpen) return;

    let active = true;

    void aiProvider.refreshStatus()
      .then(status => {
        if (active) {
          setProviderStatus(status);
        }
      })
      .catch(() => {});

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isFullscreen) {
          setIsFullscreen(false);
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
  }, [isOpen, isFullscreen]);

  useEffect(() => {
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
    const startVoiceInput = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('Voice input is not supported in this browser. Please use Chrome.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onstart = () => setIsListening(true);

    recognition.onresult = (event: any) => {
      let transcript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }

      setInput(transcript);
    };

    recognition.onerror = () => setIsListening(false);

    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleCopy = async (message: Message) => {
    try {
      await navigator.clipboard.writeText(
        message.fullText ?? message.text
      );

      setCopiedId(message.id);

      window.setTimeout(() => {
        setCopiedId(null);
      }, 1800);
    } catch (error) {
      console.error('Unable to copy message:', error);
    }
  };

  const handleDownload = () => {
    const conversation = messages
      .map(message => {
        const sender =
          message.sender === 'user' ? 'You' : 'UpToSkills AI';

        return `${sender}:\n${message.fullText ?? message.text}`;
      })
      .join('\n\n------------------------------\n\n');

    const blob = new Blob([conversation], {
      type: 'text/plain;charset=utf-8'
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'UpToSkills-AI-Conversation.txt';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  const handleNewChat = () => {
    handleStop();

    activeChatIdRef.current = null;
    setMessages([WELCOME_MESSAGE]);
    setInput('');
    setShowSettings(false);
  };

  const handleSelectChat = (chat: ChatSession) => {
    handleStop();

    activeChatIdRef.current = chat.id;
    setMessages(chat.messages);
    setShowSettings(false);
  };

  const handleDeleteChat = (
    event: React.MouseEvent,
    chatId: string
  ) => {
    event.stopPropagation();

    setChatHistory(previous => {
      const updated = previous.filter(chat => chat.id !== chatId);

      try {
        localStorage.setItem(
          'public-ai-chat-history',
          JSON.stringify(updated)
        );
      } catch (error) {
        console.error('Unable to update chat history:', error);
      }

      return updated;
    });

    if (activeChatIdRef.current === chatId) {
      activeChatIdRef.current = null;
      setMessages([WELCOME_MESSAGE]);
    }
  };

  const submitQuery = async (query: string) => {
    const trimmedQuery = query.trim();

    if (!trimmedQuery || isTyping) return;

    setInput('');
    setShowSettings(false);

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmedQuery,
      timestamp: new Date().toLocaleTimeString()
    };

    const assistantMessageId = `assistant-${Date.now()}`;

    const assistantPlaceholder: Message = {
      id: assistantMessageId,
      sender: 'assistant',
      text: '',
      fullText: '',
      revealedText: '',
      isRevealing: true,
      timestamp: new Date().toLocaleTimeString()
    };

    setMessages(previous => [
      ...previous,
      userMessage,
      assistantPlaceholder
    ]);

    setIsTyping(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const conversation: ConversationMessage[] = messages
        .filter(message =>
          message.id !== 'welcome' && message.text.trim()
        )
        .map(message => ({
          role: message.sender === 'user'
            ? 'user'
            : 'assistant',
          content: message.fullText ?? message.text
        }));

      const response = await aiProvider.ask(
        trimmedQuery,
        conversation,
        { signal: controller.signal }
      );

      if (controller.signal.aborted) return;

      const answer =
        typeof response === 'string'
          ? response
          : (response as RagResponse).answer ??
            (response as any).response ??
            'I could not generate a response. Please try again.';

      const responseMeta =
        typeof response === 'string'
          ? undefined
          : response as RagResponse;

      setMessages(previous =>
        previous.map(message =>
          message.id === assistantMessageId
            ? {
                ...message,
                text: answer,
                fullText: answer,
                revealedText: '',
                responseMeta,
                isRevealing: true
              }
            : message
        )
      );

      revealMessage(assistantMessageId, answer);
    } catch (error: any) {
      if (error?.name === 'AbortError') return;

      console.error('AI assistant request failed:', error);

      const errorText =
        error?.message ||
        'Something went wrong. Please try again.';

      setMessages(previous =>
        previous.map(message =>
          message.id === assistantMessageId
            ? {
                ...message,
                text: errorText,
                fullText: errorText,
                revealedText: errorText,
                isRevealing: false,
                failedPrompt: trimmedQuery
              }
            : message
        )
      );
    } finally {
      if (!controller.signal.aborted) {
        setIsTyping(false);
        abortControllerRef.current = null;
      }
    }
  };

  const handleSend = () => {
    void submitQuery(input);
  };

  const handleRetry = (message: Message) => {
    if (message.failedPrompt) {
      setMessages(previous =>
        previous.filter(item => item.id !== message.id)
      );

      void submitQuery(message.failedPrompt);
    }
  };

  const resetAppearance = () => {
    setTheme('dark');
    setFontSize('14');
    setFontFamily('Inter, system-ui, sans-serif');
    setAccent('#2563eb');
  };

  const isLight = theme === 'light';

  const colors = {
    background: isLight ? '#ffffff' : '#101114',
    sidebar: isLight ? '#f3f4f6' : '#17191e',
    surface: isLight ? '#ffffff' : '#1d2027',
    surfaceAlt: isLight ? '#f8fafc' : '#242832',
    text: isLight ? '#111827' : '#f3f4f6',
    muted: isLight ? '#6b7280' : '#9ca3af',
    border: isLight ? '#d1d5db' : '#343943',
    input: isLight ? '#ffffff' : '#17191e'
  };

  const panelStyle: React.CSSProperties = {
    backgroundColor: colors.background,
    color: colors.text,
    fontFamily,
    fontSize: `${fontSize}px`,
    borderColor: colors.border
  };

  const visibleMessages = messages.filter(
    message => message.id !== 'welcome' || messages.length === 1
  );

  return (
    <>
      {!isOpen && (
        <button
          ref={launcherRef}
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-[9999] flex h-14 w-14 items-center justify-center border-2 border-white bg-blue-600 text-white shadow-xl transition hover:bg-blue-700 rounded-none"
          aria-label="Open UpToSkills AI Assistant"
        >
          <Bot size={27} />
        </button>
      )}

      {isOpen && (
        <div
          className="fixed inset-0 z-[9999] flex overflow-hidden border"
          style={panelStyle}
        >
          {/* LEFT SIDEBAR */}
          {sidebarOpen && (
            <aside
              className="flex w-64 shrink-0 flex-col border-r"
              style={{
                backgroundColor: colors.sidebar,
                borderColor: colors.border
              }}
            >
              <div className="flex h-16 items-center justify-between border-b px-4"
                style={{ borderColor: colors.border }}
              >
                <div className="flex items-center gap-2">
                  <BrandLogo />
                  <span className="font-bold tracking-wide">
                    UpToSkills AI
                  </span>
                </div>

                <button
                  onClick={() => setSidebarOpen(false)}
                  className="p-2 hover:bg-black/10 rounded-none"
                  aria-label="Close sidebar"
                >
                  <PanelLeftClose size={19} />
                </button>
              </div>

              <div className="p-3">
                <button
                  onClick={handleNewChat}
                  className="flex w-full items-center gap-3 border px-3 py-3 text-left font-semibold transition hover:opacity-80 rounded-none"
                  style={{
                    backgroundColor: colors.surface,
                    borderColor: colors.border
                  }}
                >
                  <Plus size={18} style={{ color: accent }} />
                  New Chat
                </button>
              </div>

              <div className="px-4 pb-2 pt-3">
                <p className="text-xs font-bold uppercase tracking-widest"
                  style={{ color: colors.muted }}
                >
                  Recent Chats
                </p>
              </div>

              <div className="flex-1 overflow-y-auto px-2">
                {chatHistory.length === 0 ? (
                  <p
                    className="px-3 py-5 text-sm"
                    style={{ color: colors.muted }}
                  >
                    Your conversations will appear here.
                  </p>
                ) : (
                  chatHistory.map(chat => (
                    <div
                      key={chat.id}
                      className="group mb-1 flex items-center border"
                      style={{
                        backgroundColor:
                          activeChatIdRef.current === chat.id
                            ? colors.surfaceAlt
                            : 'transparent',
                        borderColor:
                          activeChatIdRef.current === chat.id
                            ? accent
                            : 'transparent'
                      }}
                    >
                      <button
                        onClick={() => handleSelectChat(chat)}
                        className="flex min-w-0 flex-1 items-center gap-2 px-3 py-3 text-left text-sm hover:opacity-80 rounded-none"
                      >
                        <MessageSquare size={15} className="shrink-0" />
                        <span className="truncate">
                          {chat.title}
                        </span>
                      </button>

                      <button
                        onClick={event =>
                          handleDeleteChat(event, chat.id)
                        }
                        className="px-2 py-3 opacity-0 transition group-hover:opacity-100 rounded-none"
                        aria-label="Delete chat"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div
                className="border-t p-3"
                style={{ borderColor: colors.border }}
              >
                <button
                  onClick={() => setShowSettings(true)}
                  className="flex w-full items-center gap-3 px-3 py-3 text-left text-sm font-semibold hover:opacity-70 rounded-none"
                  style={{
                    backgroundColor: showSettings
                      ? colors.surfaceAlt
                      : 'transparent',
                    color: showSettings ? accent : colors.text
                  }}
                >
                  <Settings size={18} />
                  Settings
                </button>
              </div>
            </aside>
          )}

          {/* MAIN CONTENT */}
          <main className="flex min-w-0 flex-1 flex-col">

            {/* TOP HEADER */}
            <header
              className="flex h-16 shrink-0 items-center justify-between border-b px-4 md:px-6"
              style={{
                backgroundColor: colors.surface,
                borderColor: colors.border
              }}
            >
              <div className="flex items-center gap-3">
                {!sidebarOpen && (
                  <button
                    onClick={() => setSidebarOpen(true)}
                    className="p-2 hover:opacity-70 rounded-none"
                    aria-label="Open sidebar"
                  >
                    <PanelLeftOpen size={20} />
                  </button>
                )}

                <div>
                  <h2 className="font-bold">
                    {showSettings ? 'Settings' : 'AI Assistant'}
                  </h2>
                  <p className="text-xs" style={{ color: colors.muted }}>
                    {showSettings
                      ? 'Personalize your experience'
                      : 'Your learning and career companion'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!showSettings && (
                  <button
                    onClick={handleDownload}
                    className="flex items-center gap-2 border px-3 py-2 text-xs font-semibold hover:opacity-70 rounded-none"
                    style={{ borderColor: colors.border }}
                    title="Download conversation"
                  >
                    <Download size={15} />
                    <span className="hidden sm:inline">Download</span>
                  </button>
                )}

                <button
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  className="p-2 hover:opacity-70 rounded-none"
                  title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                >
                  {isFullscreen
                    ? <Minimize2 size={19} />
                    : <Maximize2 size={19} />}
                </button>

                <button
                  onClick={() => {
                    setIsOpen(false);
                    setIsFullscreen(false);
                  }}
                  className="p-2 hover:opacity-70 rounded-none"
                  title="Close assistant"
                >
                  <X size={20} />
                </button>
              </div>
            </header>

            {/* SETTINGS SCREEN */}
            {showSettings ? (
              <section className="flex-1 overflow-y-auto p-5 md:p-8">
                <div className="mx-auto max-w-3xl space-y-8">

                  <div>
                    <h3 className="mb-1 text-lg font-bold">
                      Appearance
                    </h3>
                    <p className="text-sm" style={{ color: colors.muted }}>
                      Customize how your AI Assistant looks.
                    </p>
                  </div>

                  {/* THEME */}
                  <div className="border p-5"
                    style={{
                      backgroundColor: colors.surface,
                      borderColor: colors.border
                    }}
                  >
                    <h4 className="mb-3 font-semibold">Theme</h4>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => setTheme('light')}
                        className="flex items-center justify-center gap-2 border p-4 font-semibold rounded-none"
                        style={{
                          borderColor: theme === 'light' ? accent : colors.border,
                          backgroundColor: theme === 'light'
                            ? `${accent}18`
                            : colors.surfaceAlt
                        }}
                      >
                        <Sun size={18} />
                        Light
                      </button>

                      <button
                        onClick={() => setTheme('dark')}
                        className="flex items-center justify-center gap-2 border p-4 font-semibold rounded-none"
                        style={{
                          borderColor: theme === 'dark' ? accent : colors.border,
                          backgroundColor: theme === 'dark'
                            ? `${accent}18`
                            : colors.surfaceAlt
                        }}
                      >
                        <Moon size={18} />
                        Dark
                      </button>
                    </div>
                  </div>

                  {/* FONT FAMILY */}
                  <div className="border p-5"
                    style={{
                      backgroundColor: colors.surface,
                      borderColor: colors.border
                    }}
                  >
                    <h4 className="mb-3 font-semibold">Font Family</h4>

                    <select
                      value={fontFamily}
                      onChange={event => setFontFamily(event.target.value)}
                      className="w-full border p-3 outline-none rounded-none"
                      style={{
                        backgroundColor: colors.input,
                        color: colors.text,
                        borderColor: colors.border
                      }}
                    >
                      <option value="Inter, system-ui, sans-serif">Inter</option>
                      <option value="Arial, sans-serif">Arial</option>
                      <option value="Georgia, serif">Georgia</option>
                      <option value="'Courier New', monospace">Courier New</option>
                    </select>
                  </div>

                  {/* FONT SIZE */}
                  <div className="border p-5"
                    style={{
                      backgroundColor: colors.surface,
                      borderColor: colors.border
                    }}
                  >
                    <h4 className="mb-3 font-semibold">Font Size</h4>

                    <div className="flex flex-wrap gap-2">
                      {['12', '14', '16', '18', '20'].map(size => (
                        <button
                          key={size}
                          onClick={() => setFontSize(size)}
                          className="border px-4 py-2 font-semibold rounded-none"
                          style={{
                            borderColor: fontSize === size ? accent : colors.border,
                            backgroundColor: fontSize === size
                              ? `${accent}18`
                              : colors.surfaceAlt
                          }}
                        >
                          {size}px
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* ACCENT COLOUR */}
                  <div className="border p-5"
                    style={{
                      backgroundColor: colors.surface,
                      borderColor: colors.border
                    }}
                  >
                    <h4 className="mb-3 font-semibold">Accent Colour</h4>

                    <div className="flex flex-wrap gap-3">
                      {ACCENT_PRESETS.map(preset => (
                        <button
                          key={preset.value}
                          onClick={() => setAccent(preset.value)}
                          className="flex items-center gap-2 border px-3 py-2 text-sm rounded-none"
                          style={{
                            borderColor: accent === preset.value
                              ? colors.text
                              : colors.border
                          }}
                        >
                          <span
                            className="h-5 w-5 border"
                            style={{ backgroundColor: preset.value }}
                          />
                          {preset.name}
                          {accent === preset.value && <Check size={15} />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      onClick={resetAppearance}
                      className="flex items-center gap-2 border px-4 py-3 text-sm font-semibold hover:opacity-70 rounded-none"
                      style={{ borderColor: colors.border }}
                    >
                      <RotateCcw size={16} />
                      Reset to Defaults
                    </button>
                  </div>

                </div>
              </section>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col">
                {/* CHAT AREA CONTINUES IN PART 3 */}
              </div>
            )}
          </main>
        </div>
      )}
    </>
  );
};
                {/* CHAT MESSAGES */}
                <section
                  ref={conversationRef}
                  className="flex-1 overflow-y-auto px-4 py-6 md:px-8"
                  style={{ backgroundColor: colors.background }}
                >
                  <div className="mx-auto max-w-4xl space-y-6">

                    {messages.map(message => {
                      const displayText =
                        message.isRevealing
                          ? message.revealedText ?? ''
                          : message.fullText ?? message.text;

                      return (
                        <div
                          key={message.id}
                          className={`flex ${
                            message.sender === 'user'
                              ? 'justify-end'
                              : 'justify-start'
                          }`}
                        >
                          <div
                            className={`flex max-w-[90%] gap-3 md:max-w-[85%] ${
                              message.sender === 'user'
                                ? 'flex-row-reverse'
                                : 'flex-row'
                            }`}
                          >
                            <div
                              className="flex h-9 w-9 shrink-0 items-center justify-center border"
                              style={{
                                backgroundColor: colors.surfaceAlt,
                                borderColor: colors.border,
                                color: accent
                              }}
                            >
                              {message.sender === 'user'
                                ? <span className="text-sm font-bold">U</span>
                                : <Bot size={19} />}
                            </div>

                            <div className="min-w-0">
                              <div
                                className="mb-1 flex items-center gap-2 text-xs font-semibold"
                                style={{ color: colors.muted }}
                              >
                                {message.sender === 'user'
                                  ? 'You'
                                  : 'UpToSkills AI'}

                                <span className="font-normal">
                                  {message.timestamp}
                                </span>
                              </div>

                              <div
                                className="border px-4 py-3"
                                style={{
                                  backgroundColor:
                                    message.sender === 'user'
                                      ? `${accent}18`
                                      : colors.surface,
                                  borderColor:
                                    message.sender === 'user'
                                      ? accent
                                      : colors.border,
                                  color: colors.text
                                }}
                              >
                                {message.sender === 'assistant' ? (
                                  displayText ? (
                                    <SafeMarkdownRenderer
                                      content={displayText}
                                    />
                                  ) : (
                                    <div className="flex items-center gap-2 py-2">
                                      <span
                                        className="h-2 w-2 animate-pulse"
                                        style={{ backgroundColor: accent }}
                                      />
                                      <span
                                        className="h-2 w-2 animate-pulse"
                                        style={{
                                          backgroundColor: accent,
                                          animationDelay: '150ms'
                                        }}
                                      />
                                      <span
                                        className="h-2 w-2 animate-pulse"
                                        style={{
                                          backgroundColor: accent,
                                          animationDelay: '300ms'
                                        }}
                                      />
                                      <span
                                        className="ml-2 text-xs"
                                        style={{ color: colors.muted }}
                                      >
                                        Thinking...
                                      </span>
                                    </div>
                                  )
                                ) : (
                                  <p className="whitespace-pre-wrap">
                                    {message.text}
                                  </p>
                                )}
                              </div>

                              {/* MESSAGE ACTIONS */}
                              {message.sender === 'assistant' &&
                                displayText && (
                                  <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <button
                                      onClick={() => void handleCopy(message)}
                                      className="flex items-center gap-1 border px-2 py-1 text-xs hover:opacity-70 rounded-none"
                                      style={{ borderColor: colors.border }}
                                    >
                                      {copiedId === message.id
                                        ? <Check size={13} />
                                        : <Copy size={13} />}
                                      {copiedId === message.id
                                        ? 'Copied'
                                        : 'Copy'}
                                    </button>

                                    <button
                                      onClick={() =>
                                        setFeedback(previous => ({
                                          ...previous,
                                          [message.id]: 'up'
                                        }))
                                      }
                                      className="border p-1.5 hover:opacity-70 rounded-none"
                                      style={{
                                        borderColor:
                                          feedback[message.id] === 'up'
                                            ? accent
                                            : colors.border,
                                        color:
                                          feedback[message.id] === 'up'
                                            ? accent
                                            : colors.muted
                                      }}
                                      title="Helpful response"
                                    >
                                      <ThumbsUp size={14} />
                                    </button>

                                    <button
                                      onClick={() =>
                                        setFeedback(previous => ({
                                          ...previous,
                                          [message.id]: 'down'
                                        }))
                                      }
                                      className="border p-1.5 hover:opacity-70 rounded-none"
                                      style={{
                                        borderColor:
                                          feedback[message.id] === 'down'
                                            ? accent
                                            : colors.border,
                                        color:
                                          feedback[message.id] === 'down'
                                            ? accent
                                            : colors.muted
                                      }}
                                      title="Not helpful"
                                    >
                                      <ThumbsDown size={14} />
                                    </button>

                                    {message.failedPrompt && (
                                      <button
                                        onClick={() => handleRetry(message)}
                                        className="flex items-center gap-1 border px-2 py-1 text-xs hover:opacity-70 rounded-none"
                                        style={{ borderColor: colors.border }}
                                      >
                                        <RefreshCw size={13} />
                                        Retry
                                      </button>
                                    )}
                                  </div>
                                )}

                              {/* SOURCES */}
                              {message.sender === 'assistant' &&
                                message.responseMeta?.sources &&
                                message.responseMeta.sources.length > 0 && (
                                  <div
                                    className="mt-3 border p-3"
                                    style={{
                                      backgroundColor: colors.surfaceAlt,
                                      borderColor: colors.border
                                    }}
                                  >
                                    <div className="mb-2 flex items-center gap-2 text-xs font-bold">
                                      <BookOpen size={14} />
                                      Sources
                                    </div>

                                    <div className="space-y-2">
                                      {message.responseMeta.sources.map(
                                        (source: any, index: number) => {
                                          const sourceUrl = sanitizeHttpUrl(
                                            source.url ||
                                            source.link ||
                                            ''
                                          );

                                          return (
                                            <div
                                              key={`${message.id}-source-${index}`}
                                              className="text-xs"
                                            >
                                              {sourceUrl ? (
                                                <a
                                                  href={sourceUrl}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="flex items-center gap-2 underline"
                                                  style={{ color: accent }}
                                                >
                                                  <ExternalLink size={12} />
                                                  {source.title ||
                                                    source.name ||
                                                    `Source ${index + 1}`}
                                                </a>
                                              ) : (
                                                <span style={{ color: colors.text }}>
                                                  {source.title ||
                                                    source.name ||
                                                    `Source ${index + 1}`}
                                                </span>
                                              )}
                                            </div>
                                          );
                                        }
                                      )}
                                    </div>
                                  </div>
                                )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    <div ref={messagesEndRef} />
                  </div>
                </section>

                {/* MESSAGE INPUT */}
                <footer
                  className="shrink-0 border-t p-4 md:px-8 md:py-5"
                  style={{
                    backgroundColor: colors.surface,
                    borderColor: colors.border
                  }}
                >
                  <div className="mx-auto max-w-4xl">
                    <form
                      onSubmit={event => {
                        event.preventDefault();
                        handleSend();
                      }}
                      className="flex items-end gap-2 border p-2"
                      style={{
                        backgroundColor: colors.input,
                        borderColor: colors.border
                      }}
                    >
                      <input
                        ref={inputRef}
                        value={input}
                        onChange={event => setInput(event.target.value)}
                        placeholder="Ask anything about learning, technology or careers..."
                        disabled={isTyping}
                        className="min-w-0 flex-1 bg-transparent px-3 py-3 outline-none"
                        style={{ color: colors.text }}
                      />

                      <button
                        type="button"
                        onClick={startVoiceInput}
                        className="flex h-11 w-11 shrink-0 items-center justify-center border hover:opacity-70 rounded-none"
                        style={{
                          borderColor: isListening ? accent : colors.border,
                          color: isListening ? accent : colors.text
                        }}
                        title={isListening ? 'Stop voice input' : 'Voice input'}
                      >
                        {isListening
                          ? <MicOff size={19} />
                          : <Mic size={19} />}
                      </button>

                      {isTyping ? (
                        <button
                          type="button"
                          onClick={handleStop}
                          className="flex h-11 w-11 shrink-0 items-center justify-center border text-white rounded-none"
                          style={{
                            backgroundColor: '#dc2626',
                            borderColor: '#dc2626'
                          }}
                          title="Stop response"
                        >
                          <Square size={17} />
                        </button>
                      ) : (
                        <button
                          type="submit"
                          disabled={!input.trim()}
                          className="flex h-11 w-11 shrink-0 items-center justify-center border text-white transition disabled:cursor-not-allowed disabled:opacity-40 rounded-none"
                          style={{
                            backgroundColor: accent,
                            borderColor: accent
                          }}
                          title="Send message"
                        >
                          <Send size={18} />
                        </button>
                      )}
                    </form>

                    <p
                      className="mt-2 text-center text-xs"
                      style={{ color: colors.muted }}
                    >
                      UpToSkills AI can make mistakes. Verify important information.
                    </p>
                  </div>
                </footer>
              </div>
            )}
          </main>
        </div>
      )}
    </>
  );
};
