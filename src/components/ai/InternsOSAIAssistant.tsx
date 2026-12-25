
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Bot,
  X,
  Send,
  BookOpen,
  AlertCircle,
  ShieldAlert,
  ExternalLink,
  Copy,
  Check,
  Square,
  RefreshCw,
  Cpu,
  History,
  MessageSquare,
  Plus,
  Download,
  ThumbsUp,
  ThumbsDown,
  Mic,
  MicOff,
} from 'lucide-react';
import type { RagResponse, ConversationMessage } from '../../types';
import { BrandLogo } from '../common/BrandLogo';
import { SafeMarkdownRenderer } from './SafeMarkdownRenderer';
import { aiProvider } from '../../services/aiProvider';
import { sanitizeHttpUrl } from '../../services/runtimeConfig';
import { useDraggableAssistant } from '../../hooks/useDraggableAssistant';
import { isAssistantProgressiveRevealEnabled } from '../../services/assistantReveal';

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

const HISTORY_KEY = 'interns-os-ai-chat-history';

const WELCOME_MESSAGE: Message = {
  id: 'welcome-ios',
  sender: 'assistant',
  text: "👋 Hello! Welcome to the UpToSkills Interns OS Assistant!\n\nI'm your internship support assistant, here to make your internship journey easier.\n\n✨ **Here's what I can help you with:**\n\n📋 **Daily Task Submissions**\nTask completion, GitHub proof links and submissions.\n\n📅 **Attendance Support**\nCheck-in rules and attendance requirements (85%+).\n\n⭐ **Mentor Evaluations**\nUnderstand mentor ratings and the 10-point evaluation rubric.\n\n🏆 **Certificates & Verification**\nCertificate issuance and LinkedIn verification.\n\nWhat would you like help with today?",
  timestamp: 'Just now',
};

