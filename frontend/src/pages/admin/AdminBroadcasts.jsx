import React, { useState, useEffect, useCallback } from 'react';
import { Megaphone, Send, Loader2, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import api from '../../api/axios';

const AUDIENCES = [
  { value: 'all', label: 'All Vendors' },
  { value: 'expiring_soon', label: 'Expiring Soon (≤ 3 Days)' },
  { value: 'expired', label: 'Expired Vendors' },
];

function formatWhen(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminBroadcasts() {
  const [broadcasts, setBroadcasts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ title: '', message: '', targetAudience: 'all' });
  const [message, setMessage] = useState(null);

  const notify = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const fetchBroadcasts = useCallback(async () => {
    try {
      const res = await api.get('/api/admin/broadcasts');
      setBroadcasts(res.data.broadcasts || []);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to load broadcasts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBroadcasts();
  }, [fetchBroadcasts]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) {
      notify('error', 'Both a title and a message are required');
      return;
    }

    setSending(true);
    try {
      const res = await api.post('/api/admin/broadcasts', {
        title: form.title.trim(),
        message: form.message.trim(),
        targetAudience: form.targetAudience,
      });
      notify('success', res.data.message || 'Broadcast sent');
      setForm({ title: '', message: '', targetAudience: form.targetAudience });
      fetchBroadcasts();
    } catch (err) {
      notify('error', err.response?.data?.message || 'Could not send the broadcast');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Broadcasts</h1>
        <p className="text-sm text-text-secondary">
          Send announcements to vendors in real time — they appear in the notification bell and as a
          banner.
        </p>
      </div>

      {message && (
        <div
          className={
            'rounded-xl border px-4 py-3 text-sm font-medium ' +
            (message.type === 'success'
              ? 'border-success/25 bg-success-soft text-success'
              : 'border-danger/25 bg-danger-soft text-danger')
          }
        >
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card className="border-border/40">
          <CardHeader className="flex flex-row items-center gap-2 border-b border-border/30 pb-3">
            <Megaphone className="h-4 w-4 text-primary" />
            <CardTitle className="text-base">New announcement</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <form onSubmit={handleSend} className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-primary">Title</label>
                <Input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Scheduled maintenance tonight"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-primary">Message</label>
                <textarea
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  rows={5}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                  placeholder="DineFlow will be unavailable from 1–2 AM IST…"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-text-primary">Target audience</label>
                <div className="grid grid-cols-1 gap-2">
                  {AUDIENCES.map((audience) => (
                    <label
                      key={audience.value}
                      className={
                        'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ' +
                        (form.targetAudience === audience.value
                          ? 'border-primary/40 bg-primary-soft text-primary'
                          : 'border-border/50 text-text-secondary hover:bg-surface-muted')
                      }
                    >
                      <input
                        type="radio"
                        name="audience"
                        value={audience.value}
                        checked={form.targetAudience === audience.value}
                        onChange={() => setForm({ ...form, targetAudience: audience.value })}
                        className="h-4 w-4 accent-primary"
                      />
                      {audience.label}
                    </label>
                  ))}
                </div>
              </div>

              <Button type="submit" disabled={sending} className="w-full gap-2">
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {sending ? 'Sending…' : 'Send Broadcast'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border-border/40">
          <CardHeader className="border-b border-border/30 pb-3">
            <CardTitle className="text-base">Recent broadcasts</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-16 animate-pulse rounded-lg bg-surface" />
                ))}
              </div>
            ) : broadcasts.length === 0 ? (
              <p className="py-6 text-center text-sm text-text-muted">
                No broadcasts sent yet.
              </p>
            ) : (
              <div className="space-y-3">
                {broadcasts.map((broadcast) => (
                  <div
                    key={broadcast._id}
                    className="rounded-xl border border-border/40 px-4 py-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold text-text-primary">{broadcast.title}</p>
                      <span className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-bold uppercase text-text-secondary">
                        {broadcast.targetAudience.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-text-secondary">
                      {broadcast.message}
                    </p>
                    <p className="mt-2 flex items-center gap-1.5 text-[10.5px] text-text-muted">
                      <Clock className="h-3 w-3" />
                      {formatWhen(broadcast.createdAt)}
                      <span className="text-border-strong">•</span>
                      {broadcast.recipients} recipient(s)
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
