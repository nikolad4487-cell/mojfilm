import { Egg, Snowflake } from "lucide-react";
import type { Holiday } from "../lib/holidays";
export function HolidayBanner({ id }: { id: Holiday }) {
  const Icon = id === "christmas" ? Snowflake : Egg;
  return (
    <div className={"holiday-banner " + id}>
      <Icon size={20} aria-hidden="true" />
      <p>
        {id === "christmas"
          ? "Sretan i blagoslovljen Božić i sretnu Novu godinu želi Vam"
          : "Sretan i blagoslovljen Uskrs želi Vam"}{" "}
        <span>MojFilm.hr!</span>
      </p>
      <Icon size={20} aria-hidden="true" />
    </div>
  );
}
