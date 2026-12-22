"use client";

import { Loader2 } from "lucide-react";
import { useSession } from "@/lib/client/session";
import { useGameState } from "@/lib/client/useGameState";
import { GameTable } from "@/components/game/GameTable";

export function GameClient({ gameId }: { gameId: string }) {
  const { userId } = useSession();
  const { data, error, refetch } = useGameState(userId ? gameId : null);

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

  return <GameTable gameId={gameId} data={data} refetch={refetch} />;
}
