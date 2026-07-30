import Hub from "@/components/Hub";
import { createPayload } from "@/lib/hubData";
export default function HubPage(){return <Hub initialData={createPayload()}/>}
