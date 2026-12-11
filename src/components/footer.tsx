"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DiscordLogoIcon, GitHubLogoIcon } from "@radix-ui/react-icons";
import { Home, Search, Info, LogIn } from "lucide-react";
import LoginPopoverButton from "@/components/login-popover-button";
import { useAuthStore } from "@/store/auth-store";
import NavbarAvatar from "@/components/navbar-avatar";

const Footer = () => {
  const pathname = usePathname();
  const auth = useAuthStore();

  const itemClass = (href: string) =>
    `flex min-w-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-medium transition-colors active:scale-95 ${pathname === href ? "text-pink-400" : "text-slate-300 hover:text-white"}`;

  return (
    <>
      <nav
        aria-label="App navigation"
        className="fixed inset-x-0 bottom-0 z-[120] border-t border-white/10 bg-[#101018]/95 px-3 pt-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] shadow-[0_-8px_30px_rgba(0,0,0,0.28)] backdrop-blur-xl md:hidden"
      >
        <div className="mx-auto flex w-full max-w-lg items-center justify-around gap-1">
          <Link href="/" className={itemClass("/")}>
            <Home className="size-6" strokeWidth={2} />
            <span>Home</span>
          </Link>
          <Link href="/search" className={itemClass("/search")}>
            <Search className="size-6" strokeWidth={2} />
            <span>Search</span>
          </Link>
          <Link href="/about" className={itemClass("/about")}>
            <Info className="size-6" strokeWidth={2} />
            <span>About</span>
          </Link>
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1.5 text-xs">
            {auth.auth ? (
              <NavbarAvatar auth={auth} />
            ) : (
              <>
                <LogIn className="size-6 text-slate-300" />
                <LoginPopoverButton />
              </>
            )}
          </div>
        </div>
      </nav>

      <footer className="mt-12 hidden w-full border-t border-white/10 bg-[#101018] px-5 pb-8 pt-7 text-gray-300 md:block">
        <nav aria-label="Footer navigation" className="mx-auto mb-8 grid max-w-xl grid-cols-4 gap-3 text-center">
          <Link href="/" className={itemClass("/")}>
            <Home className="size-5" />Home
          </Link>
          <Link href="/search" className={itemClass("/search")}>
            <Search className="size-5" />Search
          </Link>
          <Link href="/about" className={itemClass("/about")}>
            <Info className="size-5" />About
          </Link>
          <div className="flex flex-col items-center justify-center gap-2 text-sm">
            {auth.auth ? <NavbarAvatar auth={auth} /> : <><LogIn className="size-5" /><LoginPopoverButton /></>}
          </div>
        </nav>
        <div className="mx-auto flex max-w-xl flex-col items-center gap-4 text-center">
          <div className="flex items-center gap-5">
            <a href="https://github.com/Sagar96670/Kitsune" target="_blank" rel="noreferrer" aria-label="GitHub" className="rounded-full p-2 hover:bg-white/10">
              <GitHubLogoIcon width="23" height="23" />
            </a>
            <a href="https://discord.gg/6yAJ3XDHTt" target="_blank" rel="noreferrer" aria-label="Discord" className="rounded-full p-2 hover:bg-white/10">
              <DiscordLogoIcon width="23" height="23" />
            </a>
          </div>
          <p className="text-xs leading-relaxed text-gray-400">
            Kitsune does not store video files on its servers. Media is provided by third-party services.
          </p>
          <p className="text-xs text-gray-500">&copy; Kitsune</p>
        </div>
      </footer>
    </>
  );
};

export default Footer;
