import { RoomLobby } from "./RoomLobby";

// Fully per-request (needs the room id + the viewer's session); no static shell.
export const instant = false;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RoomLobby roomId={id} />;
}
