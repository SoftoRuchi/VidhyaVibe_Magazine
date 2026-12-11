'use client';

import { Button, Tour } from 'antd';
import { useEffect, useState } from 'react';

type Step = 'menu' | 'books' | 'chapters';

const highlights = {
  menu: 'my-books',
  books: 'view-book',
  chapters: 'open-chapter',
} as const;

export default function ReaderWalkthrough({
  step,
  pathname,
  finish,
}: {
  step: Step;
  pathname: string;
  finish: () => void;
}) {
  const [target, setTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let outlined: HTMLElement[] = [];
    const selector = `[data-reader-tour="${highlights[step]}"]`;
    const visible = (query: string) =>
      Array.from(document.querySelectorAll<HTMLElement>(query)).filter(
        (element) => element.getClientRects().length > 0,
      );

    function update() {
      const actions = visible(selector);
      const section = step === 'chapters' ? visible('[data-reader-tour="chapters"]')[0] : undefined;
      const anchor = actions[0] ?? section;
      const fallback =
        step === 'menu'
          ? visible('.vv-navbar-hamburger')[0]
          : visible(`[data-reader-tour="${step}-empty"]`)[0];
      const next = [
        ...new Set(
          [anchor ?? fallback, section, ...actions].filter((item): item is HTMLElement =>
            Boolean(item),
          ),
        ),
      ];
      outlined.forEach((element) => {
        if (!next.includes(element)) element.classList.remove('vv-reader-tour-target');
      });
      next.forEach((element) => element.classList.add('vv-reader-tour-target'));
      outlined = next;
      setTarget(anchor ?? fallback ?? null);
    }

    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-open'],
    });
    window.addEventListener('resize', update);
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish();
    };
    window.addEventListener('keydown', onEscape);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('keydown', onEscape);
      outlined.forEach((element) => element.classList.remove('vv-reader-tour-target'));
    };
  }, [step, pathname, finish]);

  useEffect(() => {
    if (step !== 'menu') target?.scrollIntoView({ block: 'center', inline: 'nearest' });
  }, [step, target]);

  if (!target?.isConnected) return null;
  const empty = target.dataset.readerTour?.endsWith('-empty');
  const copy = {
    menu: [
      'Open Library',
      target.classList.contains('vv-navbar-hamburger')
        ? 'Open the navigation menu, then select Library.'
        : 'Select the highlighted Library menu to open your textbook library.',
    ],
    books: [
      'Choose a book',
      empty
        ? 'You need an accessible book for this step. Open a book when one is available to continue.'
        : 'Choose any book from your library and select View Book.',
    ],
    chapters: [
      'Open a chapter',
      empty
        ? 'This book has no open chapters. Go back to Library and choose another book.'
        : 'Choose a chapter in the Chapters section and select Open Chapter.',
    ],
  }[step];

  return (
    <Tour
      open
      mask={false}
      onClose={finish}
      zIndex={10001}
      actionsRender={() => (
        <Button size="small" onClick={finish}>
          End tutorial
        </Button>
      )}
      steps={[
        {
          title: copy[0],
          description: copy[1],
          target,
          placement: step === 'menu' ? 'bottom' : 'top',
        },
      ]}
    />
  );
}
