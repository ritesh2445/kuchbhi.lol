'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Send, MessageSquare, ShieldBan, Flag, ImagePlus } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import { Avatar } from '@/components/ui/Primitives';
import { formatRelativeTime } from '@/lib/format';
import { compressImageForUpload } from '@/lib/image-compress';

interface ConvItem {
  id: string;
  taskId: string | null;
  taskTitle: string | null;
  lastMessageAt: string;
  lastMessageBody: string;
  unreadCount: number;
  otherUser: { id: string; username: string; displayName: string; avatarUrl: string | null };
}

interface MsgItem {
  id: string;
  senderId: string;
  body: string;
  attachmentUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

function MessagesClient() {
  const sp = useSearchParams();
  const { user, refresh: refreshAuth } = useAuth();
  const { toast } = useToast();
  const [convs, setConvs] = useState<ConvItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(sp.get('conversation'));
  const [messages, setMessages] = useState<MsgItem[]>([]);
  const [body, setBody] = useState('');
  const [uploading, setUploading] = useState(false);

  const loadConvs = useCallback(async () => {
    if (!user) return;
    const res = await fetch('/api/conversations', { cache: 'no-store' });
    const json = await res.json();
    if (json.ok) {
      setConvs(json.data.conversations);
      if (!activeId && json.data.conversations[0]) {
        setActiveId(json.data.conversations[0].id);
      }
    }
  }, [user, activeId]);

  const loadMsgs = useCallback(async (cid: string) => {
    const res = await fetch(`/api/conversations/${cid}/messages`, { cache: 'no-store' });
    const json = await res.json();
    if (json.ok) {
      setMessages(json.data.messages);
      refreshAuth();
    }
  }, [refreshAuth]);

  useEffect(() => {
    loadConvs();
  }, [loadConvs]);

  useEffect(() => {
    if (!activeId) return;
    loadMsgs(activeId);
    const id = setInterval(() => loadMsgs(activeId), 5000);
    return () => clearInterval(id);
  }, [activeId, loadMsgs]);

  const sendMsg = async (e?: React.FormEvent, attachmentUrl?: string, attachmentMime?: string) => {
    e?.preventDefault();
    if (!activeId || (!body.trim() && !attachmentUrl)) return;
    const res = await fetch(`/api/conversations/${activeId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        body: body.trim() || '(image)',
        attachmentUrl: attachmentUrl ?? null,
        attachmentMime: attachmentMime ?? null,
      }),
    });
    const json = await res.json();
    if (json.ok) {
      setBody('');
      loadMsgs(activeId);
      loadConvs();
    } else {
      toast(json.error?.message || 'Failed to send.', 'error');
    }
  };

  const uploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile || !activeId) return;
    setUploading(true);
    try {
      const file = await compressImageForUpload(rawFile);
      const signRes = await fetch('/api/uploads/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: 'messages', mimeType: file.type, sizeBytes: file.size }),
      });
      const signJson = await signRes.json();
      if (!signJson.ok) return toast(signJson.error?.message || 'Upload failed.', 'error');
      let finalUrl = signJson.data.publicUrl as string;
      if (signJson.data.method === 'POST' && signJson.data.formFields) {
        const fd = new FormData();
        for (const [k, v] of Object.entries(signJson.data.formFields as Record<string, string>)) {
          fd.append(k, v);
        }
        fd.append('file', file);
        const post = await fetch(signJson.data.uploadUrl, { method: 'POST', body: fd });
        if (!post.ok) return toast('Upload rejected.', 'error');
        const uploaded = (await post.json()) as { url?: string; secure_url?: string };
        if (uploaded.url || uploaded.secure_url) finalUrl = (uploaded.url || uploaded.secure_url)!;
      } else {
        const put = await fetch(signJson.data.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file,
        });
        if (!put.ok) return toast('Upload rejected.', 'error');
      }
      await sendMsg(undefined, finalUrl, file.type);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const activeConv = convs.find((c) => c.id === activeId);

  const blockOther = async () => {
    if (!activeConv) return;
    const res = await fetch('/api/blocks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: activeConv.otherUser.id, action: 'block' }),
    });
    if ((await res.json()).ok) {
      toast('User blocked.', 'success');
      setActiveId(null);
      loadConvs();
    }
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="kb-card p-8">
          <h1 className="font-display font-black text-2xl mb-3">Sign in to read messages</h1>
          <Link href="/auth/login?next=/messages" className="kb-btn bg-acid text-[#0f0f0f]">Log in</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="font-display font-black text-3xl md:text-4xl mb-6">Messages</h1>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 min-h-[520px]">
        <aside className="md:col-span-4 kb-card bg-surface p-3 space-y-1.5 max-h-[600px] overflow-y-auto">
          {convs.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
              No conversations yet. Connect with someone or apply to a task!
            </div>
          ) : (
            convs.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveId(c.id)}
                className={`w-full text-left p-3 rounded-xl border-2 transition-colors flex items-start gap-2.5 ${
                  c.id === activeId ? 'bg-acid text-[#0f0f0f] border-border' : 'border-transparent hover:bg-paper'
                }`}
              >
                <Avatar src={c.otherUser.avatarUrl} name={c.otherUser.displayName} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm truncate">{c.otherUser.displayName}</span>
                    {c.unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-coral text-white text-[10px] font-mono font-bold">
                        {c.unreadCount}
                      </span>
                    )}
                  </div>
                  {c.taskTitle && <p className="text-[10px] font-mono opacity-75 truncate">Task: {c.taskTitle}</p>}
                  <p className="text-xs opacity-80 truncate">{c.lastMessageBody}</p>
                </div>
              </button>
            ))
          )}
        </aside>

        <section className="md:col-span-8 kb-card bg-surface flex flex-col max-h-[600px]">
          {activeConv ? (
            <>
              <div className="p-4 border-b-2 border-border flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Avatar src={activeConv.otherUser.avatarUrl} name={activeConv.otherUser.displayName} size="sm" />
                  <div>
                    <p className="font-display font-black text-sm">{activeConv.otherUser.displayName}</p>
                    <p className="font-mono text-[10px] text-muted">@{activeConv.otherUser.username}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={blockOther} className="kb-btn py-1 px-2.5 text-xs bg-paper" title="Block user">
                    <ShieldBan className="w-3.5 h-3.5" /> Block
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch('/api/reports', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ targetType: 'user', targetId: activeConv.otherUser.id, reason: 'harassment' }),
                      });
                      toast('User reported to moderation.', 'success');
                    }}
                    className="kb-btn py-1 px-2.5 text-xs bg-paper"
                    title="Report user"
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-paper/50">
                {messages.map((m) => {
                  const mine = m.senderId === user.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[75%] p-3 rounded-2xl border-2 border-border text-sm ${
                          mine ? 'bg-acid text-[#0f0f0f]' : 'bg-surface'
                        }`}
                      >
                        {m.attachmentUrl && (
                          <img src={m.attachmentUrl} alt="Attachment" className="rounded-lg mb-2 max-h-48 object-cover border border-border" />
                        )}
                        <p className="whitespace-pre-wrap">{m.body}</p>
                        <p className="text-[10px] font-mono opacity-65 mt-1">
                          {formatRelativeTime(m.createdAt)} {mine && (m.isRead ? '· Read' : '· Sent')}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={(e) => sendMsg(e)} className="p-3 border-t-2 border-border flex items-center gap-2">
                <label className="kb-btn bg-paper p-2.5 cursor-pointer" title="Attach image">
                  <ImagePlus className="w-4 h-4" />
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={uploadAttachment} disabled={uploading} className="hidden" />
                </label>
                <input
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Type a message..."
                  className="kb-input flex-1"
                />
                <button type="submit" className="kb-btn bg-coral text-white px-4">
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-muted p-8">
              Select a conversation to start chatting.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<div className="max-w-6xl mx-auto px-4 py-8 font-mono text-sm">Loading messages...</div>}>
      <MessagesClient />
    </Suspense>
  );
}
