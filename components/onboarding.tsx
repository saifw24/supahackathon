"use client";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import {
  AREAS,
  CATEGORIES,
  Campus,
  Preferences,
  University,
} from "@/lib/types";
import { supabase } from "@/lib/supabase";
import localUniversities from "@/data/universities.json";
export default function Onboarding({
  initial,
  local = false,
  onSignIn,
  onClose,
  onSave,
}: {
  initial: Preferences;
  local?: boolean;
  onSignIn?: () => void;
  onClose: () => void;
  onSave: (p: Preferences) => Promise<void>;
}) {
  const [p, setP] = useState(initial);
  const [step, setStep] = useState(0);
  const [universities, setUniversities] = useState<University[]>(
    local ? localUniversities : [],
  );
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (local || !supabase) return;
    void Promise.all([
      supabase.from("universities").select("id,name"),
      supabase
        .from("campuses")
        .select("id,name,university_id,latitude,longitude"),
    ]).then(([u, c]) => {
      if (u.error || c.error) {
        setError(
          "University data could not be loaded. You can skip this optional step.",
        );
        return;
      }
      setUniversities(
        (u.data ?? []).map((row) => ({ ...row, id: String(row.id) })),
      );
      setCampuses(
        (c.data ?? []).map((row) => ({
          ...row,
          id: String(row.id),
          university_id: String(row.university_id),
        })),
      );
    });
  }, [local]);
  const steps = [0, 1, ...(p.role === "student" ? [2] : []), 3, 4, 5, 6];
  const questionNumber = steps.indexOf(step) + 1;
  const nextStep = () => setStep(steps[steps.indexOf(step) + 1]);
  const previousStep = () => setStep(steps[steps.indexOf(step) - 1]);
  const titles = [
    "What do you do?",
    "Where do you spend time?",
    local ? "Which university?" : "Your campus, if you have one.",
    "Your preferred sound level.",
    "Your usual budget.",
    "Your preferred spaces.",
    "Prefer less crowded spaces?",
  ];
  const subtitles = [
    "We’ll help you find spaces that fit your day.",
    "Choose the London areas that work for you.",
    local
      ? "Optional. Helps us avoid recommending restricted libraries from other universities. Your choice does not guarantee entry."
      : "Optional. Used for eligibility and approximate straight-line proximity.",
    "Think about your ideal background sound.",
    "Choose the most you’d usually spend. Free entry is always included.",
    "Choose a few favourites, or keep your options open.",
    "Known low busyness can help with ranking. Unknown crowd levels never count as quiet.",
  ];
  function choose(key: "areas" | "categories", value: string) {
    setP({
      ...p,
      [key]: p[key].includes(value)
        ? p[key].filter((v) => v !== value)
        : [...p[key], value],
    });
  }
  async function next() {
    setError("");
    if (step === 6) {
      setBusy(true);
      try {
        await onSave({ ...p, onboarding_complete: true });
        onClose();
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "Preferences could not be saved.",
        );
      } finally {
        setBusy(false);
      }
    } else nextStep();
  }
  const options = (
    values: [string, string][],
    selected: string | null,
    select: (v: string) => void,
  ) => (
    <div className="choice-list">
      {values.map(([v, label]) => (
        <button
          key={v}
          aria-pressed={selected === v}
          className={selected === v ? "choice selected" : "choice"}
          onClick={() => select(v)}
        >
          {label}
          <span>{selected === v && <Check size={17} />}</span>
        </button>
      ))}
    </div>
  );
  return (
    <div className="modal-backdrop">
      <section
        className="onboarding dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
      >
        <button
          className="close-button"
          aria-label="Close preferences"
          onClick={onClose}
        >
          <X size={20} />
        </button>
        <p className="onboarding-description">
          Nook helps you find cafés, libraries and workspaces in London that fit
          the way you focus.
        </p>
        <p className="eyebrow">
          YOUR PREFERENCES · {questionNumber} OF {steps.length}
        </p>
        {local && (
          <p className="onboarding-privacy">
            Saved in this browser. No account needed.
          </p>
        )}
        {onSignIn && step === 0 && (
          <button className="onboarding-signin" onClick={onSignIn}>
            Already have an account? Sign in
          </button>
        )}
        <div className="progress-track">
          <div style={{ width: `${(questionNumber / steps.length) * 100}%` }} />
        </div>
        <div key={step} className="step-content" aria-live="polite">
          <h2 id="onboarding-title">{titles[step]}</h2>
          <p>{subtitles[step]}</p>
          {step === 0 &&
            options(
              [
                ["student", "I’m a student"],
                ["professional", "I’m a young professional"],
                ["other", "A little of something else"],
              ],
              p.role,
              (v) =>
                setP({ ...p, role: v, university_id: null, campus_id: null }),
            )}
          {step === 1 && (
            <div className="choice-grid">
              {AREAS.map((a) => (
                <button
                  key={a}
                  aria-pressed={p.areas.includes(a)}
                  className={p.areas.includes(a) ? "choice selected" : "choice"}
                  onClick={() => choose("areas", a)}
                >
                  {a}
                  {p.areas.includes(a) && <Check size={15} />}
                </button>
              ))}
            </div>
          )}
          {step === 2 && (
            <div className="campus-fields">
              <label>
                University
                <select
                  aria-label="University"
                  value={p.university_id ?? ""}
                  onChange={(e) =>
                    setP({
                      ...p,
                      university_id: e.target.value || null,
                      campus_id: null,
                    })
                  }
                >
                  <option value="">No university selected</option>
                  {universities.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </label>
              {!local && (
                <label>
                  Campus
                  <select
                    aria-label="Campus"
                    value={p.campus_id ?? ""}
                    disabled={!p.university_id}
                    onChange={(e) =>
                      setP({ ...p, campus_id: e.target.value || null })
                    }
                  >
                    <option value="">No campus selected</option>
                    {campuses
                      .filter((c) => c.university_id === p.university_id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {!universities.length && (
                <small>
                  No independently sourced campus data yet. It’s fine to leave
                  this blank.
                </small>
              )}
            </div>
          )}
          {step === 3 &&
            options(
              [
                ["quiet", "Quiet, please"],
                ["moderate", "A little background buzz"],
                ["lively", "Lively and full of energy"],
                ["", "No preference"],
              ],
              p.noise ?? "",
              (v) => setP({ ...p, noise: (v as Preferences["noise"]) || null }),
            )}
          {step === 4 &&
            options(
              [
                ["1", "£ · A little goes a long way"],
                ["2", "££ · Somewhere in the middle"],
                ["3", "£££ · Happy to treat myself"],
                ["", "No preference"],
              ],
              p.budget ? String(p.budget) : "",
              (v) => setP({ ...p, budget: v ? Number(v) : null }),
            )}
          {step === 5 && (
            <div className="choice-list">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  aria-pressed={p.categories.includes(c)}
                  className={
                    p.categories.includes(c) ? "choice selected" : "choice"
                  }
                  onClick={() => choose("categories", c)}
                >
                  {c}
                  <span>{p.categories.includes(c) && <Check size={17} />}</span>
                </button>
              ))}
              <button
                aria-pressed={!p.categories.length}
                className={!p.categories.length ? "choice selected" : "choice"}
                onClick={() => setP({ ...p, categories: [] })}
              >
                No preference{!p.categories.length && <Check size={17} />}
              </button>
            </div>
          )}
          {step === 6 &&
            options(
              [
                ["yes", "Yes, I prefer an uncrowded space"],
                ["no", "No preference"],
              ],
              p.prefer_uncrowded ? "yes" : "no",
              (v) => setP({ ...p, prefer_uncrowded: v === "yes" }),
            )}
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="onboarding-actions">
          <button
            className="text-button"
            disabled={step === 0 || busy}
            onClick={() => {
              setError("");
              previousStep();
            }}
          >
            <ArrowLeft size={16} /> Back
          </button>
          <button className="primary" disabled={busy} onClick={next}>
            {busy ? "Saving…" : step === 6 ? "Find my nook" : "Continue"}
            <ArrowRight size={16} />
          </button>
        </div>
        {step > 0 && step < 6 && (
          <button
            className="skip-step"
            onClick={() => {
              if (step === 1) setP({ ...p, areas: [] });
              if (step === 2)
                setP({ ...p, university_id: null, campus_id: null });
              if (step === 3) setP({ ...p, noise: null });
              if (step === 4) setP({ ...p, budget: null });
              if (step === 5) setP({ ...p, categories: [] });
              nextStep();
            }}
          >
            Skip for now
          </button>
        )}
      </section>
    </div>
  );
}
