'use client';

import { App, ConfigProvider } from 'antd';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useState } from 'react';
import StyledComponentsRegistry from '../lib/AntdRegistry';
import api from '../lib/api';
import { AuthProvider, useAuth } from '../lib/authContext';
import { ProductModeProvider, useProductMode } from '../lib/productMode';
import { ReaderWalkthroughContext, useReaderWalkthroughState } from '../lib/readerTutorial';
import { prefetchCommonData } from '../lib/routePrefetch';
import Footer from './Footer';
import Navbar from './Navbar';
import ReaderWalkthrough from './ReaderWalkthrough';

const PostLoginChildSetupModal = dynamic(() => import('./PostLoginChildSetupModal'), {
  ssr: false,
});

export default function AppProviders({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const warm = () => prefetchCommonData(api);
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(warm, 1200);
    return () => clearTimeout(timer);
  }, []);

  return (
    <StyledComponentsRegistry>
      <ConfigProvider
        theme={{
          token: {
            colorPrimary: '#FF6B6B',
          },
        }}
      >
        <App>
          <AuthProvider>
            <ProductModeProvider>
              <AppFrame>{children}</AppFrame>
            </ProductModeProvider>
          </AuthProvider>
        </App>
      </ConfigProvider>
    </StyledComponentsRegistry>
  );
}

function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { mode, canUseCourses } = useProductMode();
  const { accountId, isDemo, loggedIn, loading } = useAuth();
  const [setupPending, setSetupPending] = useState(true);
  const finishSetup = useCallback(() => setSetupPending(false), []);

  useEffect(() => {
    setSetupPending(sessionStorage.getItem('show_post_login_setup') === '1');
  }, [pathname]);
  const isCourseReader =
    /\/courses\/.+\/(read|notes|explain)\/?$/.test(pathname || '') || pathname === '/notes';

  const textbookPortal =
    pathname === '/books' ||
    pathname?.startsWith('/courses') ||
    (mode === 'course' && (pathname === '/' || pathname === '/dashboard'));
  const readerHelpAvailable = Boolean(
    loggedIn && !loading && !isCourseReader && (textbookPortal || canUseCourses),
  );
  const { step, setStep, finish } = useReaderWalkthroughState(
    accountId,
    readerHelpAvailable && textbookPortal && !setupPending,
  );
  const libraryPath = '/books';
  const bookPath = /^\/courses\/[^/]+\/[^/]+\/[^/]+\/?$/.test(pathname);
  const chapterPath = /^\/courses\/[^/]+\/[^/]+\/[^/]+\/read\/?$/.test(pathname);
  const activeStep =
    step === 'reader' && chapterPath
      ? 'reader'
      : !step
        ? null
        : step === 'menu'
          ? 'menu'
          : chapterPath
            ? 'reader'
            : bookPath
              ? 'chapters'
              : pathname === libraryPath
                ? 'books'
                : null;

  function start() {
    if (chapterPath) {
      setStep('reader');
      return;
    }
    if (isCourseReader || (mode !== 'course' && !isDemo)) {
      setStep('books');
      if (pathname !== libraryPath) router.push(libraryPath);
      return;
    }
    setStep('menu');
    if (isDemo && pathname !== libraryPath) router.push(libraryPath);
  }

  function followLink(event: React.MouseEvent<HTMLDivElement>) {
    if (
      !step ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const action = (event.target as Element).closest<HTMLElement>('[data-reader-tour]')?.dataset
      .readerTour;
    if (action === 'my-books') setStep('books');
    if (action === 'view-book') setStep('chapters');
    if (action === 'open-chapter') setStep('reader');
  }

  useEffect(() => {
    document.querySelector<HTMLElement>('.vv-main-scroll')?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <ReaderWalkthroughContext.Provider value={{ step: activeStep, start, finish }}>
      <div
        onClickCapture={followLink}
        className={`vv-app-frame${isCourseReader ? ' is-course-reader' : ''}${mode === 'course' ? ' is-course-mode' : ''}`}
      >
        <Navbar onReaderHelp={readerHelpAvailable ? start : undefined} />
        <main className="vv-main-scroll">{children}</main>
        {isCourseReader ? null : <Footer />}
        <PostLoginChildSetupModal onSettled={finishSetup} />
        {activeStep && activeStep !== 'reader' && !isCourseReader && (
          <ReaderWalkthrough
            key={activeStep}
            step={activeStep}
            pathname={pathname}
            finish={finish}
          />
        )}
      </div>
    </ReaderWalkthroughContext.Provider>
  );
}
