import { useEffect, useMemo, useRef, useState } from "react";
import { CALL, KEYS, OFFERS, Q, clean, encode, judge } from "../shared/compass";
import { runGas } from "../services/gasApi";
import logo from "../assets/logo.png";
import "./CheckIn.css";

const CONFIG = {
  WHATSAPP: "917010668119",
  SHOWN_NUMBER: "70106 68119",
  PRIVACY_URL: "",
};

const STORAGE_KEY = "cc-checkin-v2";
const SKIP = ["pay", "open"];
const DIR = ["Purpose", "Skills", "Family", "Timing"];

const SCREENS = [
  [-1, ["who"]],
  [-1, ["stage"]],
  [0, ["need"]],
  [0, ["why"]],
  [0, ["want"]],
  [0, ["words"]],
  [1, ["s1", "s2", "s3"], "How clear is the student today?"],
  [2, ["s4", "s5", "s6"], "How do things stand at home?"],
  [2, ["decide"]],
  [2, ["join"]],
  [2, ["pay"]],
  [3, ["when"]],
  [3, ["tried"]],
  [3, ["open"]],
];
const END = SCREENS.length;
const BOOK = END;
const REPORT = END + 1;
const DONE = END + 2;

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
          i: Math.min(Math.max(+parsed.i || 0, 0), DONE),
          id: parsed.id || newSubmissionId(),
          at: parsed.at || Date.now(),
          submitted: Boolean(parsed.submitted),
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { a: {}, i: 0, id: newSubmissionId(), at: Date.now(), submitted: false };
}

function saveState(a, i, id, at, submitted) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ a, i, id, at, submitted }));
  } catch {
    // ignore storage errors
  }
}

