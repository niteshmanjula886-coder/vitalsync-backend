import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HelpCircle, Mail, RefreshCw, Send } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  DataTable,
  PageHeader,
  SectionHeader,
  TableSkeleton,
  TextInput,
  TextareaInput,
  useToast,
  type TableColumn,
} from '../../components/ui';
import { settingsService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import type { SupportTicketItem } from '../../types/aiProfile';
import { extractApiError } from '../../utils/helpers';

export function HelpSupportPage() {
  const { user } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [supportEmail, setSupportEmail] = useState('support@vitalsync.health');
  const [supportHours, setSupportHours] = useState('Mon–Fri, 9 AM – 6 PM');

  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const loadTickets = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorBanner(null);

    try {
      const res = await settingsService.getSupportTickets({ user_id: user.id, email: user.email });
      if (res.data.success) {
        setTickets(res.data.tickets ?? []);
        if (res.data.email_support) setSupportEmail(res.data.email_support);
        if (res.data.hours) setSupportHours(res.data.hours);
      } else {
        setErrorBanner('Could not fetch support tickets.');
      }
    } catch (err) {
      setErrorBanner(extractApiError(err, 'Failed to load help center.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !subject.trim() || !message.trim()) {
      showToast({ title: 'Subject and message are required', tone: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await settingsService.submitSupportTicket({
        user_id: user.id,
        email: user.email,
        subject: subject.trim(),
        message: message.trim(),
      });
      if (res.data.success) {
        showToast({ title: 'Support ticket submitted', tone: 'success' });
        setSubject('');
        setMessage('');
        await loadTickets();
      } else {
        showToast({ title: res.data.message || 'Could not submit ticket', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Ticket submission failed'), tone: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const columns: Array<TableColumn<SupportTicketItem>> = [
    {
      key: 'subject',
      header: 'Subject',
      render: (t) => (
        <div>
          <p className="font-semibold">{t.subject}</p>
          <p className="text-xs text-[var(--vs-text-muted)] line-clamp-1">{t.message}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => (
        <Badge tone={t.status.toLowerCase().includes('resolved') ? 'optimal' : 'info'}>
          {t.status}
        </Badge>
      ),
    },
    {
      key: 'created',
      header: 'Submitted',
      render: (t) => <span className="text-xs text-[var(--vs-text-muted)]">{t.created_at || '--'}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Help & Support Center"
        subtitle="Submit feedback, bug reports, or clinical data questions to VitalSync support"
        onBack={() => navigate('/profile')}
        actions={
          <Button size="sm" variant="outline" leftIcon={<RefreshCw className="w-4 h-4" />} onClick={() => void loadTickets()} disabled={loading}>
            Refresh
          </Button>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 p-4 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--vs-danger)]">{errorBanner}</p>
          <Button size="sm" variant="danger" onClick={() => void loadTickets()}>
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[var(--vs-primary)]" />
            <h3 className="font-bold text-sm">Submit New Ticket</h3>
          </div>
          <form onSubmit={handleSubmit} className="space-y-3">
            <TextInput
              label="Subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Wearable sync question"
              required
            />
            <TextareaInput
              label="Message"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe how our team can help..."
              required
            />
            <Button type="submit" fullWidth leftIcon={<Send className="w-4 h-4" />} loading={submitting}>
              Submit Support Request
            </Button>
          </form>

          <div className="pt-3 border-t border-[var(--vs-border)] text-xs text-[var(--vs-text-muted)] space-y-1">
            <p className="flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" /> {supportEmail}
            </p>
            <p>Hours: {supportHours}</p>
          </div>
        </Card>

        <div className="lg:col-span-2 space-y-3">
          <SectionHeader title="Submitted Support Tickets" />
          {loading ? (
            <TableSkeleton rows={4} />
          ) : (
            <DataTable
              columns={columns}
              data={tickets}
              rowKey={(t) => t.id}
              emptyTitle="No support tickets yet"
              emptyDescription="Your support requests and resolution status appear here."
            />
          )}
        </div>
      </div>
    </div>
  );
}
