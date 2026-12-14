import Admin from "./Admin";
import { settings } from "../../lib/db";
export const dynamic = "force-dynamic";
export default function Page() {
  const { local, url, key } = settings();
  return <Admin local={local} configured={local || Boolean(url && key)} />;
}
