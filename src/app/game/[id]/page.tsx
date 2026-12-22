import { GameClient } from "./GameClient";

// Fully per-request (needs the game id + the viewer's session); no static shell.
export const instant = false;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GameClient gameId={id} />;
}
