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

  return (
    <footer className="mt-12 w-full border-t border-white/10 bg-[#101018] px-5 pb-8 pt-7 text-gray-300">
      <nav aria-label="Main footer navigation" className="mx-auto mb-8 grid max-w-xl grid-cols-4 gap-3 text-center">
        <Link href="/" className={`flex flex-col items-center gap-2 rounded-xl p-3 text-sm transition hover:bg-white/10 ${pathname === "/" ? "text-pink-400" : ""}`}>
          <Home className="size-5" />Home
        </Link>
        <Link href="/search" className={`flex flex-col items-center gap-2 rounded-xl p-3 text-sm transition hover:bg-white/10 ${pathname === "/search" ? "text-pink-400" : ""}`}>
          <Search className="size-5" />Search
        </Link>
        <Link href="/about" className={`flex flex-col items-center gap-2 rounded-xl p-3 text-sm transition hover:bg-white/10 ${pathname === "/about" ? "text-pink-400" : ""}`}>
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
  );
};

export default Footer;
