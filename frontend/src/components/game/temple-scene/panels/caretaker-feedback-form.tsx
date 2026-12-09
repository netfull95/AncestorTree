/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/panels/caretaker-feedback-form.tsx
 * @description "Góp ý với cụ từ" form: name (prefilled), message 10–1000 chars, optional
 *              contact → POST /api/game/feedback → thank-you line.
 * @version 1.0.0
 * @updated 2026-12-03
 */
'use client';

import { useId, useState, type FormEvent } from 'react';
import { Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FEEDBACK_COPY } from './caretaker-content';

const MESSAGE_MIN = 10;
const MESSAGE_MAX = 1000;
const NAME_MAX = 60;
const CONTACT_MAX = 120;

interface FeedbackResponse {
  ok?: boolean;
  error?: string;
}

export function CaretakerFeedbackForm({ defaultName }: { defaultName?: string }) {
  const ids = useId();
  const [name, setName] = useState(defaultName?.trim() ?? '');
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [website, setWebsite] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  const msgLen = message.trim().length;
  const canSend = state === 'idle' && msgLen >= MESSAGE_MIN && msgLen <= MESSAGE_MAX;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    setState('sending');
    setError(null);
    try {
      const res = await fetch('/api/game/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          display_name: name.trim(),
          message: message.trim(),
          contact: contact.trim() || undefined,
          website,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as FeedbackResponse;
      if (!res.ok || !body.ok) throw new Error(body.error || FEEDBACK_COPY.genericError);
      setState('done');
      setMessage('');
      setContact('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : FEEDBACK_COPY.genericError);
      setState('idle');
    }
  };

  if (state === 'done') {
    return (
      <div className="space-y-3" aria-live="polite">
        <p className="rounded-2xl rounded-tl-sm bg-amber-50 px-3 py-2 text-sm leading-relaxed text-amber-950">
          {FEEDBACK_COPY.thanks}
        </p>
        <Button variant="outline" size="sm" onClick={() => setState('idle')}>
          {FEEDBACK_COPY.sendAnother}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor={`${ids}-name`}>{FEEDBACK_COPY.nameLabel}</Label>
        <Input
          id={`${ids}-name`}
          value={name}
          maxLength={NAME_MAX}
          autoComplete="name"
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${ids}-msg`}>{FEEDBACK_COPY.messageLabel}</Label>
        <Textarea
          id={`${ids}-msg`}
          value={message}
          required
          rows={4}
          maxLength={MESSAGE_MAX}
          placeholder={FEEDBACK_COPY.messagePlaceholder}
          aria-describedby={`${ids}-count`}
          onChange={(e) => setMessage(e.target.value)}
        />
        <p id={`${ids}-count`} className="text-right text-xs text-muted-foreground">
          {msgLen > 0 && msgLen < MESSAGE_MIN ? `Cần ít nhất ${MESSAGE_MIN} ký tự · ` : ''}
          {message.length}/{MESSAGE_MAX}
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${ids}-contact`}>{FEEDBACK_COPY.contactLabel}</Label>
        <Input
          id={`${ids}-contact`}
          value={contact}
          maxLength={CONTACT_MAX}
          placeholder={FEEDBACK_COPY.contactPlaceholder}
          aria-describedby={`${ids}-contact-hint`}
          onChange={(e) => setContact(e.target.value)}
        />
        <p id={`${ids}-contact-hint`} className="text-xs text-muted-foreground">
          {FEEDBACK_COPY.contactHint}
        </p>
      </div>
      {/* honeypot — hidden from people and assistive tech */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={!canSend} className="w-full sm:w-auto">
        {state === 'sending' ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Send className="h-4 w-4" aria-hidden="true" />
        )}
        {state === 'sending' ? FEEDBACK_COPY.sending : FEEDBACK_COPY.submit}
      </Button>
    </form>
  );
}