export default function CheckIn() {
  const initial = useRef(loadSaved());
  const [a, setA] = useState(initial.current.a);
  const [i, setI] = useState(initial.current.i);
  const [back, setBack] = useState(false);
  const [submissionId, setSubmissionId] = useState(initial.current.id);
  const [createdAt, setCreatedAt] = useState(initial.current.at);
  const [submitted, setSubmitted] = useState(initial.current.submitted);
  const [er, setEr] = useState("");
  const [ok, setOk] = useState(false);
  const [invalidField, setInvalidField] = useState("");
  const [after, setAfter] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const hdRef = useRef(null);
  const dialRef = useRef(null);
  const needleRef = useRef(null);
  const timerRef = useRef(0);
  const syncTimerRef = useRef(0);
  const tapRef = useRef(0);
  const syncedHashRef = useRef("");

  const src = useMemo(() => {
    const raw = new URLSearchParams(window.location.search).get("utm_source") || "";
    return clean(raw.replace(/[^\w .-]/g, "")).slice(0, 40);
  }, []);

  useEffect(() => {
    document.title = "Clarity Compass check-in, reworked";
    return () => {
      clearTimeout(timerRef.current);
      clearTimeout(syncTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (i !== 0) return;
    const svg = dialRef.current;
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
  }, [i]);

  const W = (x, y, z) => [x, y, z][(a.who || 3) - 1];
  const say = (k) =>
    ({
      s1: `${W("I can name", "My child can name", "The student can name")} two or three careers that would suit.`,
      s2: W(
        "I know what I am good at, and can give examples.",
        "My child knows their strengths, and can give examples.",
        "The student knows their strengths, and can give examples."
      ),
      s3: "We know what the next step is after the present class or course.",
      s4: "Everyone at home broadly agrees on the direction.",
      s5: "We have spoken at home about what we can spend on education.",
      s6: "This decision is causing worry or arguments at home.",
    })[k];

  const lab = (k, ans = a) =>
    ans[k] ? (Q[k][1] ? Q[k][1][ans[k] - 1] : `${ans[k]} of 5`) : "To discuss on the call";

  const school = (ans = a) => ans.stage < 3;
  const alone = (ans = a) => school(ans) && ans.who === 1;

  const normalizePhone = (ans = a) => {
    let d = String(ans.phone || "")
      .replace(/\D/g, "")
      .replace(/^0+/, "");
    if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
    return /^[6-9]\d{9}$/.test(d) ? d : "";
  };

  const talk = (ans = a) => {
    const t = [];
    if (ans.s6 > 3)
      t.push("Let each person say what worries them, for two minutes each, without anyone answering back.");
    if (ans.s4 < 4)
      t.push("Each of you, write down one thing you agree on and one thing you do not. Bring both to the call.");
    if (ans.s2 < 4)
      t.push("List three things the student does well without being pushed. Add an example for each.");
    if (ans.s5 < 4 || ans.pay === 5)
      t.push("Speak about the amount your family is comfortable spending on education. You need not tell us the figure.");
    if (ans.s1 < 4)
      t.push("Name two careers the student is curious about, and one the student would not want.");
    if (ans.s3 < 4)
      t.push("Note the next date that matters to you, such as a result, a form or a fee.");
    t.push(
      "Check whether the student and the parents would describe the plan in the same way.",
      "Ask what could make you change the present plan."
    );
    return [t[0], t[1], "Write the one question you want answered by the end of the call."];
  };

  const begin = (ans = a) => {
    const L = {
      s1: "which careers would suit the student",
      s2: "what the student is good at",
      s3: "what the next step should be",
      s4: "agreeing on a direction at home",
      s5: "what the family can spend on education",
      s6: "the worry this decision is causing at home",
    };
    const r = Object.keys(L)
      .map((k) => [k, k === "s6" ? 6 - ans[k] : ans[k]])
      .sort((x, y) => x[1] - y[1]);
    return r[0][1] > 3
      ? [
          "You are clearer than you may think.",
          "You rated everything as fairly clear. We would use the call to test the plan and look for gaps.",
        ]
      : [
          "Here is where we would start.",
          `Of the six statements you rated, the one that needs most attention is ${L[r[0][0]]}. We would begin the call there.`,
        ];
  };

  const syncToSheet = (answers = a) => {
    if (!import.meta.env.VITE_GAS_API_URL) return;
    const p = normalizePhone(answers) || clean(answers.phone);
    const payloadHash = `${submissionId}:${encode(answers)}:${clean(answers.name)}:${p}:${clean(answers.city)}:${clean(answers.words)}:${clean(answers.hope)}`;
    if (syncedHashRef.current === payloadHash) return;
    syncedHashRef.current = payloadHash;
    const answerNums = {};
    KEYS.forEach((k) => {
      if (answers[k]) answerNums[k] = answers[k];
    });
    const b = begin(answers);
    const j = judge(answers);
    const report = {
      start: `${b[0]} ${b[1]}`,
      talk: talk(answers).join(" | "),
      offer: j.offer == null ? "" : OFFERS[j.offer],
      ready: j.ready == null ? "" : `${CALL[j.ready]} (${j.pts}/11)`,
      flags: j.f.join(" | "),
    };
    runGas("submitCheckIn", {
      id: submissionId,
      at: createdAt,
      t: {
        name: clean(answers.name),
        phone: p,
        city: clean(answers.city),
        words: clean(answers.words),
        hope: clean(answers.hope),
      },
      a: answerNums,
      report,
    }).catch(() => {
      syncedHashRef.current = "";
    });
  };

  const isLastInDir = (idx = i) => {
    const curDir = SCREENS[idx][0];
    if (curDir < 0) return false;
    return !SCREENS[idx + 1] || SCREENS[idx + 1][0] !== curDir;
  };
  const fwd = (idx = i, isBack = back) => (isBack && isLastInDir(idx) ? REPORT : idx + 1);

  const go = (n, nextBack = back, nextAnswers = a, nextSubmitted = submitted) => {
    clearTimeout(timerRef.current);
    const resolvedBack = n >= END ? false : nextBack;
    setI(n);
    setBack(resolvedBack);
    setEr("");
    setInvalidField("");
    if (n >= END) {
      setAfter(null);
    }
    if ((n === REPORT || n === DONE) && nextSubmitted) {
      syncToSheet(nextAnswers);
    }
    saveState(nextAnswers, n, submissionId, createdAt, nextSubmitted);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => hdRef.current?.focus({ preventScroll: true }));
  };

  const validateAndNext = (ans = a) => {
    clearTimeout(timerRef.current);
    const ks = SCREENS[i][1];
    const m = ks.find((k) => (k === "words" ? !clean(ans.words) : !ans[k]));
    if (m) {
      setEr(
        m === "words"
          ? 'Please write a line, or choose “Discuss this on the call”.'
          : ks.length > 1
            ? "Please choose a number for each statement."
            : "Please choose one."
      );
      const target = document.querySelector(`[name="${m}"]`) || document.getElementById(m);
      target?.focus();
      return;
    }
    go(fwd(), back, ans);
  };

  const updateAnswer = (key, value, autoAdvance = false) => {
    const nextAnswers = { ...a, [key]: value };
    setA(nextAnswers);
    setEr("");
    setInvalidField("");
    saveState(nextAnswers, i, submissionId, createdAt, submitted);

    if (submitted && i >= END) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        if (clean(nextAnswers.name) && normalizePhone(nextAnswers) && clean(nextAnswers.city)) {
          syncToSheet(nextAnswers);
        }
      }, 600);
    }

    if (autoAdvance && Date.now() - tapRef.current < 900) {
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => validateAndNext(nextAnswers), 280);
    }
  };

  const handleSkip = () => {
    const ks = SCREENS[i][1];
    const nextAnswers = { ...a };
    ks.forEach((k) => {
      delete nextAnswers[k];
    });
    setA(nextAnswers);
    go(fwd(), back, nextAnswers);
  };

  const buildMessage = () =>
    [
      "Hello nPathways, I have finished the Clarity Compass check-in and would like my free first call.",
      `Name: ${clean(a.name)}`,
      `Phone: ${normalizePhone() || clean(a.phone)}${alone() ? " (parent or guardian)" : ""}`,
      `City: ${clean(a.city)}`,
      `Main question: ${lab("need")}`,
      `In my words: ${clean(a.words) || "To discuss on the call"}`,
      ...(clean(a.hope) ? [`For the call: ${clean(a.hope)}`] : []),
      ...(src ? [`Came from: ${src}`] : []),
      `Check-in code: ${encode(a)}`,
    ].join("\n");

  const good = () => {
    const bad = [
      ["name", clean(a.name), "Please tell us your name."],
      [
        "phone",
        normalizePhone(),
        "Please enter a 10-digit mobile number that starts with 6, 7, 8 or 9.",
      ],
      ["city", clean(a.city), "Please tell us your town or city."],
      ["ok", ok, "Please tick the box to agree before you send."],
    ].find((x) => !x[1]);
    if (!bad) {
      setEr("");
      setInvalidField("");
      return true;
    }
    setEr(bad[2]);
    if (bad[0] !== "ok") setInvalidField(bad[0]);
    document.getElementById(bad[0])?.focus();
    return false;
  };

  const handleBookNext = () => {
    if (!good()) return;
    setSubmitted(true);
    syncToSheet(a);
    go(REPORT, false, a, true);
  };

  const handleComplete = () => {
    setSubmitted(true);
    syncToSheet(a);
    go(DONE, false, a, true);
  };

  const handleWhatsAppClick = (e) => {
    if (!good()) {
      e.preventDefault();
      return;
    }
    setSubmitted(true);
    saveState(a, i, submissionId, createdAt, true);
    syncToSheet(a);
    setAfter({
      h: "One step left: press send in WhatsApp",
      p: `We receive your message only after you press send. If WhatsApp did not open, copy the message and send it to ${CONFIG.SHOWN_NUMBER}.`,
    });
  };

  const handleCopy = async () => {
    if (!good()) return;
    setSubmitted(true);
    saveState(a, i, submissionId, createdAt, true);
    syncToSheet(a);
    try {
      await navigator.clipboard.writeText(buildMessage());
      setAfter({
        h: "Message copied",
        p: `Paste it in WhatsApp to ${CONFIG.SHOWN_NUMBER}.`,
      });
    } catch {
      setDetailsOpen(true);
      setAfter({
        h: "Could not copy",
        p: "Please select the message above and copy it.",
      });
    }
  };

  const handleClear = () => {
    const freshId = newSubmissionId();
    const freshAt = Date.now();
    setA({});
    setSubmissionId(freshId);
    setCreatedAt(freshAt);
    setSubmitted(false);
    syncedHashRef.current = "";
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setI(0);
    setBack(false);
    setEr("");
    setInvalidField("");
    setAfter(null);
    setOk(false);
    saveState({}, 0, freshId, freshAt, false);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => hdRef.current?.focus({ preventScroll: true }));
  };

  const d = i >= END ? 4 : SCREENS[i][0];
  const modeClass = i ? (i >= DONE ? "complete" : i < END ? "q" : "end") : "intro";
  const sameDir = SCREENS.filter((s) => s[0] === d);
  const dirStep = SCREENS.slice(0, i + 1).filter((s) => s[0] === d).length;

  const renderOpts = (k) => (
    <div className="os">
      {Q[k][1].map((t, n) => {
        const val = n + 1;
        return (
          <label className="o" key={val}>
            <input
              type="radio"
              name={k}
              id={`${k}-${val}`}
              value={val}
              checked={a[k] === val}
              onChange={() => updateAnswer(k, val, SCREENS[i][1].length === 1)}
            />
            <span>{t}</span>
          </label>
        );
      })}
    </div>
  );

  const renderBook = () => {
    const msg = buildMessage();
    const waHref = `https://wa.me/${CONFIG.WHATSAPP}?text=${encodeURIComponent(msg)}`;
    return (
      <form
        id="book"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          handleBookNext();
        }}
      >
        <svg id="stamp" viewBox="0 0 92 84" aria-hidden="true">
          <rect
            x="3"
            y="3"
            width="86"
            height="78"
            fill="#fdba31"
            stroke="#141416"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
          <g fill="none" stroke="#141416" strokeWidth="2.5" strokeLinejoin="round">
            <circle cx="46" cy="42" r="25" fill="#fff" />
            <path d="M46 24 52 42H40Z" fill="#141416" />
            <path d="M46 60 52 42H40Z" />
          </g>
        </svg>
        <h2 id="hd" tabIndex={-1} ref={hdRef}>
          Book your free first call
        </h2>
        <p style={{ clear: "both" }}>
          Share your contact details to view your Clarity Compass report and book your call.
        </p>
        <p className="hand">Dear nPathways mentor,</p>

        <div className="f">
          <label className="lab" htmlFor="name">
            What should we call you?
          </label>
          <p className="s">First name is enough.</p>
          <input
            type="text"
            id="name"
            maxLength={40}
            autoComplete="given-name"
            aria-invalid={invalidField === "name" ? "true" : undefined}
            value={a.name || ""}
            onChange={(e) => updateAnswer("name", e.target.value)}
          />
        </div>

        <div className="f">
          <label className="lab" htmlFor="phone">
            {alone() ? "Your parent or guardian's WhatsApp number" : "Your WhatsApp number"}
          </label>
          <p className="s">
            {alone() ? "As you are in school, we speak to a parent or guardian first. " : ""}
            10-digit Indian mobile number.
          </p>
          <input
            type="tel"
            id="phone"
            maxLength={18}
            inputMode="tel"
            autoComplete={alone() ? "off" : "tel-national"}
            aria-invalid={invalidField === "phone" ? "true" : undefined}
            value={a.phone || ""}
            onChange={(e) => updateAnswer("phone", e.target.value)}
          />
        </div>

        <div className="f">
          <label className="lab" htmlFor="city">
            Which town or city are you in?
          </label>
          <input
            type="text"
            id="city"
            maxLength={40}
            autoComplete="address-level2"
            aria-invalid={invalidField === "city" ? "true" : undefined}
            value={a.city || ""}
            onChange={(e) => updateAnswer("city", e.target.value)}
          />
        </div>

        <label className="c">
          <input
            type="checkbox"
            id="ok"
            checked={ok}
            onChange={(e) => {
              setOk(e.target.checked);
              setEr("");
              if (e.target.checked && clean(a.name) && normalizePhone() && clean(a.city)) {
                syncToSheet(a);
              }
            }}
          />
          <span>
            {school()
              ? alone()
                ? "My parent or guardian has read these answers and agrees that I may send them."
                : "I am the student's parent or guardian, or my parent or guardian is here with me, and we agree to send these answers."
              : "I am 18 or older, or my parent or guardian agrees that I may send these answers."}{" "}
            nPathways Global may use them to prepare for our call and to contact us about it.
            {CONFIG.PRIVACY_URL && (
              <>
                {" "}
                <a href={CONFIG.PRIVACY_URL} target="_blank" rel="noopener noreferrer">
                  Read the privacy policy
                </a>
                .
              </>
            )}
          </span>
        </label>

        <details open={detailsOpen} onToggle={(e) => setDetailsOpen(e.currentTarget.open)}>
          <summary>See the message we will receive</summary>
          <p className="s">
            The code at the end holds the options you chose, so you need not repeat them.
          </p>
          <pre id="msg">{msg}</pre>
        </details>

        <p className="err" id="er" role="alert">
          {er}
        </p>

        <div className="nav">
          <button type="button" id="bk" onClick={() => go(END - 1)}>
            Back
          </button>
          <button type="submit" className="btn pri" id="continue">
            Continue
          </button>
        </div>

        {after && (
          <div id="after" role="status">
            <h3>{after.h}</h3>
            <p style={{ margin: 0 }}>{after.p}</p>
          </div>
        )}

        <div className="nav" style={{ marginTop: 18 }}>
          <a
            className="btn"
            id="wa"
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleWhatsAppClick}
          >
            Book on WhatsApp
          </a>
        </div>

        <p style={{ margin: "12px 0 0" }}>
          WhatsApp not opening?{" "}
          <button type="button" className="lnk" id="cp" onClick={handleCopy}>
            Copy the message
          </button>{" "}
          and send it to <span style={{ whiteSpace: "nowrap" }}>{CONFIG.SHOWN_NUMBER}</span>.
        </p>
      </form>
    );
  };

  const renderReport = () => {
    const b = begin();
    const row = (k, lbl) => (
      <span style={{ display: "contents" }} key={k}>
        <dt>{lbl}</dt>
        <dd>{lab(k)}</dd>
      </span>
    );
    const leg = (n, at, body) => (
      <section className="leg" key={n}>
        <div>
          <h3>{DIR[n]}</h3>
          <button
            type="button"
            className="lnk"
            aria-label={`Change ${DIR[n]} answers`}
            onClick={() => go(at, true)}
          >
            Change
          </button>
        </div>
        <dl>{body}</dl>
      </section>
    );

    return (
      <>
        <h2 id="hd" tabIndex={-1} ref={hdRef}>
          This is what we heard
        </h2>
        <div id="start">
          {clean(a.words) && (
            <div>
              <b>You said</b>
              <p className="hand">{`“${clean(a.words)}”`}</p>
            </div>
          )}
          <div className="us">
            <b>nPathways</b>
            <p className="hand">{b[0]}</p>
            <p>{b[1]}</p>
          </div>
        </div>

        {leg(
          0,
          2,
          <>
            {row("need", "Main question")}
            {row("why", "Why now")}
            {row("want", "What would help most")}
            <dt>In your words</dt>
            <dd>{clean(a.words) || "To discuss on the call"}</dd>
          </>
        )}
        {leg(1, 6, ["s1", "s2", "s3"].map((k) => row(k, Q[k][0])))}
        {leg(
          2,
          7,
          <>
            {["s4", "s5", "s6"].map((k) => row(k, Q[k][0]))}
            {row("decide", "Final decision")}
            {row("join", "On the first call")}
            {row("pay", "Who would pay for paid guidance")}
          </>
        )}
        {leg(
          3,
          11,
          <>
            {row("when", "Time to decide")}
            {row("tried", "Tried so far")}
            {row("open", "About a paid assessment")}
          </>
        )}

        <section className="leg">
          <h3>Before we speak, talk about this at home</h3>
          <ol id="talk">
            {talk().map((x, idx) => (
              <li key={idx}>{x}</li>
            ))}
          </ol>
        </section>

        <div className="nav">
          <button type="button" id="bk" onClick={() => go(BOOK)}>
            Back
          </button>
          <button type="button" className="btn pri" id="complete" onClick={handleComplete}>
            Complete
          </button>
        </div>
      </>
    );
  };

  const renderQuestion = () => {
    const [, ks, t] = SCREENS[i];
    const k = ks[0];
    return (
      <>
        {i > 0 && (
          <>
            <p id="count">
              <span className="tag">{`Question ${i + 1} of ${END}`}</span>
            </p>
            <div id="bar">
              <i style={{ width: `${((i + 1) / END) * 100}%` }} />
            </div>
          </>
        )}

        {i === 0 ? (
          <div id="intro">
            <h1 id="hd" tabIndex={-1} ref={hdRef}>
              Tell us <mark>where you are</mark>, before we talk
            </h1>
            <p>
              Clarity Compass is how nPathways Global helps students and parents choose a stream, a
              course or a career. It begins with your side of the story.
            </p>
            <p>
              <b>This check-in and the first call are free.</b> It takes about five minutes. There
              are no right or wrong answers.
            </p>
            <form
              id="form"
              noValidate
              onPointerDown={() => {
                tapRef.current = Date.now();
              }}
              onSubmit={(e) => {
                e.preventDefault();
                validateAndNext();
              }}
            >
              <fieldset>
                <legend>
                  <h3 className="ask">{Q.who[0]}</h3>
                </legend>
                {renderOpts("who")}
              </fieldset>
              <p className="err" id="er" role="alert">
                {er}
              </p>
              <div className="nav" style={{ marginTop: 0 }}>
                {back && (
                  <button type="button" onClick={() => go(REPORT)}>
                    Back to report
                  </button>
                )}
                <button className="pri" type="submit">
                  {back ? "Next" : "Start the check-in"}
                </button>
              </div>
            </form>
            <ol className="steps">
              <li>
                <b>You answer</b>
                <span className="s">One question at a time. You can go back.</span>
              </li>
              <li>
                <b>You see a summary</b>
                <span className="s">With three things to talk about at home.</span>
              </li>
              <li>
                <b>We speak</b>
                <span className="s">Your first call starts from your answers.</span>
              </li>
            </ol>
          </div>
        ) : (
          <form
            id="form"
            noValidate
            onPointerDown={() => {
              tapRef.current = Date.now();
            }}
            onSubmit={(e) => {
              e.preventDefault();
              validateAndNext();
            }}
          >
            {k === "words" ? (
              <>
                <h2 id="hd" tabIndex={-1} ref={hdRef} style={{ marginBottom: 22 }}>
                  What is on your mind?
                </h2>
                <div className="f">
                  <label className="lab" htmlFor="words">
                    In your own words, what is worrying or confusing you most?
                  </label>
                  <p className="s">A line or two is enough. Write it the way you would say it.</p>
                  <textarea
                    id="words"
                    maxLength={400}
                    value={a.words || ""}
                    onChange={(e) => updateAnswer("words", e.target.value)}
                  />
                </div>
                <div className="f">
                  <label className="lab" htmlFor="hope">
                    What would make the first call worth your time?
                  </label>
                  <p className="s">You may leave this blank.</p>
                  <textarea
                    id="hope"
                    maxLength={300}
                    value={a.hope || ""}
                    onChange={(e) => updateAnswer("hope", e.target.value)}
                  />
                </div>
              </>
            ) : ks.length > 1 ? (
              <>
                <h2 id="hd" tabIndex={-1} ref={hdRef}>
                  {t}
                </h2>
                {ks.map((s) => (
                  <fieldset className="st" key={s}>
                    <legend>{say(s)}</legend>
                    <div className="sc">
                      {[1, 2, 3, 4, 5].map((v) => (
                        <label key={v}>
                          <input
                            type="radio"
                            name={s}
                            id={`${s}-${v}`}
                            value={v}
                            checked={a[s] === v}
                            onChange={() => updateAnswer(s, v)}
                          />
                          <span>{v}</span>
                        </label>
                      ))}
                    </div>
                    <div className="ends s">
                      <span>1: Not true</span>
                      <span>5: Very true</span>
                    </div>
                  </fieldset>
                ))}
              </>
            ) : (
              <fieldset>
                <legend>
                  <h2 id="hd" tabIndex={-1} ref={hdRef}>
                    {Q[k][0]}
                  </h2>
                </legend>
                {renderOpts(k)}
              </fieldset>
            )}

            <div className="form-foot">
              <p className="err" id="er" role="alert">
                {er}
              </p>
              <div className="nav">
                <button type="button" id="bk" onClick={() => go(i - 1)}>
                  Back
                </button>
                {back && !isLastInDir() && (
                  <button type="button" onClick={() => go(REPORT)}>
                    Back to report
                  </button>
                )}
                <button className="pri" type="submit">
                  {back && isLastInDir()
                    ? "Back to report"
                    : i === END - 1
                      ? "Next"
                      : "Next"}
                </button>
                {(SKIP.includes(k) || k === "words") && (
                  <button type="button" className="lnk" id="sk" onClick={handleSkip}>
                    Discuss this on the call
                  </button>
                )}
              </div>
            </div>
          </form>
        )}
      </>
    );
  };

  const renderComplete = () => {
    const msg = buildMessage();
    const waHref = `https://wa.me/${CONFIG.WHATSAPP}?text=${encodeURIComponent(msg)}`;
    return (
      <div>
        <div className="done-head done-reveal">
          <svg
            className="done-badge"
            viewBox="0 0 44 44"
            role="presentation"
            aria-hidden="true"
          >
            <circle cx="22" cy="22" r="21" fill="#141416" />
            <path
              className="done-check"
              d="M13 22.5 19.5 29 31.5 16"
              fill="none"
              stroke="#fdba31"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <h2 id="hd" tabIndex={-1} ref={hdRef}>
            {clean(a.name) ? `Thank you, ${clean(a.name)}` : "Thank you"}
          </h2>
        </div>

        <div className="done-card done-reveal-2">
          <p style={{ fontWeight: 700, marginBottom: 8 }}>
            Your Clarity Compass check-in is complete.
          </p>
          <p style={{ margin: 0 }}>
            We have saved your responses. Our team will review them and reach out to you for your
            first call.
          </p>
        </div>

        <div className="nav-equal done-reveal-3">
          <a className="btn pri" href={waHref} target="_blank" rel="noopener noreferrer">
            Book a call on WhatsApp
          </a>
          <button type="button" onClick={() => go(REPORT)}>
            Back to edit
          </button>
          <button type="button" id="cl" onClick={handleClear}>
            Clear my answers
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className={`cc-checkin ${modeClass}`}>
      {i > 0 && i < END ? (
        <div className="w" style={{ paddingBlock: "16px 0" }}>
          <img
            src={logo}
            width={150}
            height={62}
            style={{ display: "block", width: 150, height: "auto" }}
            alt="nPathways: Beyond Borders, Into Purpose!"
          />
        </div>
      ) : (
        <header className="w">
          <div className="in">
            <img
              src={logo}
              width={356}
              height={148}
              alt="nPathways: Beyond Borders, Into Purpose!"
            />
            <span className="tag">Clarity Compass</span>
          </div>
        </header>
      )}

      <main className="w">
        <div id="stage">
          {i >= DONE
            ? renderComplete()
            : i === REPORT
              ? renderReport()
              : i === BOOK
                ? renderBook()
                : renderQuestion()}
        </div>
        {i < DONE && (
          <aside id="side">
          <svg
            ref={dialRef}
            id="dial"
            viewBox="0 0 400 400"
            role="img"
            aria-label="A compass marked Purpose, Skills, Family and Timing"
          >
            <circle cx="205" cy="206" r="186" fill="#141416" />
            <circle cx="200" cy="200" r="186" fill="#fff" stroke="#141416" strokeWidth="4" />
            <g id="qs">
              {[0, 1, 2, 3].map((n) => (
                <path
                  key={n}
                  className={`q ${d > n ? "ok" : d === n ? "now" : ""}`}
                  d="M200 200V36A164 164 0 0 1 364 200Z"
                  transform={`rotate(${n * 90 - 45} 200 200)`}
                />
              ))}
            </g>
            <circle cx="200" cy="200" r="164" fill="none" stroke="#141416" strokeWidth="2.5" />
            <path
              d="M200 36V364M36 200H364"
              stroke="#141416"
              strokeWidth="1.5"
              strokeDasharray="4 6"
            />
            <g id="ticks" stroke="#141416" strokeWidth="2.5">
              {Array.from({ length: 24 }, (_, n) => (
                <line
                  key={n}
                  x1="200"
                  y1="20"
                  x2="200"
                  y2={n % 6 ? 28 : 33}
                  transform={`rotate(${n * 15} 200 200)`}
                />
              ))}
            </g>
            <g
              fontFamily="Lexend,Verdana,sans-serif"
              fontWeight="700"
              fontSize="18"
              fill="#141416"
              textAnchor="middle"
            >
              <g fill="#fff" stroke="#141416" strokeWidth="2">
                <rect x="150" y="68" width="100" height="32" rx="8" />
                <rect x="268" y="184" width="76" height="32" rx="8" />
                <rect x="156" y="300" width="88" height="32" rx="8" />
                <rect x="54" y="184" width="82" height="32" rx="8" />
              </g>
              <text x="200" y="90">
                Purpose
              </text>
              <text x="306" y="206">
                Skills
              </text>
              <text x="200" y="322">
                Family
              </text>
              <text x="95" y="206">
                Timing
              </text>
            </g>
            <g
              ref={needleRef}
              className="nd"
              id="nd"
              stroke="#141416"
              strokeWidth="3"
              strokeLinejoin="round"
              style={{
                transform: `rotate(${d < 0 ? 32 : Math.min(d, 4) * 90}deg)`,
                transition: i === 0 ? "none" : undefined,
                willChange: i === 0 ? "transform" : undefined,
              }}
            >
              <path d="M200 139 218 200H182Z" fill="#141416" />
              <path d="M200 261 218 200H182Z" fill="#fff" />
            </g>
            <circle cx="200" cy="200" r="12" fill="#fff" stroke="#141416" strokeWidth="3" />
            <circle cx="200" cy="200" r="4" fill="#141416" />
          </svg>

          <svg
            id="doo"
            viewBox="0 0 430 120"
            aria-hidden="true"
            fill="none"
            stroke="#141416"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M22 40 70 24 44 66 38 48Z M38 48 70 24" />
            <path d="M38 70C30 92 60 104 62 86S36 78 26 108" strokeDasharray="5 6" />
            <path d="M118 52 158 36 198 52 158 68Z M134 60V80C146 90 170 90 182 80V60 M198 52V76" />
            <circle cx="198" cy="80" r="3" fill="#141416" />
            <path d="M246 44C262 36 276 38 286 48 296 38 312 36 326 44V84C312 78 296 80 286 90 276 80 260 78 246 84Z M286 48V90 M256 56 274 54 M256 66 274 64 M298 54 316 56 M298 64 316 66" />
            <path d="M382 28A20 20 0 0 0 370 64V74H394V64A20 20 0 0 0 382 28Z M373 82H391 M376 90H388 M382 10V18 M352 26 358 31 M412 26 406 31" />
            <path
              d="M96 20 99 28 107 31 99 34 96 42 93 34 85 31 93 28Z M226 84 228 90 234 92 228 94 226 100 224 94 218 92 224 90Z M340 16 342 22 348 24 342 26 340 32 338 26 332 24 338 22Z"
              fill="#141416"
              stroke="none"
            />
          </svg>

          <p id="where" className="s">
            {d < 0 ? (
              "Four directions: purpose, skills, family and timing."
            ) : d > 3 ? (
              "All four directions covered."
            ) : (
              <>
                <b style={{ color: "var(--g)" }}>{DIR[d]}</b>
                {sameDir.length > 1 && (
                  <>
                    <br />
                    {`${dirStep} of ${sameDir.length}`}
                  </>
                )}
              </>
            )}
          </p>
        </aside>
        )}
      </main>

      {!(i > 0 && i < END) && (
        <footer className="w">
          <p>
            Your answers stay on this device until you send them to us. To see, correct or delete
            what you have sent, write to talktous@npathways.world.
            {CONFIG.PRIVACY_URL && (
              <>
                {" "}
                <a href={CONFIG.PRIVACY_URL} target="_blank" rel="noopener noreferrer">
                  Privacy policy
                </a>
                .
              </>
            )}
          </p>
        </footer>
      )}
    </div>
  );
}
