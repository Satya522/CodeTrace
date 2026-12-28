"use client";

import React, { useState } from "react";
import { Github, Menu, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export const Navbar = ({ onStart }: { onStart: () => void; deviceMode?: "laptop" | "tablet"; setDeviceMode?: (mode: "laptop" | "tablet") => void }) => {
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const links = [
    { name: "FEATURES", href: "/#features" },
    { name: "LANGUAGES", href: "/#languages" },
    { name: "ALGORITHMS", href: "/#algorithms" },
    { name: "DOCS", href: "/docs" },
  ];

  const handleScroll = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    setIsMobileMenuOpen(false);
    if (href.startsWith("/#")) {
      const targetId = href.substring(2);
      const element = document.getElementById(targetId);
      if (element) {
        e.preventDefault();
        element.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  return (
    <header className="fixed top-0 z-50 w-full bg-[#010409]/80 shadow-[0_8px_30px_rgba(0,0,0,0.55),0_0_50px_-15px_rgba(0,230,118,0.25)] backdrop-blur-2xl border-b border-white/[0.06]">
      <div className="container mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 md:px-8">
        <a href="/" className="flex items-center gap-3 group hover:opacity-90 transition-opacity shrink-0">
          <img src="/logo-icon.png" alt="CodeTrace" className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg shrink-0 transition-all duration-300 group-hover:scale-110" />
          
          <div className="flex flex-col justify-center shrink-0">
            <span className="text-[17px] leading-tight font-black tracking-tight text-white flex items-center whitespace-nowrap">
              Code<span className="text-transparent bg-clip-text bg-gradient-to-r from-[#00E676] to-emerald-500">Trace</span>
            </span>
            <span className="text-[9px] font-mono font-medium text-white/40 tracking-[0.2em] uppercase leading-none mt-1 whitespace-nowrap">
              Visual Engine
            </span>
          </div>
        </a>

        <div className="hidden lg:flex h-full items-center gap-4 xl:gap-8 min-w-0">
          <nav className="flex h-full items-center gap-0.5 xl:gap-1" onMouseLeave={() => setHoveredItem(null)}>
            {links.map((link) => (
              <a
                key={link.name}
                href={link.href}
                onClick={(e) => handleScroll(e, link.href)}
                onMouseEnter={() => setHoveredItem(link.name)}
                className="relative px-2.5 xl:px-4 py-2 text-xs xl:text-sm font-medium text-white/70 transition-colors hover:text-white whitespace-nowrap"
              >
                {hoveredItem === link.name && (
                  <motion.div
                    layoutId="navbar-hover"
                    className="absolute inset-0 z-[-1] rounded-md bg-white/10"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                  />
                )}
                {link.name}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 xl:gap-3 shrink-0">
            <button
              onClick={onStart}
              className="flex items-center gap-2 rounded-lg bg-[#00E676] px-4 xl:px-5 py-2 text-xs xl:text-sm font-bold text-black whitespace-nowrap transition-all hover:scale-105 hover:shadow-[0_0_20px_rgba(0,230,118,0.4)] active:scale-95"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>
              Playground
            </button>
            <a
              href="https://github.com/Satya522/CodeTrace"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 xl:px-4 py-2 text-xs xl:text-sm font-medium text-white whitespace-nowrap transition-all hover:bg-white/10"
            >
              <Github size={16} />
              <span>GitHub</span>
            </a>
          </div>
        </div>

        <button
          type="button"
          aria-label="Toggle menu"
          onClick={() => setIsMobileMenuOpen((prev) => !prev)}
          className="flex h-9 w-9 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white lg:hidden shrink-0"
        >
          {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden overflow-hidden border-t border-white/10 bg-[#010409]/95 backdrop-blur-2xl"
          >
            <div className="container mx-auto flex flex-col gap-1 px-4 py-4">
              {links.map((link) => (
                <a
                  key={link.name}
                  href={link.href}
                  onClick={(e) => handleScroll(e, link.href)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white transition-colors"
                >
                  {link.name}
                </a>
              ))}
              <div className="mt-2 flex flex-col sm:flex-row gap-2 pt-2 border-t border-white/10">
                <button
                  onClick={() => { setIsMobileMenuOpen(false); onStart(); }}
                  className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-[#00E676] px-4 py-2.5 text-sm font-bold text-black"
                >
                  Playground
                </button>
                <a
                  href="https://github.com/Satya522/CodeTrace"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white"
                >
                  <Github size={16} />
                  <span>GitHub</span>
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
