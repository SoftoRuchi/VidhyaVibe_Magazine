'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';

type Walkthrough = {
  step: 'menu' | 'books' | 'chapters' | 'reader' | null;
  start: () => void;
  finish: () => void;
};

export const ReaderWalkthroughContext = createContext<Walkthrough>({
  step: null,
  start: () => {},
  finish: () => {},
});

export function useReaderWalkthrough() {
  return useContext(ReaderWalkthroughContext);
}

const seen = new Set<string>();

export function useReaderWalkthroughState(accountId: string | null, ready: boolean) {
  const [step, setStep] = useState<Walkthrough['step']>(null);
  const key = accountId ? `vv_reader_tutorial_v2:${accountId}` : null;

  useEffect(() => {
    setStep(null);
  }, [key]);

  useEffect(() => {
    if (!key || !ready || seen.has(key)) return;
    try {
      if (localStorage.getItem(key) === 'done') return;
    } catch {
      // The tour can still run without browser storage.
    }
    seen.add(key);
    setStep((current) => current ?? 'menu');
  }, [key, ready]);

  const finish = useCallback(() => {
    setStep(null);
    if (!key) return;
    seen.add(key);
    try {
      localStorage.setItem(key, 'done');
    } catch {
      // The tab still remembers the dismissal.
    }
  }, [key]);

  return { step, setStep, finish };
}
