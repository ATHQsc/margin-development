import { message, tr } from "./i18n";
import { useEffect, useState } from "react";
import { call } from "./api";
type Profile = {
  objectives: string;
  preferences: string;
  weekdays: number;
  weekends: number;
};
const defaults: Profile = {
  objectives: "",
  preferences: "",
  weekdays: 0,
  weekends: 0,
};
export function Profile() {
  const [data, S] = useState<Profile>(defaults),
    [msg, M] = useState("");
  useEffect(() => {
    call<Profile | null>("profile")
      .then((v) => S(v || defaults))
      .catch((e) => M(message(e)));
  }, []);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await call("setProfile", { profile: data });
          M(tr("ui.profileSaved"));
        } catch (err) {
          M(message(err));
        }
      }}
    >
      <label>
        {tr("ui.academicObjectives")}{" "}
        <textarea
          value={data.objectives}
          onChange={(e) => S({ ...data, objectives: e.target.value })}
        />
      </label>
      <label>
        {tr("ui.learningPreferences")}{" "}
        <textarea
          value={data.preferences}
          onChange={(e) => S({ ...data, preferences: e.target.value })}
        />
      </label>
      {(["weekdays", "weekends"] as const).map((k, i) => (
        <label key={k}>
          {i
            ? tr("ui.minutesAvailableOnWeekends")
            : tr("ui.minutesAvailableOnWeekdays")}
          <input
            type="number"
            min="0"
            max="1440"
            required
            value={data[k]}
            onChange={(e) => S({ ...data, [k]: Number(e.target.value) })}
          />
        </label>
      ))}
      <button className="primary">{tr("ui.saveProfile")}</button>
      <p role="status">{msg}</p>
    </form>
  );
}
