import React from "react";

/** Page frame shared by the live (Convex) and demo modes. */
export const Shell: React.FC<{ badge: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode }> = ({ badge, actions, children }) => (
  <div className="flex min-h-screen flex-col bg-gray-50">
    <header className="sticky top-0 z-10 border-b border-gray-200 bg-white/90 backdrop-blur print:static">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-blue-600 text-sm font-bold text-white">SA</span>
          <span className="font-semibold text-gray-900">Sales Analytics</span>
          {badge}
        </div>
        <div className="print:hidden">{actions}</div>
      </div>
    </header>
    <main className="flex-1">{children}</main>
    <footer className="py-6 text-center text-xs text-gray-500">
      Sample data modelled on e-commerce sales patterns; not real business figures.
    </footer>
  </div>
);
