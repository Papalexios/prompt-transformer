import React, { useState, lazy, Suspense } from 'react';
import { SparklesIcon, MicrophoneIcon, LoadingSpinner, LogoIcon } from './components/Icons';
import { ThemeToggle } from './components/ThemeToggle';

const PromptOptimizer = lazy(() => import('./components/PromptOptimizer').then(module => ({ default: module.PromptOptimizer })));
const LiveChat = lazy(() => import('./components/LiveChat').then(module => ({ default: module.LiveChat })));
const Testimonials = lazy(() => import('./components/Testimonials').then(module => ({ default: module.Testimonials })));


type View = 'optimizer' | 'live';

const App: React.FC = () => {
  const [activeView, setActiveView] = useState<View>('optimizer');

  const navButtonClasses = (view: View) => 
    `flex items-center gap-2 px-4 py-2 rounded-full transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/80 ${
      activeView === view
        ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-lg shadow-purple-500/20'
        : 'bg-transparent text-slate-600 dark:text-gray-300 hover:bg-slate-200 dark:hover:bg-slate-700/60'
    }`;

  return (
    <div className="min-h-screen font-sans flex flex-col bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-gray-200 transition-colors duration-300">
      <header className="sticky top-0 z-50 w-full border-b border-slate-200 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900/70 backdrop-blur-lg">
        <div className="container mx-auto flex justify-between items-center p-4">
          <div className="flex items-center gap-4">
            <LogoIcon className="w-12 h-12" />
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white">
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-500 to-pink-600 dark:from-purple-400 dark:to-pink-500">SOTA</span> Prompt Transformer
              </h1>
              <p className="text-sm text-slate-500 dark:text-gray-400">By Alexios Papaioannou</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <nav className="flex items-center gap-2 p-1 bg-slate-200 dark:bg-slate-800/50 border border-slate-300 dark:border-slate-700 rounded-full">
              <button onClick={() => setActiveView('optimizer')} className={navButtonClasses('optimizer')}>
                <SparklesIcon className="w-5 h-5" />
                <span className="hidden sm:inline">Optimizer</span>
              </button>
              <button onClick={() => setActiveView('live')} className={navButtonClasses('live')}>
                <MicrophoneIcon className="w-5 h-5" />
                <span className="hidden sm:inline">Live Chat</span>
              </button>
            </nav>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-grow container mx-auto p-4 sm:p-6 md:p-8 pb-12 flex justify-center">
        <Suspense fallback={<div className="flex items-center justify-center h-full"><LoadingSpinner className="w-10 h-10" /></div>}>
          <div className="animate-fade-in w-full">
            {activeView === 'optimizer' && <PromptOptimizer />}
            {activeView === 'live' && <LiveChat />}
          </div>
        </Suspense>
      </main>

      <Suspense fallback={<div />}>
        <Testimonials />
      </Suspense>
      
      <footer className="w-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-gray-400 py-10 border-t border-slate-300 dark:border-slate-700">
        <div className="container mx-auto text-center flex flex-col items-center gap-4 px-4">
          <LogoIcon className="w-20 h-20 mb-2" />
          <p className="text-lg text-slate-900 dark:text-white font-semibold">This App is Created by Alexios Papaioannou</p>
          <p>
            Owner of <a href="https://affiliatemarketingforsuccess.com" target="_blank" rel="noopener noreferrer" className="text-blue-500 dark:text-blue-400 hover:underline">affiliatemarketingforsuccess.com</a>
          </p>
          <div className="mt-6 pt-6 border-t border-slate-300 dark:border-slate-700 w-full max-w-3xl">
            <p className="text-sm text-slate-500 dark:text-gray-500">&copy; {new Date().getFullYear()} SOTA Prompt Transformer. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;