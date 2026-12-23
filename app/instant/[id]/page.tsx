import MeetingRoom from "../../meetings/[id]/MeetingRoom";
import {notFound} from "next/navigation";
export default async function Page({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!/^[1-9]\d{0,9}$/.test(id))notFound();
 return <MeetingRoom key={id} meetingId={-Number(id)}/>;
}
