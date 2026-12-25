import { useEffect, useRef, useState } from "react";
import { Q, SC, clean, encode, label } from "../shared/compass";
import { runGas } from "../services/gasApi";
import logo from "../assets/logo.png";
import "./CheckIn.css";

const PHONE = "917010668119";
const STORAGE_KEY = "cc-checkin-v1";

const TEXT_FIELDS = {
  name: ["What should we call you?", "First name is enough.", 40],
  phone: ["What is your WhatsApp or phone number?", "10-digit mobile number.", 20],
  city: ["Which town or city are you in?", "", 40],
  words: [
    "In your own words, what is worrying or confusing you most?",
    "A line or two is enough. Write it the way you would say it.",
    400,
  ],
  hope: ["What would make the first call worth your time?", "You may leave this blank.", 300],
};

const STEPS = [
  ["First, a little about you", ["who", "name", "phone", "stage", "city"]],
  ["What brings you here", ["need", "words", "why"]],
  ["How clear things feel today", SC],
  ["How your family decides", ["decide", "pay", "join"]],
  ["Timing and next step", ["when", "tried", "want", "open", "hope"]],
];

function newSubmissionId() {
  return "ci_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
}

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.a) {
        return {
          a: parsed.a,
          step: parsed.step || 0,
          id: parsed.id || newSubmissionId(),
          at: parsed.at || Date.now(),
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { a: {}, step: 0, id: newSubmissionId(), at: Date.now() };
}

function saveState(a, step, id, at) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ a, step, id, at }));
  } catch {
    // ignore storage errors
  }
}

