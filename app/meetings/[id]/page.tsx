import MeetingRoom from "./MeetingRoom";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MeetingRoom key={id} meetingId={Number(id)} />;
}
