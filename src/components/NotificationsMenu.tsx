import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CheckCheck, Play, RotateCcw, X } from 'lucide-react';
import type { StudentNotificationItem } from '../shared/types.ts';

type NotificationFilter = 'all' | 'mock' | 'announcement';

interface NotificationsMenuProps {
  items: StudentNotificationItem[];
  seenIds: Set<string>;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onMarkRead: (notificationId: string) => void;
  onMarkAllRead: () => void;
  onStartQuiz: (quizId: string) => void;
}

function formatNotificationTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function NotificationsMenu({
  items,
  seenIds,
  loading,
  error,
  onRefresh,
  onMarkRead,
  onMarkAllRead,
  onStartQuiz,
}: NotificationsMenuProps) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const containerRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = useMemo(
    () => items.reduce((acc, item) => (seenIds.has(item.id) ? acc : acc + 1), 0),
    [items, seenIds]
  );

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) => item.kind === filter);
  }, [items, filter]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        onRefresh();
      }
      return next;
    });
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          unreadCount > 0
            ? `Student notifications, ${unreadCount} unread`
            : 'Student notifications'
        }
        className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
          open
            ? 'bg-blue-50 border-blue-300 text-blue-800'
            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
        }`}
      >
        <Bell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Notifications</span>
        {unreadCount > 0 && (
          <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 text-[11px] font-mono font-bold tabular-nums rounded-md bg-blue-600 text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Student notifications and teacher updates"
          className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-[4.25rem] sm:top-auto sm:mt-2 sm:w-[420px] max-h-[75vh] flex flex-col bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Notifications</h2>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors whitespace-nowrap"
                >
                  <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/70">
            <div
              role="tablist"
              aria-label="Filter notifications"
              className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded-lg"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'mock', label: 'Mock Tests' },
                  { id: 'announcement', label: 'Notices' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    filter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {error && (
              <div className="p-4 bg-red-50/70 text-xs text-red-800 flex items-center justify-between gap-3">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={onRefresh}
                  className="inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Retry
                </button>
              </div>
            )}

            {loading && items.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Loading notifications...
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="p-8 text-center space-y-1">
                <p className="text-sm font-semibold text-slate-800">No notifications yet</p>
                <p className="text-xs text-slate-500">
                  Teacher mock tests, schedules, and exam notices will appear here.
                </p>
              </div>
            ) : (
              filteredItems.map((item) => {
                const isUnread = !seenIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    className={`p-4 space-y-2 transition-colors ${
                      isUnread ? 'bg-blue-50/40' : 'bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-slate-700">{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[140px]">{item.authorName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatNotificationTime(item.createdAt)}
                        </span>
                      </div>
                      {isUnread && (
                        <span className="font-semibold text-blue-700">Unread</span>
                      )}
                    </div>

                    <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                      {item.title}
                    </h3>

                    <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                      {item.message}
                    </p>

                    {item.quizMeta && (
                      <p className="text-xs font-mono tabular-nums text-slate-500">
                        {item.quizMeta.questionCount}{' '}
                        {item.quizMeta.questionCount === 1 ? 'question' : 'questions'} ·{' '}
                        {item.quizMeta.timeLimitMinutes > 0
                          ? `${item.quizMeta.timeLimitMinutes} min timed`
                          : 'Untimed'}{' '}
                        · {item.quizMeta.markingLabel}
                      </p>
                    )}

                    {(item.quizId || isUnread) && (
                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        {item.quizId && (
                          <button
                            type="button"
                            onClick={() => {
                              onMarkRead(item.id);
                              setOpen(false);
                              onStartQuiz(item.quizId!);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition-colors whitespace-nowrap"
                          >
                            <Play className="w-3 h-3" aria-hidden="true" />
                            Start Mock Test
                          </button>
                        )}
                        {isUnread && (
                          <button
                            type="button"
                            onClick={() => onMarkRead(item.id)}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
