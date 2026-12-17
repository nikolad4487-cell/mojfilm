export default function Duration({
  name = "duration",
  minutes,
}: {
  name?: string;
  minutes?: number;
}) {
  return (
    <label>
      Trajanje u minutama{" "}
      <input
        type="number"
        inputMode="numeric"
        name={name}
        min={1}
        max={9999}
        step={1}
        placeholder="Neobavezno"
        defaultValue={minutes}
      />
    </label>
  );
}
