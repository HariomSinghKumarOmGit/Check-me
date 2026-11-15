"use client";

import React from "react";
import { Menu } from "lucide-react";

interface HeaderProps {
  onOpenSidebar: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenSidebar
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#09090b]/90 backdrop-blur-md border-b border-zinc-100 dark:border-zinc-800/80 transition-colors">
      <div className="max-w-xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-start">
        {/* Horizontal bars on left top */}
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open navigation drawer"
          className="w-10 h-10 -ml-2 rounded-xl flex items-center justify-center text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] active:scale-95 transition-all"
        >
          <Menu className="w-5 h-5 stroke-[2]" />
        </button>
      </div>
    </header>
  );
};
