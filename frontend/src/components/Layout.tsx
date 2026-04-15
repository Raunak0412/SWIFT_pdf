import { Outlet } from 'react-router-dom';
import BottomNav from './BottomNav';
import type { ReactNode } from 'react';

type LayoutProps = {
  children?: ReactNode;
};

export default function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-[100dvh] flex flex-col relative overflow-hidden bg-background">
      <div className="absolute left-0 right-0 top-0 h-[28rem] bg-[radial-gradient(55%_45%_at_50%_10%,rgba(37,99,235,0.12),rgba(37,99,235,0))] pointer-events-none" />
      <div className="absolute inset-x-0 bottom-[-8rem] h-[18rem] bg-[radial-gradient(45%_35%_at_50%_100%,rgba(14,165,233,0.12),rgba(14,165,233,0))] pointer-events-none" />

      <main className="flex-1 overflow-y-auto pb-20 z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {children ?? <Outlet />}
      </main>

      <div className="fixed bottom-0 left-0 right-0 z-50 md:hidden pb-[env(safe-area-inset-bottom)]">
        <BottomNav />
      </div>
    </div>
  );
}
