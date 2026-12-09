/**
 * @project AncestorTree
 * @file src/components/game/temple-scene/panels/caretaker-dialogue.tsx
 * @description Caretaker (cụ từ) conversation: greeting + topic menu (etiquette, visiting the
 *              real temple, visitor guide, incense guidance, feedback form). Bottom sheet on
 *              mobile, dialog on desktop. Copy lives in caretaker-content.ts (drafts).
 * @version 1.1.0
 * @updated 2026-12-08
 */
'use client';

import { useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, MapPin, Navigation } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { InteractionPanelProps } from '../interaction-panels';
import { GamePanelShell } from './board-panel-shell';
import { CARETAKER_TOPICS, caretakerGreeting, type CaretakerTopic, type CaretakerTopicId } from './caretaker-content';
import { CaretakerFeedbackForm } from './caretaker-feedback-form';
import { LoginGate } from './login-gate';

function Bubble({ children }: { children: ReactNode }) {
  return (
    <p className="w-fit max-w-[95%] rounded-2xl rounded-tl-sm bg-amber-50 px-3 py-2 text-sm leading-relaxed text-amber-950 ring-1 ring-amber-200/70">
      {children}
    </p>
  );
}

function CaretakerAvatar() {
  return (
    <span
      aria-hidden="true"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-800 text-sm font-semibold text-amber-50"
    >
      Cụ
    </span>
  );
}

function TopicBody({ topic, playerName }: { topic: CaretakerTopic; playerName?: string }) {
  const ordered = topic.list?.every((item) => /^\d+$/.test(item.term)) ?? false;
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {topic.lines.map((line) => (
          <Bubble key={line}>{line}</Bubble>
        ))}
      </div>

      {topic.list &&
        (ordered ? (
          <ol className="space-y-1.5 text-sm">
            {topic.list.map((item) => (
              <li key={item.term} className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-semibold text-amber-900">
                  {item.term}
                </span>
                <span className="leading-relaxed">{item.detail}</span>
              </li>
            ))}
          </ol>
        ) : (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
            {topic.list.map((item) => (
              <div key={item.term} className="contents">
                <dt className="font-medium whitespace-nowrap">{item.term}</dt>
                <dd className="leading-relaxed text-muted-foreground">{item.detail}</dd>
              </div>
            ))}
          </dl>
        ))}

      {topic.links && (
        <div className="flex flex-wrap gap-2">
          {topic.links.map((link) => (
            <Button key={link.href} asChild variant={link.kind === 'directions' ? 'default' : 'outline'} size="sm">
              <a href={link.href} target="_blank" rel="noopener noreferrer">
                {link.kind === 'directions' ? (
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                )}
                {link.label}
              </a>
            </Button>
          ))}
        </div>
      )}

      {topic.note && <p className="text-xs leading-relaxed text-muted-foreground">{topic.note}</p>}

      {topic.id === 'feedback' && (
        <LoginGate need="login" feature="gửi góp ý cho cụ từ">
          <CaretakerFeedbackForm defaultName={playerName} />
        </LoginGate>
      )}
    </div>
  );
}

export function CaretakerDialogue({ open, onClose, config }: InteractionPanelProps) {
  const [topicId, setTopicId] = useState<CaretakerTopicId | null>(null);
  const topic = topicId ? CARETAKER_TOPICS.find((t) => t.id === topicId) : undefined;
  const playerName = config.name?.trim() || undefined;

  return (
    <GamePanelShell
      open={open}
      onClose={onClose}
      icon={<CaretakerAvatar />}
      title={topic ? topic.label : 'Cụ từ'}
      description="Trò chuyện với cụ từ trông nom nhà thờ"
      hideDescription
      footer={
        topic ? (
          <div className="flex justify-between gap-2">
            <Button variant="ghost" size="sm" onClick={() => setTopicId(null)}>
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Hỏi chuyện khác
            </Button>
            <Button variant="outline" size="sm" onClick={onClose}>
              Chào cụ
            </Button>
          </div>
        ) : (
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={onClose}>
              Chào cụ
            </Button>
          </div>
        )
      }
    >
      {topic ? (
        <TopicBody topic={topic} playerName={playerName} />
      ) : (
        <div className="space-y-3">
          <div className="space-y-2">
            {caretakerGreeting(playerName).map((line) => (
              <Bubble key={line}>{line}</Bubble>
            ))}
          </div>
          <ul className="space-y-1.5" aria-label="Chủ đề trò chuyện">
            {CARETAKER_TOPICS.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => setTopicId(t.id)}
                  className="flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors hover:border-amber-400 hover:bg-amber-50 focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
                >
                  <span className="flex-1">
                    <span className="block font-medium">{t.label}</span>
                    <span className="block text-xs text-muted-foreground">{t.hint}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </GamePanelShell>
  );
}