export const InternsOSAIAssistant: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
const [isListening, setIsListening] = useState(false);
const recognitionRef = useRef<any>(null);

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
  const [messages, setMessages] = useState<Message[]>([
    WELCOME_MESSAGE,
  ]);

  const [chatHistory, setChatHistory] = useState<ChatSession[]>(() => {
    try {
      if (typeof window === 'undefined') return [];
      const saved = localStorage.getItem(HISTORY_KEY);
      return saved ? JSON.parse(saved) as ChatSession[] : [];
    } catch {
      return [];
    }
  });

  const [showHistory, setShowHistory] = useState(false);
  const activeChatIdRef = useRef<string | null>(null);

  const [isTyping, setIsTyping] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<
    Record<string, 'up' | 'down'>
  >({});

  const [providerStatus, setProviderStatus] = useState(() =>
    aiProvider.getStatus()
  );

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const drag = useDraggableAssistant({ scope: 'interns_os' });

  const [viewport, setViewport] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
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

  const handleStop = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    cancelReveal();

    setMessages(prev =>
      prev.map(message =>
        message.isRevealing
          ? {
              ...message,
              revealedText: message.fullText ?? message.text,
              isRevealing: false,
            }
          : message
      )
    );

    setIsTyping(false);
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  // Save conversations automatically.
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
        title:
          firstUserMessage?.text.slice(0, 40) ||
          'New conversation',
        updatedAt: new Date().toISOString(),
        messages,
      };

      const updatedHistory = [
        session,
        ...previous.filter(chat => chat.id !== sessionId),
      ].slice(0, 20);

      try {
        localStorage.setItem(
          HISTORY_KEY,
          JSON.stringify(updatedHistory)
        );
      } catch (error) {
        console.error('Unable to save chat history:', error);
      }

      return updatedHistory;
    });
  }, [messages]);

  const openChatFromHistory = (chat: ChatSession) => {
    handleStop();
    activeChatIdRef.current = chat.id;
    setMessages(chat.messages);
    setShowHistory(false);
    shouldAutoScrollRef.current = true;
  };

  const handleNewChat = () => {
    handleStop();
    activeChatIdRef.current = null;
    setMessages([WELCOME_MESSAGE]);
    setInput('');
    setFeedback({});
    setShowHistory(false);
    shouldAutoScrollRef.current = true;
  };

  // Export the current conversation as a text file.
  const handleExportChat = () => {
    const exportText = messages
      .map(message => {
        const sender =
          message.sender === 'user' ? 'You' : 'Interns OS Assistant';

        return `${sender} (${message.timestamp})\n${message.text}`;
      })
      .join('\n\n------------------------------\n\n');

    const blob = new Blob([exportText], {
      type: 'text/plain;charset=utf-8',
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `interns-os-chat-${new Date()
      .toISOString()
      .slice(0, 10)}.txt`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  const revealMessage = useCallback(
    (messageId: string, fullText: string) => {
      if (!progressiveRevealEnabled) {
        setMessages(prev =>
          prev.map(message =>
            message.id === messageId
              ? {
                  ...message,
                  revealedText: fullText,
                  isRevealing: false,
                }
              : message
          )
        );
        return;
      }

      const chunkSize = fullText.length > 1200 ? 14 : 7;
      const delay = 18;
      let index = 0;

      const step = () => {
        index = Math.min(fullText.length, index + chunkSize);
        const done = index >= fullText.length;

        setMessages(prev =>
          prev.map(message =>
            message.id === messageId
              ? {
                  ...message,
                  revealedText: fullText.slice(0, index),
                  isRevealing: !done,
                }
              : message
          )
        );

        if (!done) {
          const timer = window.setTimeout(step, delay);
          revealTimers.current.set(messageId, timer);
        } else {
          revealTimers.current.delete(messageId);
        }
      };

      step();
    },
    [progressiveRevealEnabled]
  );

  const submitQuery = async (queryText: string) => {
    const query = queryText.trim();

    if (!query || isTyping) return;

    const userMsg: Message = {
      id: String(Date.now()),
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    const currentHistory: ConversationMessage[] = messages.map(m => ({
      role: m.sender,
      content: m.text,
    }));

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    shouldAutoScrollRef.current = true;
    setIsTyping(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const { internsRagService } = await import(
        '../../services/internsRagService'
      );

      let ragResult;

      try {
        ragResult = await internsRagService.queryAsync(
          query,
          currentHistory,
          { signal: controller.signal }
        );
      } catch (err) {
        if (controller.signal.aborted) throw err;
        ragResult = internsRagService.query(query, currentHistory);
      }

      const assistantId = String(Date.now() + 1);

      setMessages(prev => [
        ...prev,
        {
          id: assistantId,
          sender: 'assistant',
          text: ragResult.answer,
          fullText: ragResult.answer,
          revealedText: progressiveRevealEnabled
            ? ''
            : ragResult.answer,
          isRevealing: progressiveRevealEnabled,
          responseMeta: ragResult,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);

      if (progressiveRevealEnabled) {
        revealMessage(assistantId, ragResult.answer);
      }
    } catch {
      setMessages(prev => [
        ...prev,
        {
          id: String(Date.now() + 1),
          sender: 'assistant',
          text: controller.signal.aborted
            ? 'Generation stopped.'
            : 'The Interns OS knowledge service could not be loaded. Please try again in a moment.',
          failedPrompt: query,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    } finally {
      abortControllerRef.current = null;
      setIsTyping(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitQuery(input);
  };

  useEffect(() => {
    if (!isOpen) return;

    let active = true;

    void aiProvider
      .refreshStatus()
      .then(status => {
        if (active) setProviderStatus(status);
      })
      .catch(() => {
        // Optional live status check.
      });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        launcherRef.current?.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const conversation = conversationRef.current;

    if (conversation) {
      conversation.scrollTop = 0;
    }
  }, [isOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const onResize = () =>
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });

    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  useEffect(() => {
    if (!isOpen || showHistory) return;

    const conversation = conversationRef.current;
    if (!conversation) return;

    const handleScroll = () => {
      const nearBottom =
        conversation.scrollHeight -
          conversation.scrollTop -
          conversation.clientHeight <
        100;

      shouldAutoScrollRef.current = nearBottom;
    };

    conversation.addEventListener('scroll', handleScroll, {
      passive: true,
    });

    return () =>
      conversation.removeEventListener('scroll', handleScroll);
  }, [isOpen, showHistory]);

  useEffect(() => {
    if (!isOpen || showHistory) return;
    if (!shouldAutoScrollRef.current) return;

    const conversation = conversationRef.current;

    if (conversation) {
      conversation.scrollTo({
        top: conversation.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages, isTyping, isOpen, showHistory]);

  useEffect(() => {
    return () => cancelReveal();
  }, [cancelReveal]);

  const panelWidth = Math.min(520, viewport.width - 16);
  const panelHeight = Math.min(560, viewport.height - 88);
  const panelMargin = 8;

  let baseLeft = 0;
  let baseTop = 0;

  if (drag.position) {
    baseLeft = drag.position.left;
    baseTop = drag.position.top;
  } else {
    baseLeft = viewport.width - 187 - 16;
    baseTop = viewport.height - 46 - 16;
  }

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

  return (
    <div
      ref={drag.containerRef}
      style={drag.style}
      className="fixed z-50"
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
          className="flex items-center gap-2.5 px-4 py-3 rounded-full bg-gradient-to-r from-orange-600 via-amber-600 to-emerald-600 text-white font-bold shadow-2xl shadow-orange-950/40 hover:scale-105 active:scale-95 transition-all duration-200 border border-white/20 min-h-[44px] touch-none select-none"
          style={{
            userSelect: 'none',
            WebkitUserSelect: 'none',
            WebkitTouchCallout: 'none',
            touchAction: 'none',
          }}
          aria-label="Open Interns OS Workflow Assistant (drag to reposition)"
        >
          <Bot
            className="w-5 h-5 text-white"
            aria-hidden="true"
          />
          <span className="text-sm">Interns OS Helper</span>
          <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
        </button>
      )}

      {isOpen && (
        <div
          role="dialog"
          aria-label="Interns OS Workflow Assistant"
          className="w-[calc(100vw-1rem)] sm:w-[520px] max-w-[min(520px,calc(100vw-1rem))] h-[min(560px,calc(100dvh-5.5rem))] rounded-2xl bg-[#1f2937] border border-gray-700 shadow-2xl flex flex-col overflow-hidden"
          style={{
            transform: `translate(${panelOffsetX}px, ${panelOffsetY}px)`,
          }}
        >
          {/* Assistant header */}
          <div
            onPointerDown={e => {
              if (
                (e.target as HTMLElement).closest('button')
              ) {
                return;
              }
              drag.startDrag(e);
            }}
            className="bg-gradient-to-r from-slate-950 via-orange-900/80 to-amber-950 p-3 sm:p-4 border-b border-orange-500/20 flex items-center justify-between gap-2 cursor-move select-none shadow-lg shadow-orange-950/20"
          >
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onPointerDown={drag.startDrag}
                onKeyDown={drag.handleKeyDown}
                aria-label="Move AI assistant"
                title="Drag to move; arrow keys to reposition; Home resets"
                className={`p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 transition-colors touch-none select-none ${
                  drag.isDragging
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                }`}
              >
                <span className="sr-only">Move assistant</span>
              </button>

              <BrandLogo className="w-[80px] sm:w-[96px] shrink-0 rounded" />

              <div className="min-w-0">
                <div className="text-sm font-bold text-white flex items-center gap-1.5 truncate">
                  <span className="truncate">Interns OS Guide</span>
                  <span
                    title="Role-Restricted Intern Handbook"
                    className="shrink-0"
                  >
                    <ShieldAlert
                      className="w-3.5 h-3.5 text-orange-400"
                      aria-hidden="true"
                    />
                  </span>
                </div>

                <div className="text-[10px] sm:text-[11px] text-gray-300 flex items-center gap-1 truncate">
                  <Cpu
                    className="w-3 h-3 text-orange-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {providerStatus.providerName} · {providerStatus.model}
                  </span>
                </div>
              </div>
            </div>

            {/* Header controls */}
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={drag.moveToCenter}
                title="Move assistant to center"
                aria-label="Move assistant to center"
                className="hidden sm:block px-2 py-2 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 transition-colors text-xs font-medium"
              >
                Center
              </button>

              <button
                type="button"
                onClick={drag.moveToCorner}
                title="Move assistant to corner"
                aria-label="Move assistant to corner"
                className="hidden sm:block px-2 py-2 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 transition-colors text-xs font-medium"
              >
                Corner
              </button>

              <button
                type="button"
                onClick={() => setShowHistory(prev => !prev)}
                title="Chat History"
                aria-label="Chat History"
                className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 transition-colors"
              >
                <History className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleNewChat}
                title="New Chat"
                aria-label="New Chat"
                className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleExportChat}
                title="Export Chat"
                aria-label="Export Chat"
                className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 transition-colors"
              >
                <Download className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 transition-colors"
                aria-label="Close Assistant"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Chat history screen */}
          {showHistory ? (
            <div className="flex-1 overflow-y-auto p-4 bg-[#111827]/80">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-white font-bold">
                  Chat History
                </h3>

                <button
                  type="button"
                  onClick={() => setShowHistory(false)}
                  className="text-orange-400 text-sm hover:text-orange-300"
                >
                  Back to chat
                </button>
              </div>

              {chatHistory.length === 0 ? (
                <div className="text-center py-10">
                  <MessageSquare className="w-9 h-9 text-gray-500 mx-auto mb-3" />
                  <p className="text-gray-400 text-sm">
                    No saved conversations yet.
                  </p>
                  <p className="text-gray-500 text-xs mt-1">
                    Your conversations will appear here.
                  </p>
                </div>
              ) : (
                chatHistory.map(chat => (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => openChatFromHistory(chat)}
                    className="w-full text-left p-3 mb-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-white border border-gray-700 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-orange-400 shrink-0" />
                      <span className="text-sm font-medium truncate">
                        {chat.title}
                      </span>
                    </div>

                    <p className="text-xs text-gray-400 mt-1">
                      {new Date(chat.updatedAt).toLocaleString()}
                    </p>
                  </button>
                ))
              )}
            </div>
          ) : (
            <>
              {/* Conversation messages */}
              <div
                ref={conversationRef}
                role="log"
                aria-live="polite"
                aria-label="Interns OS conversation messages"
                className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#111827]/80 overscroll-contain"
              >
                {messages.map(msg => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.sender === 'user'
                        ? 'items-end'
                        : 'items-start'
                    } ai-message-in`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-4 sm:px-5 py-3 text-xs sm:text-sm leading-relaxed transition-all duration-200 ${
                        msg.sender === 'user'
                          ? 'bg-gradient-to-br from-orange-500 to-amber-600 text-white rounded-br-sm shadow-lg shadow-orange-950/20'
                          : 'bg-gradient-to-br from-[#243247] to-[#1e293b] text-gray-100 border border-slate-600/50 rounded-bl-sm shadow-lg shadow-black/10'
                      }`}
                    >
                      <SafeMarkdownRenderer
                        content={msg.revealedText ?? msg.text}
                      />

                      {msg.sender === 'assistant' &&
                        msg.id !== 'welcome-ios' && (
                          <div className="mt-2 pt-2 border-t border-gray-700/50 flex flex-wrap items-center justify-between gap-2 text-[10px] text-gray-400">
                            <div className="flex items-center gap-2">
                              {msg.responseMeta?.model && (
                                <span>
                                  {msg.responseMeta.provider?.name || 'Local'} · {msg.responseMeta.model}
                                </span>
                              )}

                              {msg.responseMeta?.usage?.totalTokens && (
                                <span>
                                  · {msg.responseMeta.usage.totalTokens} tokens
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {msg.failedPrompt && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void submitQuery(msg.failedPrompt!)
                                  }
                                  className="inline-flex items-center gap-1 text-orange-300 hover:text-orange-200"
                                >
                                  <RefreshCw
                                    className="w-3 h-3"
                                    aria-hidden="true"
                                  />
                                  <span>Retry</span>
                                </button>
                              )}

                              {msg.isRevealing && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    cancelReveal(msg.id);

                                    setMessages(prev =>
                                      prev.map(message =>
                                        message.id === msg.id
                                          ? {
                                              ...message,
                                              revealedText:
                                                message.fullText ??
                                                message.text,
                                              isRevealing: false,
                                            }
                                          : message
                                      )
                                    );
                                  }}
                                  aria-label="Show full response"
                                  className="inline-flex items-center gap-1 text-orange-300 hover:text-orange-200"
                                >
                                  <span>Skip</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyMessage(msg.id, msg.text)
                                }
                                aria-label="Copy response text"
                                className="inline-flex items-center gap-1 text-gray-300 hover:text-white"
                              >
                                {copiedId === msg.id ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>
                                  {copiedId === msg.id
                                    ? 'Copied'
                                    : 'Copy'}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setFeedback(prev => ({
                                    ...prev,
                                    [msg.id]: 'up',
                                  }))
                                }
                                aria-label="Like response"
                                aria-pressed={feedback[msg.id] === 'up'}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border transition-colors ${
                                  feedback[msg.id] === 'up'
                                    ? 'text-green-400 border-green-500 bg-green-500/10'
                                    : 'text-gray-300 border-gray-600 hover:text-green-400 hover:border-green-500'
                                }`}
                              >
                                <ThumbsUp className="w-4 h-4" />
                                <span>Like</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setFeedback(prev => ({
                                    ...prev,
                                    [msg.id]: 'down',
                                  }))
                                }
                                aria-label="Dislike response"
                                aria-pressed={feedback[msg.id] === 'down'}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border transition-colors ${
                                  feedback[msg.id] === 'down'
                                    ? 'text-red-400 border-red-500 bg-red-500/10'
                                    : 'text-gray-300 border-gray-600 hover:text-red-400 hover:border-red-500'
                                }`}
                              >
                                <ThumbsDown className="w-4 h-4" />
                                <span>Dislike</span>
                              </button>
                            </div>
                          </div>
                        )}

                      {/* Handbook citations */}
                      {msg.responseMeta &&
                        msg.responseMeta.citations.length > 0 && (
                          <div className="mt-2.5 pt-2 border-t border-gray-700/80 space-y-1.5">
                            <div className="text-[10px] font-bold text-orange-400 flex items-center gap-1 uppercase tracking-wider">
                              <BookOpen
                                className="w-3 h-3"
                                aria-hidden="true"
                              />
                              <span>Intern Handbook Citations:</span>
                            </div>

                            {msg.responseMeta.citations.map((c, i) => {
                              const safeHref = sanitizeHttpUrl(
                                c.sourceUrl
                              );

                              return (
                                <div
                                  key={i}
                                  className="text-[11px] text-gray-300 bg-gray-900/80 p-2 rounded-lg border border-gray-800 space-y-0.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-gray-100">
                                      {c.title}
                                      {c.section ? ` · ${c.section}` : ''}
                                    </span>

                                    {safeHref && (
                                      <a
                                        href={safeHref}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-orange-400 hover:underline flex items-center gap-0.5 shrink-0"
                                      >
                                        <span>Link</span>
                                        <ExternalLink
                                          className="w-2.5 h-2.5"
                                          aria-hidden="true"
                                        />
                                      </a>
                                    )}
                                  </div>

                                  <p className="text-[10px] text-gray-400 line-clamp-2">
                                    {c.excerpt}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}

                      {msg.responseMeta?.blocked && (
                        <div className="mt-1.5 text-[11px] text-red-400 flex items-center gap-1 font-semibold">
                          <AlertCircle
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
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
                    className="flex items-center gap-3 text-xs text-gray-200 bg-gray-800/80 p-3 rounded-xl w-56 border border-gray-700/80"
                  >
                    <span
                      className="flex items-center gap-1"
                      aria-hidden="true"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-400 ai-thinking-dot"></span>
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 ai-thinking-dot"></span>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 ai-thinking-dot"></span>
                    </span>

                    <span className="ai-status-shimmer rounded">
                      Thinking…
                    </span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Suggested questions */}
              <div className="px-3 py-2 bg-gray-900/90 border-t border-gray-800 flex items-center gap-1.5 overflow-x-auto text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setInput('How do I submit task proof?');
                    inputRef.current?.focus();
                  }}
                  className="px-3.5 py-2 rounded-full bg-gradient-to-r from-orange-900/70 to-amber-900/70 text-orange-100 hover:from-orange-700 hover:to-amber-700 hover:text-white border border-orange-500/30 hover:border-orange-400/60 whitespace-nowrap transition-all duration-200 hover:shadow-md hover:shadow-orange-900/30 hover:-translate-y-0.5"
                >
                  Task Proof
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setInput('What is the attendance check-in rule?');
                    inputRef.current?.focus();
                  }}
                  className="px-3.5 py-2 rounded-full bg-gradient-to-r from-orange-900/70 to-amber-900/70 text-orange-100 hover:from-orange-700 hover:to-amber-700 hover:text-white border border-orange-500/30 hover:border-orange-400/60 whitespace-nowrap transition-all duration-200 hover:shadow-md hover:shadow-orange-900/30 hover:-translate-y-0.5"
                >
                  Attendance Rule
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setInput('How are mentor ratings scored?');
                    inputRef.current?.focus();
                  }}
                  className="px-3.5 py-2 rounded-full bg-gradient-to-r from-orange-900/70 to-amber-900/70 text-orange-100 hover:from-orange-700 hover:to-amber-700 hover:text-white border border-orange-500/30 hover:border-orange-400/60 whitespace-nowrap transition-all duration-200 hover:shadow-md hover:shadow-orange-900/30 hover:-translate-y-0.5"
                >
                  Grading Rubric
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setInput('When are cohort standup meetings held?');
                    inputRef.current?.focus();
                  }}
                  className="px-3.5 py-2 rounded-full bg-gradient-to-r from-orange-900/70 to-amber-900/70 text-orange-100 hover:from-orange-700 hover:to-amber-700 hover:text-white border border-orange-500/30 hover:border-orange-400/60 whitespace-nowrap transition-all duration-200 hover:shadow-md hover:shadow-orange-900/30 hover:-translate-y-0.5"
                >
                  Standup Schedule
                </button>
              </div>

              {/* Message input */}
              
{/* Message input */}
<form
  onSubmit={handleSend}
  className="p-3 bg-[#1f2937] border-t border-gray-700 flex items-center gap-2"
>
  <label
    htmlFor="interns-ai-input"
    className="sr-only"
  >
    Ask the Interns OS AI Assistant
  </label>

  <input
    id="interns-ai-input"
    ref={inputRef}
    type="text"
    maxLength={4000}
    value={input}
    onChange={e => setInput(e.target.value)}
    disabled={isTyping}
    placeholder="Ask about intern tasks, attendance, ratings..."
    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-gray-900 border border-gray-700 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-orange-500 disabled:opacity-50"
  />

  {/* Voice input button */}
  <button
    type="button"
    onClick={toggleVoiceInput}
    disabled={isTyping}
    title={isListening ? 'Stop voice input' : 'Start voice input'}
    aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
    aria-pressed={isListening}
    className={`p-2 sm:p-2.5 rounded-xl text-white transition-colors shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center ${
      isListening
        ? 'bg-red-600 hover:bg-red-500 animate-pulse'
        : 'bg-gray-700 hover:bg-gray-600'
    }`}
  >
    {isListening ? (
      <MicOff className="w-4 h-4" />
    ) : (
      <Mic className="w-4 h-4" />
    )}
  </button>

  {isTyping ? (
    <button
      type="button"
      onClick={handleStop}
      className="p-2 sm:p-2.5 rounded-xl bg-red-600 text-white hover:bg-red-500 transition-colors shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center"
      aria-label="Stop response generation"
    >
      <Square className="w-4 h-4" />
    </button>
  ) : (
    <button
      type="submit"
      disabled={!input.trim()}
      className="p-2 sm:p-2.5 rounded-xl bg-orange-600 text-white hover:bg-orange-500 disabled:opacity-40 disabled:hover:bg-orange-600 transition-colors shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center"
      aria-label="Send query"
    >
      <Send className="w-4 h-4" />
    </button>
  )}
</form>
            </>
          )}
        </div>
      )}
    </div>
  );
};
/* INTERN OS ASSISTANT - LIGHT MODE FIX */

html.light [role="dialog"][aria-label="Interns OS Workflow Assistant"] {
  background: #ffffff !important;
  border-color: #cbd5e1 !important;
}

/* Assistant message */
html.light [role="dialog"][aria-label="Interns OS Workflow Assistant"] [class*="from-[#243247]"] {
  background: #f1f5f9 !important;
  color: #0f172a !important;
  border-color: #cbd5e1 !important;
}

/* Chat input */
html.light [role="dialog"][aria-label="Interns OS Workflow Assistant"] form {
  background: #ffffff !important;
  border-color: #cbd5e1 !important;
}

html.light [role="dialog"][aria-label="Interns OS Workflow Assistant"] form input {
  background: #f8fafc !important;
  color: #0f172a !important;
  border-color: #cbd5e1 !important;
}

html.light [role="dialog"][aria-label="Interns OS Workflow Assistant"] form input::placeholder {
  color: #64748b !important;
}

/* Microphone and send buttons */
html.light [role="dialog"][aria-label="Interns OS Workflow Assistant"] form button {
  color: #ffffff !important;
}

html.light [role="dialog"][aria-label="Interns OS Workflow Assistant"] form button svg {
  color: #ffffff !important;
  stroke: #ffffff !important;
}

/* Chat history and conversation backgrounds */
html.light [role="dialog"][aria-label="Interns OS Workflow Assistant"] [class*="bg-[#111827]"],
html.light [role="dialog"][aria-label="Interns OS Workflow Assistant"] [class*="bg-gray-900"] {
  color: #0f172a;
}
