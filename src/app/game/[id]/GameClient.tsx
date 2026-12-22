"use client";

import { useState } from "react";
import { Loader2, MessageCircle, X } from "lucide-react";
import { useSession } from "@/lib/client/session";
import { useGameState } from "@/lib/client/useGameState";
import { GameTable } from "@/components/game/GameTable";
import { ChatPanel } from "@/components/ChatPanel";
import { FxProvider } from "@/lib/client/fx/FxProvider";
import { FxStage } from "@/components/game/fx/FxStage";

export function GameClient({ gameId }: { gameId: string }) {
  const { userId } = useSession();
  const { data, error, refetch, applyState } = useGameState(userId ? gameId : null);
  const [chatOpen, setChatOpen] = useState(false);

  if (error) {
    return (
      <main className="grid min-h-screen place-items-center bg-cream px-6 text-center text-ink">
        <div className="max-w-sm rounded-3xl border-[3px] border-ink bg-ivory p-7 cartoon-shadow">
          <p className="font-display text-xl font-bold text-ekred">Can&apos;t load this game</p>
          <p className="mt-2 text-sm text-secondary">{error}</p>
          <a href="/" className="mt-5 inline-block rounded-2xl border-[3px] border-ink bg-ekyellow px-5 py-2.5 font-display font-bold">
            Back to home
          </a>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="grid min-h-screen place-items-center bg-table text-ink">
        <Loader2 className="h-8 w-8 animate-spin text-ekpurple" />
      </main>
    );
  }

  return (
    <FxProvider>
      <GameTable gameId={gameId} data={data} refetch={refetch} applyState={applyState} />
      <FxStage />
      {chatOpen ? (
        <div className="fixed left-4 top-4 z-40 w-72">
          <div className="relative">
            <button
              onClick={() => setChatOpen(false)}
              className="absolute -right-2 -top-2 z-10 rounded-full border-2 border-ink bg-ivory p-1"
              aria-label="Close chat"
            >
              <X className="h-4 w-4" />
            </button>
            <ChatPanel roomId={data.roomId} userId={data.you} className="h-80 cartoon-shadow" />
          </div>
        </div>
      ) : (
        <button
          onClick={() => setChatOpen(true)}
          className="fixed left-4 top-4 z-40 flex items-center gap-2 rounded-2xl border-[3px] border-ink bg-ivory px-3 py-2 font-display font-bold cartoon-shadow"
        >
          <MessageCircle className="h-4 w-4 text-ekpurple" /> Chat
        </button>
      )}
    </FxProvider>
  );
}
