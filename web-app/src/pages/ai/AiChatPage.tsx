import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Bot,
  Eraser,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AiMarkdownText } from '../../components/AiMarkdownText';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  PageHeader,
  StatCardSkeleton,
  useToast,
} from '../../components/ui';
import { aiService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { AiChatMessageDto, AiChatSessionDto } from '../../types/aiProfile';
import { extractApiError } from '../../utils/helpers';

const QUICK_PROMPTS = [
  'Analyze my latest heart rate, blood pressure, and SpO2 readings',
  'What are high protein vegetarian sources and macro amounts?',
  'How are my hydration and sleep hours trending?',
  'Calculate calories and protein for 3 boiled eggs and 1 scoop whey protein',
];

export function AiChatPage() {
  const { user, healthGoals } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [sessions, setSessions] = useState<AiChatSessionDto[]>([]);
  const [threadSearch, setThreadSearch] = useState('');
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [sessionTitle, setSessionTitle] = useState('VitalSync AI Assistant');
  const [messages, setMessages] = useState<AiChatMessageDto[]>([]);

  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [useStreaming, setUseStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [inputText, setInputText] = useState('');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const [deleteSessionTarget, setDeleteSessionTarget] = useState<AiChatSessionDto | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [mutating, setMutating] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadMessages = useCallback(
    async (sid?: number | null) => {
      if (!user?.id) return;
      setLoadingMessages(true);
      try {
        const res = await aiService.getMessages({
          user_id: user.id,
          email: user.email,
          session_id: sid ?? undefined,
        });
        if (res.data.success) {
          setMessages(res.data.messages ?? []);
          if (res.data.session_id) setActiveSessionId(res.data.session_id);
          if (res.data.session_title) setSessionTitle(res.data.session_title);
        }
      } catch (err) {
        setErrorBanner(extractApiError(err, 'Failed to load chat messages.'));
      } finally {
        setLoadingMessages(false);
      }
    },
    [user?.id, user?.email]
  );

  const loadSessions = useCallback(
    async (selectFirst = true) => {
      if (!user?.id) return;
      setLoadingSessions(true);
      setErrorBanner(null);
      try {
        const res = await aiService.getSessions({ user_id: user.id, email: user.email });
        if (res.data.success) {
          const list = res.data.sessions ?? [];
          setSessions(list);
          if (selectFirst && list.length > 0) {
            const firstId = list[0].id;
            setActiveSessionId(firstId);
            setSessionTitle(list[0].title || 'Health Consultation');
            await loadMessages(firstId);
          } else if (selectFirst) {
            await loadMessages(null);
          }
        }
      } catch (err) {
        setErrorBanner(extractApiError(err, 'Failed to load AI chat threads.'));
      } finally {
        setLoadingSessions(false);
      }
    },
    [user?.id, user?.email, loadMessages]
  );

  useEffect(() => {
    void loadSessions(true);
  }, [loadSessions]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, streamingText]);

  const filteredSessions = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        (s.title || '').toLowerCase().includes(q) ||
        (s.last_message || '').toLowerCase().includes(q)
    );
  }, [sessions, threadSearch]);

  const handleSelectSession = async (sess: AiChatSessionDto) => {
    setActiveSessionId(sess.id);
    setSessionTitle(sess.title || 'Health Consultation');
    setLastFailedPrompt(null);
    setErrorBanner(null);
    await loadMessages(sess.id);
  };

  const handleNewSession = async () => {
    if (!user?.id) return;
    try {
      const res = await aiService.createSession(user.id, 'New Health Chat');
      if (res.data.success && res.data.session_id) {
        showToast({ title: 'Started new conversation thread', tone: 'success' });
        setActiveSessionId(res.data.session_id);
        setSessionTitle('New Health Chat');
        setMessages([]);
        setLastFailedPrompt(null);
        await loadSessions(false);
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Could not create session'), tone: 'error' });
    }
  };

  const buildCompactLiveContext = (): string => {
    if (!user) return '';
    return [
      `Goal: ${healthGoals?.primary_goal || user.primary_goal || 'General Wellness'}`,
      `Targets: ${healthGoals?.target_steps ?? 8000} steps | ${healthGoals?.target_water_ml ?? 2500} ml | ${healthGoals?.target_calories ?? 2200} kcal`,
    ].join(' | ');
  };

  const handleSend = async (textOverride?: string, isRetry = false) => {
    const prompt = (textOverride ?? inputText).trim();
    if (!prompt || !user?.id || sending) return;

    const cleanHistory = messages
      .filter((m) => !m.isError)
      .slice(-10)
      .map((m) => ({
        role: m.sender === 'USER' ? ('user' as const) : ('assistant' as const),
        content: m.text,
      }));

    if (!isRetry) {
      const optimisticUser: AiChatMessageDto = {
        id: `tmp-u-${Date.now()}`,
        sessionId: activeSessionId,
        sender: 'USER',
        text: prompt,
        timeText: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev.filter((m) => !m.isError), optimisticUser]);
    } else {
      setMessages((prev) => prev.filter((m) => !m.isError));
    }

    if (!textOverride) setInputText('');
    setSending(true);
    setStreamingText('');
    setErrorBanner(null);
    setLastFailedPrompt(null);

    const payload = {
      user_id: user.id,
      email: user.email,
      session_id: activeSessionId ?? undefined,
      message_text: prompt,
      message: prompt,
      live_context: buildCompactLiveContext(),
      conversation_history: cleanHistory,
    };

    try {
      if (useStreaming) {
        const fullStreamed = await aiService.streamMessage(payload, (chunk) => {
          setStreamingText((prev) => prev + chunk);
        });
        setStreamingText('');
        if (fullStreamed) {
          await loadMessages(activeSessionId);
          await loadSessions(false);
          setSending(false);
          return;
        }
      }

      const res = await aiService.sendMessage(payload);
      if (res.data.success) {
        if (res.data.session_id) setActiveSessionId(res.data.session_id);
        if (res.data.session_title) setSessionTitle(res.data.session_title);

        if (res.data.ai_response) {
          setMessages((prev) => {
            const withoutTmp = prev.filter((m) => !m.id.startsWith('tmp-'));
            const userMsg = res.data.user_message ?? {
              id: `u-${Date.now()}`,
              sessionId: res.data.session_id,
              sender: 'USER' as const,
              text: prompt,
              timeText: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            };
            return [...withoutTmp, userMsg, res.data.ai_response!];
          });
        } else {
          await loadMessages(res.data.session_id ?? activeSessionId);
        }
        await loadSessions(false);
      } else {
        throw new Error(res.data.ai_response?.text || 'AI response could not be generated.');
      }
    } catch (err) {
      const msg = extractApiError(err, 'Unable to reach VitalSync AI backend.');
      setStreamingText('');
      setErrorBanner(msg);
      setLastFailedPrompt(prompt);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'AI',
          text: msg,
          timeText: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isError: true,
          retryPrompt: prompt,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleConfirmDeleteSession = async () => {
    if (!user?.id || !deleteSessionTarget) return;
    setMutating(true);
    try {
      await aiService.deleteSession(deleteSessionTarget.id, {
        user_id: user.id,
        email: user.email,
      });
      showToast({ title: 'Conversation deleted', tone: 'success' });
      const wasActive = activeSessionId === deleteSessionTarget.id;
      setDeleteSessionTarget(null);
      if (wasActive) {
        setActiveSessionId(null);
        setMessages([]);
      }
      await loadSessions(wasActive);
    } catch (err) {
      showToast({ title: extractApiError(err, 'Delete failed'), tone: 'error' });
    } finally {
      setMutating(false);
    }
  };

  const handleConfirmClear = async () => {
    if (!user?.id) return;
    setMutating(true);
    try {
      await aiService.clearChat({
        user_id: user.id,
        email: user.email,
        session_id: activeSessionId ?? undefined,
      });
      setMessages([]);
      setClearConfirmOpen(false);
      showToast({ title: 'Conversation messages cleared', tone: 'success' });
    } catch (err) {
      showToast({ title: extractApiError(err, 'Clear failed'), tone: 'error' });
    } finally {
      setMutating(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="VitalSync AI Health Assistant"
        subtitle="Powered by server-hosted Ollama (qwen2.5:1.5b) + MySQL RAG knowledge base & live telemetry grounding"
        onBack={() => navigate('/ai')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={useStreaming ? 'secondary' : 'outline'}
              onClick={() => setUseStreaming((s) => !s)}
              title="Toggle SSE token streaming vs complete response with RAG source tags"
            >
              {useStreaming ? 'SSE Streaming: On' : 'Mode: RAG + Citations'}
            </Button>
            <Button size="sm" variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => void handleNewSession()}>
              New Thread
            </Button>
            {messages.length > 0 && (
              <Button size="sm" variant="outline" leftIcon={<Eraser className="w-4 h-4" />} onClick={() => setClearConfirmOpen(true)}>
                Clear Chat
              </Button>
            )}
            <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadSessions(false)}>
              Refresh
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-3.5 flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--vs-danger)]">
          <span>{errorBanner}</span>
          {lastFailedPrompt && (
            <Button
              size="sm"
              variant="danger"
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={() => void handleSend(lastFailedPrompt, true)}
            >
              Retry Last Query
            </Button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Threads Sidebar */}
        <Card className="lg:col-span-1 space-y-3 h-fit">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm">Saved Threads</h3>
            <Badge tone="neutral">{sessions.length}</Badge>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--vs-text-muted)] absolute left-3 top-2.5" />
            <input
              type="text"
              value={threadSearch}
              onChange={(e) => setThreadSearch(e.target.value)}
              placeholder="Search chats..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--vs-border)] bg-[var(--vs-surface)] text-xs outline-none"
            />
          </div>

          {loadingSessions ? (
            <StatCardSkeleton />
          ) : filteredSessions.length === 0 ? (
            <p className="text-xs text-[var(--vs-text-muted)] py-4 text-center">
              {sessions.length === 0 ? 'No saved threads yet.' : 'No threads match your search.'}
            </p>
          ) : (
            <div className="space-y-1.5 max-h-[400px] overflow-y-auto pr-1">
              {filteredSessions.map((s) => {
                const active = s.id === activeSessionId;
                return (
                  <div
                    key={s.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-colors ${
                      active
                        ? 'border-[var(--vs-primary)] bg-teal-50/60 dark:bg-teal-950/30'
                        : 'border-[var(--vs-border)] hover:bg-[var(--vs-surface-alt)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void handleSelectSession(s)}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left"
                    >
                      <MessageSquare className="w-4 h-4 text-[var(--vs-primary)] shrink-0" />
                      <span className="text-xs font-semibold truncate">{s.title || 'Health Chat'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteSessionTarget(s)}
                      className="text-[var(--vs-text-muted)] hover:text-[var(--vs-danger)] p-1"
                      title="Delete thread"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Conversation Panel */}
        <Card className="lg:col-span-3 flex flex-col h-[580px]">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--vs-border)]">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5 text-[var(--vs-primary)]" />
              <div>
                <h3 className="font-bold text-sm">{sessionTitle}</h3>
                <p className="text-[11px] text-[var(--vs-text-muted)]">
                  Telemetry-grounded SLM • Hybrid FULLTEXT/REGEXP RAG over clinical KB
                </p>
              </div>
            </div>
            <Badge tone="info">VitalSync AI</Badge>
          </div>

          <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
            {loadingMessages ? (
              <div className="space-y-3">
                <StatCardSkeleton />
                <StatCardSkeleton />
              </div>
            ) : messages.length === 0 && !streamingText ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/40 text-[var(--vs-primary)] flex items-center justify-center">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div className="space-y-1 max-w-md">
                  <p className="font-bold text-sm">Ask VitalSync AI anything about your health</p>
                  <p className="text-xs text-[var(--vs-text-muted)]">
                    Select a clinical or RAG knowledge query below, or type your own prompt.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 max-w-2xl">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void handleSend(q)}
                      className="px-3 py-1.5 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface-alt)] hover:border-[var(--vs-primary)] text-xs text-left transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => {
                const isUser = m.sender === 'USER';
                const sources = m.ragSources ?? m.rag_sources ?? [];
                const modelBadge = m.modelUsed ?? m.model_used;

                return (
                  <div
                    key={m.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[84%] rounded-2xl px-4 py-3 text-sm space-y-2 ${
                        m.isError
                          ? 'bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-900 rounded-bl-sm'
                          : isUser
                            ? 'bg-[var(--vs-primary)] text-white rounded-br-sm'
                            : 'bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] rounded-bl-sm'
                      }`}
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                      ) : (
                        <AiMarkdownText text={m.text} />
                      )}

                      {!isUser && sources.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {sources.map((src, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-[10px] font-semibold text-teal-800 dark:text-teal-200"
                            >
                              <BookOpen className="w-3 h-3" />
                              KB: {src.topic}
                            </span>
                          ))}
                        </div>
                      )}

                      {m.isError && m.retryPrompt && (
                        <div className="pt-1">
                          <Button
                            size="sm"
                            variant="danger"
                            leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                            onClick={() => void handleSend(m.retryPrompt, true)}
                          >
                            Retry Query
                          </Button>
                        </div>
                      )}

                      <div
                        className={`flex items-center justify-between gap-3 text-[10px] ${
                          isUser ? 'text-teal-100' : 'text-[var(--vs-text-muted)]'
                        }`}
                      >
                        <span>{m.timeText}</span>
                        {!isUser && modelBadge && <span>{modelBadge}</span>}
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {streamingText && (
              <div className="flex justify-start">
                <div className="max-w-[84%] rounded-2xl px-4 py-3 text-sm bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] rounded-bl-sm space-y-1.5">
                  <AiMarkdownText text={streamingText} />
                  <p className="text-[10px] text-[var(--vs-primary)] animate-pulse">Streaming response...</p>
                </div>
              </div>
            )}

            {sending && !streamingText && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-4 py-3 text-xs bg-[var(--vs-surface-alt)] border border-[var(--vs-border)] text-[var(--vs-text-muted)] flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 animate-spin text-[var(--vs-primary)]" />
                  Retrieving RAG KB context &amp; querying VitalSync SLM...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="pt-3 border-t border-[var(--vs-border)] flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask about your vitals, sleep, macro breakdown, or fitness..."
              disabled={sending}
              className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--vs-border)] bg-[var(--vs-surface)] text-sm outline-none focus:ring-2 focus:ring-[var(--vs-primary)]/30"
            />
            <Button type="submit" leftIcon={<Send className="w-4 h-4" />} loading={sending} disabled={!inputText.trim()}>
              Send
            </Button>
          </form>
        </Card>
      </div>

      <ConfirmDialog
        open={deleteSessionTarget !== null}
        title="Delete chat thread?"
        description={`Remove "${deleteSessionTarget?.title || 'this thread'}" and its messages permanently?`}
        confirmLabel="Delete"
        danger
        loading={mutating}
        onConfirm={() => void handleConfirmDeleteSession()}
        onClose={() => setDeleteSessionTarget(null)}
      />

      <ConfirmDialog
        open={clearConfirmOpen}
        title="Clear chat messages?"
        description="Delete all messages in the current conversation thread?"
        confirmLabel="Clear"
        danger
        loading={mutating}
        onConfirm={() => void handleConfirmClear()}
        onClose={() => setClearConfirmOpen(false)}
      />
    </div>
  );
}
