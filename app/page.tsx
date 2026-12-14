import Catalog from "./catalog";
import { catalog } from "../lib/db";
export const dynamic = "force-dynamic";
export default async function Page() {
  return <Catalog films={await catalog()} />;
}
