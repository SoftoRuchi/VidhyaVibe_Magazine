'use client';

import { Button, Tour, type TourStepProps } from 'antd';
import React from 'react';

type Target = () => HTMLElement | null;
type ReaderStep = Omit<TourStepProps, 'target'> & {
  target: Target;
  toolsPanel?: boolean;
  flashcardsStep?: boolean;
};

export default function ReaderTutorial({
  close,
  compact,
  preview,
  targets,
  showTools,
  closeFlashcards,
}: {
  close: () => void;
  compact: boolean;
  preview: boolean;
  showTools: (open: boolean) => void;
  closeFlashcards: () => void;
  targets: {
    contents: Target;
    highlights: Target;
    passage: Target;
    notes: Target;
    flashcards: Target;
    fullscreen: Target;
    bookmarks: Target;
    display: Target;
    theme: Target;
    quickCheck?: Target;
    progress: Target;
    practice?: Target;
  };
}) {
  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [close]);

  const tools = compact ? 'Open Reader menu (☰) to find ' : 'Open ';
  const steps: ReaderStep[] = [
    {
      title: 'Find a chapter or search the book',
      target: targets.contents,
      toolsPanel: true,
      placement: compact ? 'bottom' : 'right',
      description: compact
        ? 'Choose Contents to jump to a chapter. Use Search from the menu inside Study Tools to find text.'
        : 'Choose a chapter in Contents, or use the search box above the chapter list to find text.',
    },
  ];

  steps.push(
    {
      title: 'Highlight important text',
      target: targets.passage,
      description: preview
        ? 'Turn to a text page, select a phrase, and tap a highlight color. Demo highlights last until you leave this chapter.'
        : 'Turn to a text page, select a phrase, and tap a color in the selection toolbar.',
    },
    {
      title: 'Review your highlights',
      target: targets.highlights,
      toolsPanel: true,
      description: 'Open Highlights to revisit marked passages and jump back to their pages.',
    },
  );

  steps.push(
    {
      title: 'Take notes',
      target: targets.notes,
      toolsPanel: true,
      description: preview
        ? 'Open Notes, write and save a note, then close the editor to return to the book. Demo notes are temporary.'
        : 'Open Notes to write and save a note, then close the editor to return to the book.',
    },
    {
      title: 'Bookmark a page',
      target: targets.bookmarks,
      placement: compact ? 'bottom' : 'right',
      description: preview
        ? 'Turn to a reading page, tap the ribbon, and choose a bookmark type. Demo bookmarks are temporary.'
        : `Select the ribbon at the top of a reading page to mark it. ${tools}Bookmarks to return to your saved pages.`,
    },
  );

  steps.push(
    {
      title: 'Review with flashcards',
      target: targets.flashcards,
      flashcardsStep: true,
      toolsPanel: true,
      description: `${tools}Flashcards to review cards available in this chapter. Select a card to reveal the answer.`,
    },
    {
      title: 'Change font size',
      target: targets.display,
      toolsPanel: true,
      description:
        'Select Text Size (Aa) and use the size controls to make the page easier to read.',
    },
    {
      title: 'Change the reading theme',
      target: targets.theme,
      toolsPanel: true,
      description: 'Select Theme to switch the page colors while keeping your place in the book.',
    },
    {
      title: 'Read in full screen',
      target: targets.fullscreen,
      description:
        'Select Full screen to expand the book. Use Exit full screen to return to the reader tools.',
    },
  );

  steps.push({
    title: 'Track chapter progress',
    target: targets.progress,
    toolsPanel: true,
    description: `${tools}Chapter Progress to check how much of the current chapter you have read.`,
  });

  if (targets.practice) {
    steps.push({
      title: 'Practice what you read',
      target: targets.practice,
      toolsPanel: true,
      description: `${tools}Practice to try questions available for this chapter.`,
    });
  }
  if (targets.quickCheck) {
    steps.push({
      title: 'Try a quick check',
      target: targets.quickCheck,
      description: 'Open Quick check to answer a question about the page you are reading.',
    });
  }

  const [current, setCurrent] = React.useState(0);
  const active = steps[Math.min(current, steps.length - 1)];
  React.useEffect(() => {
    showTools(compact && Boolean(active.toolsPanel));
  }, [current, active.toolsPanel, compact, showTools]);
  React.useEffect(() => {
    let target: HTMLElement | null = null;
    const frame = requestAnimationFrame(() => {
      target = active.target();
      target?.classList.add('vv-reader-tour-target');
    });
    return () => {
      cancelAnimationFrame(frame);
      target?.classList.remove('vv-reader-tour-target');
    };
  }, [active.target]);

  function goToStep(index: number) {
    if (active.flashcardsStep) closeFlashcards();
    setCurrent(index);
  }

  return (
    <Tour
      open
      current={Math.min(current, steps.length - 1)}
      onChange={goToStep}
      onClose={close}
      onFinish={close}
      zIndex={10001}
      getPopupContainer={() => (document.fullscreenElement as HTMLElement | null) ?? document.body}
      mask={false}
      disabledInteraction={false}
      indicatorsRender={(index, total) => `${index + 1} / ${total}`}
      actionsRender={(actions) => (
        <>
          <Button
            size="small"
            type="text"
            onClick={() => {
              if (current === steps.length - 1) close();
              else goToStep(current + 1);
            }}
          >
            Skip step
          </Button>
          {actions}
        </>
      )}
      steps={steps.map((step) => ({
        ...step,
        // The tour resolves these callbacks after layout and accepts a missing element.
        target: step.target as TourStepProps['target'],
        placement: step.placement ?? (compact ? 'bottom' : 'left'),
        prevButtonProps: { children: 'Previous' },
        nextButtonProps: { children: current === steps.length - 1 ? 'Finish' : 'Next' },
      }))}
    />
  );
}
