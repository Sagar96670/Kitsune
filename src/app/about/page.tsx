import Container from "@/components/container";
import Link from "next/link";
import { Github, MessageCircle, Search, Home } from "lucide-react";

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-[#08080d] px-4 pb-16 pt-10 text-white">
      <Container className="max-w-3xl">
        <h1 className="mb-3 text-3xl font-bold">About</h1>
        <p className="mb-8 text-gray-300">
          Welcome. Browse the anime and movie catalogue, open a title to view its information,
          and use the available watch options to start streaming.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Link href="/" className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-4 hover:bg-white/10">
            <Home className="size-5 text-pink-400" />Home
          </Link>
          <Link href="/search" className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-4 hover:bg-white/10">
            <Search className="size-5 text-pink-400" />Search titles
          </Link>
          <a href="https://github.com/Sagar96670/Kitsune" target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-4 hover:bg-white/10">
            <Github className="size-5 text-pink-400" />GitHub
          </a>
          <a href="https://discord.gg/6yAJ3XDHTt" target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-4 hover:bg-white/10">
            <MessageCircle className="size-5 text-pink-400" />Community
          </a>
        </div>
        <p className="mt-8 text-sm leading-relaxed text-gray-400">
          Video and media playback are provided through third-party sources. Availability may vary by title and language.
        </p>
      </Container>
    </main>
  );
}