export default function CheckIn() {
  const initial = useRef(loadSaved());
  const [a, setA] = useState(initial.current.a);
  const [step, setStep] = useState(initial.current.step);
  const [submissionId, setSubmissionId] = useState(initial.current.id);
  const [createdAt, setCreatedAt] = useState(initial.current.at);
  const [errors, setErrors] = useState({});
  const [ok, setOk] = useState(false);
  const [cerr, setCerr] = useState("");
  const [cst, setCst] = useState("");
  const [editingFromSummary, setEditingFromSummary] = useState(false);
  const [editNotice, setEditNotice] = useState("");
  const [sheetStatus, setSheetStatus] = useState("");
  const syncedHashRef = useRef("");

  const startRef = useRef(null);
  const compassRef = useRef(null);
  const needleRef = useRef(null);
  const shRef = useRef(null);
  const dhRef = useRef(null);
  const thRef = useRef(null);
  const okRef = useRef(null);

  useEffect(() => {
    document.title = "Clarity Compass check-in";
  }, []);

  useEffect(() => {
    if (step !== 0) return;
    const svg = compassRef.current;
    const needle = needleRef.current;
    if (!svg || !needle) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cx = 0;
    let cy = 0;
    let current = 32;
    let target = 32;
    let rafId = 0;

    const measure = () => {
      const rect = svg.getBoundingClientRect();
      cx = rect.left + rect.width / 2;
      cy = rect.top + rect.height / 2;
    };

    const tick = () => {
      const diff = ((target - current + 540) % 360) - 180;
      if (reducedMotion || Math.abs(diff) < 0.08) {
        current = current + diff;
        needle.style.transform = `rotate(${current}deg)`;
        rafId = 0;
        return;
      }
      current += diff * 0.25;
      needle.style.transform = `rotate(${current}deg)`;
      rafId = requestAnimationFrame(tick);
    };

    const onPointerMove = (e) => {
      target = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI) + 90;
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    measure();
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("scroll", measure, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
    };
  }, [step]);

  const syncToSheet = (answers, id, at) => {
    if (!import.meta.env.VITE_GAS_API_URL) return;
    const payloadHash = `${id}:${encode(answers)}:${clean(answers.name)}:${clean(answers.phone)}:${clean(answers.city)}:${clean(answers.words)}:${clean(answers.hope)}`;
    if (syncedHashRef.current === payloadHash) return;
    syncedHashRef.current = payloadHash;
    setSheetStatus("Saving to sheet...");
    const answerNums = {};
    Object.keys(Q).forEach((k) => {
      if (answers[k]) answerNums[k] = answers[k];
    });
    runGas("submitCheckIn", {
      id,
      at,
      t: {
        name: clean(answers.name),
        phone: clean(answers.phone),
        city: clean(answers.city),
        words: clean(answers.words),
        hope: clean(answers.hope),
      },
      a: answerNums,
    })
      .then((res) => {
        if (res && res.ok) setSheetStatus("Saved to sheet.");
        else {
          syncedHashRef.current = "";
          setSheetStatus(res?.error || "Could not save to sheet.");
        }
      })
      .catch((err) => {
        syncedHashRef.current = "";
        setSheetStatus(err?.message || "Could not reach the sheet.");
      });
  };

  useEffect(() => {
    if (step === 6 || step === 7) {
      syncToSheet(a, submissionId, createdAt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const go = (nextStep, fromSummary = false) => {
    setStep(nextStep);
    setErrors({});
    setEditingFromSummary(fromSummary && nextStep > 0 && nextStep < 6);
    if (nextStep === 6) {
      setOk(false);
      setCerr("");
      setCst("");
      setEditNotice(editingFromSummary ? "Answers updated and re-saved." : "");
      syncToSheet(a, submissionId, createdAt);
    } else {
      setEditNotice("");
    }
    saveState(a, nextStep, submissionId, createdAt);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      const target =
        nextStep > 6
          ? thRef.current
          : nextStep > 5
            ? dhRef.current
            : nextStep > 0
              ? shRef.current
              : startRef.current;
      target?.focus({ preventScroll: true });
    });
  };

  const updateAnswer = (key, value) => {
    const next = { ...a, [key]: value };
    setA(next);
    if (errors[key]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
    saveState(next, step, submissionId, createdAt);
  };

  const perspective = (i, p, t) => [i, p, t][(a.who || 3) - 1];
  const scaleLegend = {
    s1: `${perspective("I can name", "My child can name", "The student can name")} two or three careers that would suit.`,
    s2: perspective(
      "I know what I am good at, and can give examples.",
      "My child knows their strengths, and can give examples.",
      "The student knows their strengths, and can give examples."
    ),
    s3: "We know what the next step is after the present class or course.",
    s4: "Everyone at home broadly agrees on the direction.",
    s5: "We have spoken at home about what we can spend on education.",
    s6: "This decision is causing worry or arguments at home.",
  };

  const validateStep = () => {
    const keys = STEPS[step - 1][1];
    const miss = keys.filter((k) => k !== "hope" && !clean(String(a[k] || "")));
    if (miss.length) {
      const nextErrors = {};
      miss.forEach((k) => {
        nextErrors[k] = TEXT_FIELDS[k] ? "Please fill this in." : "Please choose one.";
      });
      setErrors(nextErrors);
      requestAnimationFrame(() => {
        const el = document.getElementById(`f-${miss[0]}`);
        el?.scrollIntoView({ block: "center" });
        el?.querySelector("input,textarea")?.focus({ preventScroll: true });
      });
      return false;
    }
    return true;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validateStep()) {
      go(step + 1, editingFromSummary);
    }
  };

  const handleSaveToSummary = () => {
    if (validateStep()) {
      go(6);
    }
  };

  const buildMessage = () =>
    [
      "Hello nPathways, I have finished the Clarity Compass check-in and would like my free first call.",
      `Name: ${clean(a.name)}`,
      `Phone: ${clean(a.phone)}`,
      `City: ${clean(a.city)}`,
      `Main question: ${label("need", a)}`,
      `In my words: ${clean(a.words)}`,
      ...(clean(a.hope) ? [`For the call: ${clean(a.hope)}`] : []),
      `Check-in code: ${encode(a)}`,
    ].join("\n");

  const talkPoints = () => {
    const t = [];
    if (a.s6 > 3)
      t.push("Let each person say what worries them, for two minutes each, without anyone answering back.");
    if (a.s4 < 4)
      t.push("Each of you, write down one thing you agree on and one thing you do not. Bring both to the call.");
    if (a.s2 < 4)
      t.push("List three things the student does well without being pushed. Add an example for each.");
    if (a.s5 < 4 || a.pay === 5)
      t.push("Speak about the amount your family is comfortable spending on education. You need not tell us the figure.");
    if (a.s1 < 4)
      t.push("Name two careers the student is curious about, and one the student would not want.");
    if (a.s3 < 4)
      t.push("Note the next date that matters to you, such as a result, a form or a fee.");
    t.push("Write the one question you want answered by the end of the call.");
    if (t.length < 3) t.unshift("Check whether the student and the parents would describe the plan in the same way.");
    if (t.length < 3) t.unshift("Ask what could make you change the present plan.");
    return [...t.slice(0, -1).slice(0, 2), t[t.length - 1]];
  };

  const agreed = () => {
    if (!ok) {
      setCerr("Please tick the box below before you complete, send or copy.");
      okRef.current?.focus();
      return false;
    }
    setCerr("");
    return true;
  };

  const handleComplete = () => {
    if (!agreed()) return;
    syncToSheet(a, submissionId, createdAt);
    go(7);
  };

  const handleWhatsApp = (e) => {
    if (!agreed()) {
      e.preventDefault();
    } else {
      setCst("WhatsApp should open with your message. Please press send there.");
    }
  };

  const handleCopy = async () => {
    if (!agreed()) return;
    try {
      await navigator.clipboard.writeText(buildMessage());
      setCst("Copied. Paste it in WhatsApp to 70106 68119.");
    } catch {
      setCst("Could not copy. Please select the message above and copy it.");
    }
  };

  const handleClear = () => {
    const freshId = newSubmissionId();
    const freshAt = Date.now();
    setA({});
    setSubmissionId(freshId);
    setCreatedAt(freshAt);
    setSheetStatus("");
    syncedHashRef.current = "";
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setStep(0);
    setErrors({});
    saveState({}, 0, freshId, freshAt);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => startRef.current?.focus({ preventScroll: true }));
  };

  const minor = a.stage < 3;
  const okText =
    (minor
      ? a.who === 1
        ? "My parent or guardian has read these answers and agrees that I may send them. "
        : "I am the student's parent or guardian, or my parent or guardian is here with me, and we agree to send these answers. "
      : "") + "nPathways Global may use them to prepare for our call and to contact us about it.";

  const msg = step > 5 ? buildMessage() : "";
  const waHref = step > 5 ? `https://wa.me/${PHONE}?text=${encodeURIComponent(msg)}` : "#";

  return (
    <div className="cc-checkin">
      <header>
        <img
          src={logo}
          alt="nPathways — Beyond Boundaries. Into Purpose."
          className="brand-logo"
        />
      </header>
      <main>
        {step === 0 && (
          <section id="intro">
            <div>
              <h1>Tell us where you are, before we talk</h1>
              <p>
                Clarity Compass begins with your side of the story. Answer a few questions, and your
                first call with us will start from what matters to you.
              </p>
              <p>
                <b>This check-in and the first call are free.</b> It takes about five minutes. There
                are no right or wrong answers.
              </p>
              <button className="p" id="start" ref={startRef} type="button" onClick={() => go(1)}>
                Start the check-in
              </button>
            </div>
            <svg ref={compassRef} viewBox="0 0 400 400" role="img" aria-label="A compass">
              <circle cx="200" cy="208" r="184" fill="#e5e5e5" />
              <circle cx="200" cy="200" r="184" fill="#111" />
              <circle cx="200" cy="200" r="154" fill="#fff" />
              <g id="ticks" stroke="#111" strokeWidth="4">
                {Array.from({ length: 24 }, (_, i) => (
                  <line
                    key={i}
                    x1="200"
                    y1="50"
                    x2="200"
                    y2={i % 6 ? 58 : 66}
                    transform={`rotate(${i * 15} 200 200)`}
                  />
                ))}
              </g>
              <g
                fontFamily="Lexend,Verdana,sans-serif"
                fontWeight="700"
                fontSize="17"
                fill="#111"
                textAnchor="middle"
              >
                <text x="200" y="88">Purpose</text>
                <text x="200" y="326">Family</text>
                <text x="104" y="206">Skills</text>
                <text x="298" y="206">Timing</text>
              </g>
              <g
                ref={needleRef}
                style={{
                  transform: "rotate(32deg)",
                  transformOrigin: "200px 200px",
                  willChange: "transform",
                }}
              >
                <path d="M200 82 222 200H178Z" fill="#FDBA31" />
                <path d="M200 82 200 200H178Z" fill="#e09a0c" />
                <path d="M200 318 222 200H178Z" fill="#111" />
                <path d="M200 318 200 200H178Z" fill="#444" />
              </g>
              <circle cx="200" cy="200" r="13" fill="#111" />
              <circle cx="200" cy="200" r="5" fill="#fff" />
            </svg>
          </section>
        )}

        {step > 0 && step < 6 && (
          <section id="wiz">
            <p id="count" style={{ margin: 0 }}>{`Step ${step} of 5`}</p>
            <div id="bar">
              <i style={{ width: `${step * 20}%` }} />
            </div>
            <form id="form" noValidate onSubmit={handleSubmit}>
              <h2 tabIndex={-1} id="sh" ref={shRef}>
                {STEPS[step - 1][0]}
              </h2>
              {STEPS[step - 1][1].map((k) => {
                if (TEXT_FIELDS[k]) {
                  const [lbl, hint, max] = TEXT_FIELDS[k];
                  const big = max > 100;
                  return (
                    <div className="f" id={`f-${k}`} key={k}>
                      <label className="lab" htmlFor={k}>
                        {lbl}
                      </label>
                      {errors[k] && <p className="err">{errors[k]}</p>}
                      {hint && <p className="hint">{hint}</p>}
                      {big ? (
                        <textarea
                          id={k}
                          maxLength={max}
                          value={a[k] || ""}
                          onChange={(e) => updateAnswer(k, e.target.value)}
                        />
                      ) : (
                        <input
                          type={k === "phone" ? "tel" : "text"}
                          id={k}
                          maxLength={max}
                          value={a[k] || ""}
                          onChange={(e) => updateAnswer(k, e.target.value)}
                        />
                      )}
                    </div>
                  );
                }

                if (SC.includes(k)) {
                  return (
                    <fieldset id={`f-${k}`} key={k}>
                      <legend>{scaleLegend[k]}</legend>
                      {errors[k] && <p className="err">{errors[k]}</p>}
                      <div className="sc">
                        {[1, 2, 3, 4, 5].map((v) => (
                          <label className="o" key={v}>
                            <input
                              type="radio"
                              id={`${k}-${v}`}
                              name={k}
                              value={v}
                              checked={a[k] === v}
                              onChange={() => updateAnswer(k, v)}
                            />
                            <span>{v}</span>
                          </label>
                        ))}
                      </div>
                      <div className="ends">
                        <span>1: Not true</span>
                        <span>5: Very true</span>
                      </div>
                    </fieldset>
                  );
                }

                return (
                  <fieldset id={`f-${k}`} key={k}>
                    <legend>{Q[k][0]}</legend>
                    {errors[k] && <p className="err">{errors[k]}</p>}
                    {Q[k][1].map((t, i) => {
                      const v = i + 1;
                      return (
                        <label className="o" key={v}>
                          <input
                            type="radio"
                            id={`${k}-${v}`}
                            name={k}
                            value={v}
                            checked={a[k] === v}
                            onChange={() => updateAnswer(k, v)}
                          />
                          <span>{t}</span>
                        </label>
                      );
                    })}
                  </fieldset>
                );
              })}
              <div className="nav">
                <button
                  className="s"
                  type="button"
                  id="back"
                  onClick={() => go(editingFromSummary ? 6 : step - 1, editingFromSummary)}
                >
                  {editingFromSummary ? "Cancel" : "Back"}
                </button>
                {editingFromSummary && step < 5 && (
                  <button className="s" type="button" onClick={handleSaveToSummary}>
                    Save &amp; back to summary
                  </button>
                )}
                <button className="p" type="submit">
                  {step < 5 ? "Next" : editingFromSummary ? "Save & see summary" : "See my summary"}
                </button>
              </div>
            </form>
          </section>
        )}

        {step === 6 && (
          <section id="done">
            <div className="done-head done-reveal">
              <svg
                className="done-badge"
                viewBox="0 0 44 44"
                role="presentation"
                aria-hidden="true"
              >
                <circle cx="22" cy="22" r="21" fill="#111" />
                <path
                  className="done-check"
                  d="M13 22.5 19.5 29 31.5 16"
                  fill="none"
                  stroke="#FDBA31"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <h2 tabIndex={-1} id="dh" ref={dhRef}>
                This is what we heard
              </h2>
            </div>
            {(editNotice || sheetStatus) && (
              <p role="status" style={{ fontWeight: 600, margin: "0 0 12px" }}>
                {[editNotice, sheetStatus].filter(Boolean).join(" ")}
              </p>
            )}
            <div id="heard" className="done-reveal">
              <p>
                <b>{`${clean(a.name)}, your main question is:`}</b> {label("need", a)}.
              </p>
              <p>
                <b>In your words:</b> {clean(a.words)}
              </p>
              <p>
                <b>Why now:</b> {label("why", a)}. <b>Time to decide:</b> {label("when", a)}.
              </p>
              <p>
                <b>Final decision:</b> {label("decide", a)}. <b>What would help most:</b>{" "}
                {label("want", a)}.
              </p>
            </div>
            <div className="edit-bar done-reveal">
              <span style={{ fontSize: 15, fontWeight: 600 }}>Edit a response:</span>
              {STEPS.map(([title], idx) => (
                <button
                  key={idx}
                  type="button"
                  className="s edit-step"
                  onClick={() => go(idx + 1, true)}
                >
                  {`${idx + 1}. ${title}`}
                </button>
              ))}
            </div>
            <div className="done-reveal-2">
              <h2>Before we speak, talk about this at home</h2>
              <ol id="talk">
                {talkPoints().map((x, idx) => (
                  <li key={idx}>{x}</li>
                ))}
              </ol>
            </div>
            <div className="done-reveal-3">
              <h2>Send this to us</h2>
              <p>
                This is the message we will receive. The code at the end holds the options you
                selected, so that you need not repeat them.
              </p>
              <pre id="msg">{msg}</pre>
              <p className="err" id="cerr" role="alert">
                {cerr}
              </p>
              <label className="c">
                <input
                  type="checkbox"
                  id="ok"
                  ref={okRef}
                  checked={ok}
                  onChange={(e) => {
                    setOk(e.target.checked);
                    setCerr("");
                  }}
                />
                <span id="oktext">{okText}</span>
              </label>
              <div className="nav">
                <button className="s" id="back2" type="button" onClick={() => go(5, true)}>
                  Back
                </button>
                <a
                  className="cta p"
                  id="wa"
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleWhatsApp}
                >
                  Book my free call on WhatsApp
                </a>
                <button className="s" id="copy" type="button" onClick={handleCopy}>
                  Copy the message
                </button>
              </div>
              <p id="cst" role="status">
                {cst}
              </p>
              <p>WhatsApp not opening? Copy the message and send it to 70106 68119.</p>
              <div className="nav nav-center">
                <button className="p" id="complete" type="button" onClick={handleComplete}>
                  Complete
                </button>
              </div>
            </div>
          </section>
        )}

        {step === 7 && (
          <section id="done">
            <div className="done-head done-reveal">
              <svg
                className="done-badge"
                viewBox="0 0 44 44"
                role="presentation"
                aria-hidden="true"
              >
                <circle cx="22" cy="22" r="21" fill="#111" />
                <path
                  className="done-check"
                  d="M13 22.5 19.5 29 31.5 16"
                  fill="none"
                  stroke="#FDBA31"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <h2 tabIndex={-1} id="th" ref={thRef}>
                {clean(a.name) ? `Thank you, ${clean(a.name)}` : "Thank you"}
              </h2>
            </div>
            <div id="heard" className="done-reveal-2">
              <p>
                <b>Your Clarity Compass check-in is complete.</b>
              </p>
              <p>
                We have saved your responses. Our team will review them and reach out to you for
                your first call.
              </p>
              {sheetStatus && (
                <p role="status" style={{ fontWeight: 600 }}>
                  {sheetStatus}
                </p>
              )}
            </div>
            <div className="nav-equal done-reveal-3">
              <a
                className="cta p"
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                Message on WhatsApp
              </a>
              <button className="s" type="button" onClick={() => go(6)}>
                Edit my summary
              </button>
              <button className="s" id="clear" type="button" onClick={handleClear}>
                Clear my answers
              </button>
            </div>
          </section>
        )}
      </main>
      <footer>
        Your answers stay on this device until you send them to us. To see, correct or delete what
        you have sent, write to talktous@npathways.world.
      </footer>
    </div>
  );
}
