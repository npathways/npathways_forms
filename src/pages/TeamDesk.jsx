import { useCallback, useEffect, useRef, useState } from "react";
import { CALL, KEYS, OFFERS, Q, judge, label } from "../shared/compass";
import { callApi, runGas } from "../services/gasApi";
import "./TeamDesk.css";

const TOKEN_KEY = "cc-token";

const TX = {
  name: "Name",
  phone: "Phone number",
  city: "City",
  words: "In their words",
  hope: "What would make the call worthwhile",
};

const NOTES = {
  real: ["The real problem, in one sentence", "t"],
  said: ["Their exact words worth remembering", "t"],
  decider: ["Decision maker confirmed", "i"],
  budget: ["Comfort with spending", "i"],
  objection: ["What is holding them back", "i"],
  offer: ["Offer you will discuss", OFFERS],
  ready: ["When to act", CALL],
  owner: ["Who will follow up", "i"],
  next: ["Next step", "i"],
  date: ["Next step date", "d"],
};

const ph = (s) => String(s ?? "").replace(/\D/g, "").slice(-10);
const byName = (a, b) => a.name.localeCompare(b.name);
const day = (t) =>
  new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const cell = (s) => {
  const v = String(s ?? "").replace(/\s+/g, " ").trim();
  return /^[=+\-@]/.test(v) ? `'${v}` : v;
};

const wrapClient = (c) => ({
  ...c,
  key: c.id,
  saved: true,
  n: c.n || {},
  t: { name: "", phone: "", city: "", words: "", hope: "", ...c.t },
});

async function copyText(text, setStatus, okMsg) {
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.append(ta);
    ta.select();
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    ta.remove();
  }
  setStatus(copied ? okMsg : "This browser did not allow copying. Select the text and copy it.");
}

function TwiceButton({ label: btnLabel, confirmLabel, className, onConfirm }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
        }
      }}
    >
      {armed ? confirmLabel : btnLabel}
    </button>
  );
}

export default function TeamDesk() {
  const [token, setToken] = useState(() => {
    try {
      return sessionStorage.getItem(TOKEN_KEY) || "";
    } catch {
      return "";
    }
  });
  const [loginEmail, setLoginEmail] = useState("");
  const [loginCode, setLoginCode] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [lst, setLst] = useState(token ? "Opening..." : "");

  const [me, setMe] = useState(null);
  const [orgs, setOrgs] = useState([]);
  const [people, setPeople] = useState([]);
  const [staff, setStaff] = useState([]);
  const [db, setDb] = useState([]);
  const [cur, setCur] = useState(null);
  const [isAdminView, setIsAdminView] = useState(false);

  const [paste, setPaste] = useState("");
  const [st, setSt] = useState("");
  const [find, setFind] = useState("");
  const [svst, setSvst] = useState("");
  const [st2, setSt2] = useState("");
  const [delArm, setDelArm] = useState(false);
  const [ansOpen, setAnsOpen] = useState(false);

  // DF Sheet state
  const [leads, setLeads] = useState(null);
  const [handlers, setHandlers] = useState([]);
  const [dfq, setDfq] = useState("");
  const [dfst, setDfst] = useState("");
  const [dfh, setDfh] = useState("");
  const [dfst2, setDfst2] = useState("");
  const [dfSure, setDfSure] = useState(false);
  const [dfBusy, setDfBusy] = useState(false);

  // Admin state
  const [given, setGiven] = useState(null);
  const [cst2, setCst2] = useState("");
  const [cmailDisabled, setCmailDisabled] = useState(false);
  const [adst, setAdst] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [pName, setPName] = useState("");
  const [pRole, setPRole] = useState("");
  const [pEmail, setPEmail] = useState("");
  const [pOrgs, setPOrgs] = useState([]);
  const [pLeads, setPLeads] = useState(false);
  const [pAdmin, setPAdmin] = useState(false);
  const [pst, setPst] = useState("");
  const [pSaving, setPSaving] = useState(false);
  const [oName, setOName] = useState("");
  const [ost, setOst] = useState("");
  const [pq, setPq] = useState("");
  const [renamingOrgId, setRenamingOrgId] = useState(null);
  const [renameOrgVal, setRenameOrgVal] = useState("");

  const dbRef = useRef(db);
  dbRef.current = db;
  const curRef = useRef(cur);
  curRef.current = cur;
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const waitTimers = useRef({});
  const sendingMap = useRef({});
  const mainRef = useRef(null);
  const ansRef = useRef(null);
  const tNameRef = useRef(null);
  const dfhRef = useRef(null);
  const pfRef = useRef(null);
  const pNameRef = useRef(null);
  const codeBoxRef = useRef(null);

  useEffect(() => {
    document.title = "Clarity Compass team desk";
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex,nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (dbRef.current.some((r) => r.dirty)) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  const rememberToken = (t) => {
    try {
      if (t) sessionStorage.setItem(TOKEN_KEY, t);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
  };

  const leave = useCallback((msg) => {
    setToken("");
    tokenRef.current = "";
    rememberToken("");
    Object.values(waitTimers.current).forEach(clearTimeout);
    waitTimers.current = {};
    setDb([]);
    setLeads(null);
    setPeople([]);
    setOrgs([]);
    setMe(null);
    setCur(null);
    setLoginCode("");
    setLst(msg || "");
  }, []);

  const api = useCallback(
    (action, d) => callApi(tokenRef.current, action, d, leave),
    [leave]
  );

  const connectDf = useCallback(async () => {
    if (dfBusy) return;
    setDfBusy(true);
    setDfst("Reading the DF sheet...");
    try {
      const o = await api("leads");
      setLeads(o.leads);
      setHandlers(o.handlers);
      setDfst(`${o.leads.length} leads read.`);
    } catch (e) {
      setDfst(e.message);
    }
    setDfBusy(false);
  }, [api, dfBusy]);

  const loadData = useCallback(async () => {
    const o = await api("load");
    const sortedOrgs = [...o.orgs].sort(byName);
    const sortedPeople = [...o.people].sort(byName);
    const wrapped = o.clients.map(wrapClient).sort((a, b) => b.at - a.at);
    setMe(o.me);
    setOrgs(sortedOrgs);
    setPeople(sortedPeople);
    setStaff(o.staff);
    setDb(wrapped);
    if (!wrapped.some((r) => r.id === curRef.current)) {
      setCur(wrapped[0]?.id || null);
    }
    if (o.me.admin) {
      setEditingId(null);
      setPName("");
      setPRole("");
      setPEmail("");
      setPOrgs(sortedOrgs.length === 1 ? [sortedOrgs[0].id] : []);
      setPLeads(false);
      setPAdmin(false);
    }
    if (o.me.leads && !leads) {
      connectDf();
    }
  }, [api, connectDf, leads]);

  useEffect(() => {
    if (token && !me) {
      loadData()
        .then(() => setIsAdminView(false))
        .catch((e) => leave(e.message));
    }
  }, [token, me, loadData, leave]);

  const pushClient = useCallback(
    async (r) => {
      clearTimeout(waitTimers.current[r.id]);
      while (sendingMap.current[r.key]) {
        await sendingMap.current[r.key];
      }
      const latest = dbRef.current.find((x) => x.key === r.key) || r;
      if ((!r.dirty && !latest.dirty) || latest.gone) return !latest.gone;

      latest.dirty = false;
      let done;
      sendingMap.current[latest.key] = new Promise((res) => {
        done = res;
      });
      try {
        const o = await api("saveClient", {
          client: {
            id: latest.saved ? latest.id : "",
            rev: latest.rev,
            org: latest.org,
            t: latest.t,
            a: latest.a,
            n: latest.n,
          },
        });
        const wasId = latest.id;
        setDb((prev) =>
          prev.map((x) =>
            x.key === latest.key
              ? { ...x, id: o.id, rev: o.rev, saved: true, dirty: x.dirty }
              : x
          )
        );
        if (curRef.current === wasId) setCur(o.id);
        if (curRef.current === latest.id || curRef.current === wasId) {
          setSvst("Saved.");
        }
        return true;
      } catch (e) {
        latest.dirty = true;
        if (curRef.current === latest.id) {
          setSvst(
            e.message === "conflict"
              ? "Not saved. Someone else changed this client. Copy your notes, then press Refresh the list."
              : `Not saved. ${e.message}`
          );
        }
        return false;
      } finally {
        delete sendingMap.current[latest.key];
        done();
      }
    },
    [api]
  );

  const scheduleSave = (updatedRecord) => {
    setSvst("Saving...");
    clearTimeout(waitTimers.current[updatedRecord.id]);
    waitTimers.current[updatedRecord.id] = setTimeout(() => {
      pushClient(updatedRecord);
    }, 900);
  };

  const currentRec = db.find((r) => r.id === cur) || null;

  const updateCurrentRecord = (updater) => {
    if (!currentRec) return;
    setDelArm(false);
    setDfSure(false);
    const updated = { ...updater(currentRec), dirty: true };
    setDb((prev) => prev.map((r) => (r.key === currentRec.key ? updated : r)));
    scheduleSave(updated);
  };

  const addClient = (t, a) => {
    const defaultOrg = (orgs.find((o) => me?.orgs.includes(o.id)) || orgs[0] || {}).id || "";
    const id = "c" + Date.now() + Math.random().toString(36).slice(2, 6);
    const newRec = {
      id,
      key: id,
      at: Date.now(),
      t: { name: "", phone: "", city: "", words: "", hope: "", ...t },
      a,
      n: {},
      org: defaultOrg,
      dirty: true,
    };
    setDb((prev) => [newRec, ...prev]);
    setCur(id);
    setDelArm(false);
    setDfSure(false);
    setSt2("");
    setDfst2("");
    setDfh("");
    setAnsOpen(!KEYS.some((k) => a[k]));
    scheduleSave(newRec);
  };

  const handlePasteAdd = () => {
    const c = paste.match(/CC1-(\d{17})(?!\d)/);
    if (!c) {
      setSt("No check-in code found. Paste the whole message, including the last line that has CC1.");
      return;
    }
    const a = {};
    let bad = false;
    KEYS.forEach((k, i) => {
      const v = +c[1][i];
      if (v > (Q[k][1] ? Q[k][1].length : 5)) bad = true;
      else if (v) a[k] = v;
    });
    if (bad) {
      setSt("The code looks altered. Ask the client to copy the message again.");
      return;
    }
    const g = (lbl) =>
      (paste.match(new RegExp(`^[ \\t]*${lbl}:[ \\t]*(.*)$`, "m")) || ["", ""])[1].trim();
    setPaste("");
    setSt("Brief ready.");
    addClient(
      { name: g("Name"), phone: g("Phone"), city: g("City"), words: g("In my words"), hope: g("For the call") },
      a
    );
  };

  const handleBlank = () => {
    addClient({}, {});
    requestAnimationFrame(() => {
      ansRef.current?.scrollIntoView();
      tNameRef.current?.focus();
    });
  };

  const handleDeleteClient = () => {
    if (!currentRec) return;
    if (!delArm) {
      setDelArm(true);
      return;
    }
    setDelArm(false);
    const target = currentRec;
    target.gone = true;
    clearTimeout(waitTimers.current[target.id]);
    (async () => {
      try {
        while (sendingMap.current[target.key]) await sendingMap.current[target.key];
        if (target.saved) await api("deleteClient", { id: target.id });
        const remaining = dbRef.current.filter((q) => q.key !== target.key);
        setDb(remaining);
        if (curRef.current === target.id) setCur(remaining[0]?.id || null);
      } catch (e) {
        target.gone = false;
        setSt2(`Not deleted. ${e.message}`);
      }
    })();
  };

  const cols = (r) => {
    const j = judge(r.a);
    return [
      ["Date", new Date(r.at).toLocaleDateString("en-IN")],
      ...Object.entries(TX).map(([k, l]) => [l, r.t[k]]),
      ...KEYS.map((k) => [Q[k][0], label(k, r.a)]),
      ["Suggested offer", j.offer == null ? "" : OFFERS[j.offer]],
      ["Suggested action", j.ready == null ? "" : CALL[j.ready]],
      ...Object.entries(NOTES).map(([k, [l]]) => [l, r.n[k] || ""]),
    ];
  };

  const handleCopyAll = () => {
    if (!db.length) {
      setSt("There are no clients yet.");
      return;
    }
    const tsv = [
      cols(db[0]).map((c) => c[0]).join("\t"),
      ...db.map((r) => cols(r).map((c) => cell(c[1])).join("\t")),
    ].join("\n");
    copyText(tsv, setSt, "Copied. Paste into the first cell of a sheet.");
  };

  const handleCopyOne = () => {
    if (!currentRec) return;
    const j = judge(currentRec.a);
    const text =
      cols(currentRec)
        .filter((c) => c[1])
        .map((c) => c.join(": "))
        .join("\n") +
      "\nTake care: " +
      (j.f.join(" ") || "Nothing flagged");
    copyText(text, setSt2, "Copied.");
  };

  const matchLeads = (phone) =>
    leads && ph(phone).length === 10 ? leads.filter((l) => ph(l.c[5]) === ph(phone)) : [];

  const buildSummary = (r) => {
    const a = r.a;
    const j = judge(a);
    const n = r.n;
    const d = new Date().toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const b = [];
    const p = (l, v) => {
      const s = String(v || "").replace(/\s+/g, " ").trim();
      if (s) b.push(`${l}: ${s.replace(/[.]+$/, "")}`);
    };
    p("Stage", a.stage && label("stage", a));
    p("Main question", a.need && label("need", a));
    p("Real problem", n.real);
    p("Decides", n.decider || (a.decide && label("decide", a)));
    p("Pays", a.pay && label("pay", a));
    p("Decide by", a.when && label("when", a));
    p("Holding back", n.objection);
    p("Offer to discuss", n.offer || (j.offer == null ? "" : OFFERS[j.offer]));
    p("Action", n.ready || (j.ready == null ? "" : CALL[j.ready]));
    p(
      "Next step",
      [n.next, n.date && n.date.split("-").reverse().join("/")].filter(Boolean).join(", ")
    );
    p("Follow-up by", n.owner);
    return b.length ? `Clarity Compass ${d}. ${b.join(". ")}.` : "";
  };

  const handleDfSave = async () => {
    if (!currentRec || dfBusy) return;
    const s = buildSummary(currentRec);
    if (!s) return;
    const m = matchLeads(currentRec.t.phone);
    if (!m.length && !dfh) {
      setDfst2("Choose the outreach handler first.");
      dfhRef.current?.focus();
      return;
    }
    if (currentRec.sent === s) {
      setDfst2("This summary is already in the sheet.");
      return;
    }
    if (!dfSure) {
      setDfSure(true);
      return;
    }
    setDfSure(false);
    setDfBusy(true);
    setDfst2("Saving...");
    try {
      const recToPush = { ...currentRec, dirty: currentRec.dirty || !currentRec.saved };
      if (!(await pushClient(recToPush))) {
        throw { message: "The client itself could not be saved first, so nothing went to the sheet." };
      }
      const o = await api("saveLead", { id: recToPush.id, text: s, handler: dfh });
      setLeads(o.leads);
      setDb((prev) =>
        prev.map((x) => (x.key === recToPush.key ? { ...x, rev: o.client.rev, sent: s } : x))
      );
      if (curRef.current === recToPush.id) setDfst2(`Saved in Sector 1, row ${o.row}.`);
    } catch (e) {
      if (curRef.current === currentRec.id) setDfst2(e.message);
    }
    setDfBusy(false);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginBusy(true);
    setLst("Signing in...");
    try {
      const o = await runGas("login", loginEmail, loginCode);
      if (!o.ok) throw { message: o.error };
      const t = o.ok.token;
      tokenRef.current = t;
      setToken(t);
      rememberToken(t);
      await loadData();
      setLoginCode("");
      setLst("");
      setIsAdminView(false);
    } catch (x) {
      setLst(x.message);
    }
    setLoginBusy(false);
  };

  const handleSignOut = async () => {
    const dirty = db.filter((r) => r.dirty);
    for (const r of dirty) await pushClient(r);
    if (dbRef.current.some((r) => r.dirty)) {
      setSt("Some changes are not saved yet. Refresh the list, or try again.");
      return;
    }
    api("logout").catch(() => {});
    leave("You are signed out.");
  };

  const handleReload = async () => {
    for (const r of db.filter((x) => x.dirty)) await pushClient(r);
    setSt("Refreshing...");
    try {
      await loadData();
      setSt("The list is up to date.");
    } catch (e) {
      setSt(e.message);
    }
  };

  // Admin helpers
  const resetPersonForm = (p = null) => {
    setEditingId(p ? p.id : null);
    setPName(p ? p.name : "");
    setPRole(p ? p.role : "");
    setPEmail(p ? p.email || "" : "");
    setPLeads(Boolean(p && p.leads));
    setPAdmin(Boolean(p && p.admin));
    setPOrgs(p ? p.orgs : orgs.length === 1 ? [orgs[0].id] : []);
  };

  const adminWrite = async (fn, setOut, okMsg) => {
    setOut("Saving...");
    try {
      await fn();
      setOut(okMsg);
      return true;
    } catch (e) {
      setOut(e.message);
      return false;
    }
  };

  const keepPerson = (p) => setPeople((prev) => [...prev.filter((x) => x.id !== p.id), p].sort(byName));
  const keepOrg = (o) => setOrgs((prev) => [...prev.filter((x) => x.id !== o.id), o].sort(byName));

  const handlePersonSubmit = async (e) => {
    e.preventDefault();
    if (pSaving) return;
    const name = pName.trim();
    const role = pRole.trim();
    const email = pEmail.trim().toLowerCase();
    if (!name || !role) {
      setPst("Enter a name and a role.");
      return;
    }
    if (!pOrgs.length) {
      setPst("Choose at least one organisation.");
      return;
    }
    const same = people.find((p) => p.id !== editingId && p.email === email);
    if (same) {
      setPst(`${same.name} is already on the list. Use Edit to add another organisation.`);
      return;
    }
    const existing = editingId ? people.find((p) => p.id === editingId) : {};
    const payload = {
      ...existing,
      id: editingId || "",
      name,
      role,
      email,
      orgs: pOrgs,
      leads: pLeads,
      admin: pAdmin,
    };
    setPSaving(true);
    const ok = await adminWrite(
      async () => {
        const res = await api("savePerson", { person: payload });
        keepPerson(res.person);
        resetPersonForm(null);
      },
      setPst,
      editingId
        ? "Changes saved."
        : `${name} added. After onboarding, press Give login details against their name.`
    );
    if (ok) resetPersonForm(null);
    setPSaving(false);
  };

  const handleAddOrg = async (e) => {
    e.preventDefault();
    const n = oName.trim();
    if (!n) return;
    if (orgs.some((o) => o.name.toLowerCase() === n.toLowerCase())) {
      setOst("That organisation is already on the list.");
      return;
    }
    const ok = await adminWrite(() => api("saveOrg", { name: n }).then(keepOrg), setOst, `${n} added.`);
    if (ok) setOName("");
  };

  const dfHits = (() => {
    const q = dfq.trim().toLowerCase();
    const d = q.replace(/\D/g, "");
    if (!leads || q.length < 2) return [];
    return leads.filter(
      (l) => l.c[4].toLowerCase().includes(q) || (d.length > 3 && ph(l.c[5]).includes(d.slice(-10)))
    );
  })();

  const pickLead = (l) => {
    const existing = db.find((r) => ph(r.t.phone) && ph(r.t.phone) === ph(l.c[5]));
    setDfq("");
    if (existing) {
      setCur(existing.id);
      setDelArm(false);
      setDfSure(false);
      setSt2("");
    } else {
      addClient({ name: l.c[4], phone: l.c[5], city: l.c[7], words: "", hope: "" }, {});
    }
    requestAnimationFrame(() => mainRef.current?.scrollIntoView());
  };

  if (!me) {
    return (
      <div className="cc-desk">
        <form id="login" onSubmit={handleLogin}>
          <h1>Clarity Compass team desk</h1>
          <p>Sign in with your work email and the access code your admin gave you.</p>
          <label>
            Work email
            <input
              id="l-email"
              type="email"
              autoComplete="username"
              required
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
            />
          </label>
          <label>
            Access code
            <input
              id="l-code"
              type="password"
              autoComplete="current-password"
              required
              value={loginCode}
              onChange={(e) => setLoginCode(e.target.value)}
            />
          </label>
          <button className="p" id="l-go" type="submit" disabled={loginBusy}>
            Sign in
          </button>
          <p id="lst" role="status">
            {lst}
          </p>
        </form>
      </div>
    );
  }

  const filteredClients = db.filter((r) =>
    `${r.t.name} ${r.t.city}`.toLowerCase().includes(find.toLowerCase())
  );

  const curJudge = currentRec ? judge(currentRec.a) : null;
  const curMatches = currentRec ? matchLeads(currentRec.t.phone) : [];
  const curSummary = currentRec ? buildSummary(currentRec) : "";
  const dfSaveDisabled =
    dfBusy || !leads || !curSummary || ph(currentRec?.t.phone).length < 10 || curMatches.length > 1;

  const filteredPeople = people.filter((p) =>
    `${p.name} ${p.role} ${p.email || ""}`.toLowerCase().includes(pq.trim().toLowerCase())
  );
  const loosePeople = filteredPeople.filter((p) => !p.orgs.some((id) => orgs.some((o) => o.id === id)));

  const renderPersonRow = (p) => (
    <div key={p.id} className={`per${p.active === false ? " off" : ""}`}>
      <div>
        <p>
          <b>{p.name}</b>
          {p.active === false ? " (no longer active)" : ""}
        </p>
        <p>{p.role}</p>
        {p.email && <small>{p.email}</small>}
      </div>
      <div>
        <p>{p.admin ? "Admin" : "Team member"}</p>
        <p>{p.leads ? "Can see DF sheet leads" : "No access to DF sheet leads"}</p>
        <p>
          {!p.given
            ? "Login not given yet"
            : p.last
              ? `Last signed in ${day(p.last)}`
              : `Login given ${day(p.given)}, not signed in yet`}
        </p>
      </div>
      <div className="row">
        {p.active !== false &&
          (p.given ? (
            <TwiceButton
              label="New login details"
              confirmLabel="Press again to replace the old code"
              onConfirm={() =>
                adminWrite(
                  async () => {
                    const o = await api("giveLogin", { id: p.id });
                    keepPerson(o.person);
                    setGiven(o);
                    setCst2("");
                    setCmailDisabled(false);
                    requestAnimationFrame(() => codeBoxRef.current?.scrollIntoView({ block: "center" }));
                  },
                  setAdst,
                  "The old code no longer works."
                )
              }
            />
          ) : (
            <button
              type="button"
              className="p"
              onClick={() =>
                adminWrite(
                  async () => {
                    const o = await api("giveLogin", { id: p.id });
                    keepPerson(o.person);
                    setGiven(o);
                    setCst2("");
                    setCmailDisabled(false);
                    requestAnimationFrame(() => codeBoxRef.current?.scrollIntoView({ block: "center" }));
                  },
                  setAdst,
                  "Login details are ready."
                )
              }
            >
              Give login details
            </button>
          ))}
        <button
          type="button"
          onClick={() => {
            resetPersonForm(p);
            setPst("");
            requestAnimationFrame(() => {
              pfRef.current?.scrollIntoView();
              pNameRef.current?.focus({ preventScroll: true });
            });
          }}
        >
          Edit
        </button>
        <button
          type="button"
          onClick={() =>
            adminWrite(
              async () => {
                const res = await api("savePerson", {
                  person: { ...p, active: p.active === false },
                });
                keepPerson(res.person);
              },
              setAdst,
              `${p.name} updated.`
            )
          }
        >
          {p.active === false ? "Make active" : "Make inactive"}
        </button>
        {p.active === false && (
          <TwiceButton
            label="Delete"
            confirmLabel="Press again to delete"
            onConfirm={() =>
              adminWrite(
                async () => {
                  await api("deletePerson", { id: p.id });
                  setPeople((prev) => prev.filter((x) => x.id !== p.id));
                },
                setAdst,
                `${p.name} deleted.`
              )
            }
          />
        )}
      </div>
    </div>
  );

  return (
    <div className="cc-desk">
      <div id="app">
        <aside>
          <h2>Clarity Compass team desk</h2>
          <p style={{ fontSize: 14, margin: "0 0 14px" }}>
            Internal use only. Do not send this page to clients.
          </p>
          <nav id="nav">
            <button
              id="v-clients"
              type="button"
              aria-current={!isAdminView ? "true" : undefined}
              onClick={() => {
                setIsAdminView(false);
                window.scrollTo(0, 0);
              }}
            >
              Clients
            </button>
            {me.admin && (
              <button
                id="v-admin"
                type="button"
                aria-current={isAdminView ? "true" : undefined}
                onClick={() => {
                  setIsAdminView(true);
                  window.scrollTo(0, 0);
                }}
              >
                Admin
              </button>
            )}
          </nav>

          {!isAdminView && (
            <div id="cside">
              <label htmlFor="paste">Paste the client's WhatsApp message</label>
              <textarea
                id="paste"
                value={paste}
                onChange={(e) => setPaste(e.target.value)}
              />
              <button className="p" id="add" type="button" onClick={handlePasteAdd}>
                Make the call brief
              </button>
              <button id="blank" type="button" onClick={handleBlank}>
                Start blank, for a phone caller
              </button>
              <p id="st" role="status" style={{ fontSize: 14 }}>
                {st}
              </p>

              {me.leads && (
                <section id="dfside" style={{ margin: "18px 0" }}>
                  <label htmlFor="dfq">Find a lead in the DF sheet</label>
                  <input
                    id="dfq"
                    type="search"
                    placeholder="Name or phone"
                    disabled={!leads}
                    value={dfq}
                    onChange={(e) => setDfq(e.target.value)}
                  />
                  <button id="dfgo" type="button" onClick={connectDf}>
                    {leads ? "Read the sheet again" : "Connect the DF sheet"}
                  </button>
                  <p id="dfst" role="status" style={{ fontSize: 14, margin: "8px 0" }}>
                    {dfq.trim().length >= 2 && leads
                      ? dfHits.length
                        ? dfHits.length > 8
                          ? `Showing 8 of ${dfHits.length}. Type more of the name.`
                          : ""
                        : "No lead found."
                      : dfst}
                  </p>
                  <div id="dfres">
                    {dfHits.slice(0, 8).map((l) => (
                      <button key={l.row} type="button" onClick={() => pickLead(l)}>
                        <b>{l.c[4] || "No name"}</b>
                        {[l.c[9] || "No status", l.c[3]].filter(Boolean).join(", ")}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <label htmlFor="find">Find a client</label>
              <input
                id="find"
                type="search"
                value={find}
                onChange={(e) => setFind(e.target.value)}
              />
              <div id="list">
                {filteredClients.map((r) => {
                  const j = judge(r.a);
                  return (
                    <button
                      key={r.key}
                      type="button"
                      aria-current={r.id === cur ? "true" : undefined}
                      onClick={() => {
                        setCur(r.id);
                        setDelArm(false);
                        setDfSure(false);
                        setSt2("");
                        setDfst2("");
                        requestAnimationFrame(() => mainRef.current?.scrollIntoView());
                      }}
                    >
                      <b>{r.t.name || "New client"}</b>
                      {r.n.ready || (j.ready == null ? "Answers incomplete" : CALL[j.ready])}
                    </button>
                  );
                })}
              </div>
              <button id="copyall" type="button" onClick={handleCopyAll}>
                Copy all clients for a sheet
              </button>
              <p style={{ fontSize: 14 }}>Everyone in the same organisation sees the same clients.</p>
              <button id="reload" type="button" onClick={handleReload}>
                Refresh the list
              </button>
            </div>
          )}

          <p id="mename" style={{ fontSize: 14, margin: "18px 0 0" }}>
            Signed in as {me.name}
          </p>
          <button id="out" type="button" onClick={handleSignOut}>
            Sign out
          </button>
        </aside>

        {isAdminView && me.admin && (
          <main id="admin">
            <h1>Admin</h1>
            <p>
              Add each person when they join. After you have onboarded them, press Give login
              details against their name.
            </p>
            {given && (
              <div id="code" ref={codeBoxRef}>
                <h2>
                  Login details for <span id="cname">{given.person.name}</span>
                </h2>
                <pre
                  id="ctext"
                  style={{
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                    font: "inherit",
                    background: "#fff",
                    padding: 14,
                    borderRadius: 7,
                    margin: "0 0 14px",
                  }}
                >
                  {given.text}
                </pre>
                <p>Send this only to them. The code will not be shown again after you close this.</p>
                <div className="row">
                  <button
                    className="p"
                    id="cmail"
                    type="button"
                    disabled={cmailDisabled}
                    onClick={async () => {
                      const g = given;
                      setCmailDisabled(true);
                      setCst2("Sending...");
                      try {
                        await api("emailLogin", { id: g.person.id, code: g.code });
                        setCst2(`Sent to ${g.person.email}.`);
                      } catch (e) {
                        setCst2(e.message);
                        setCmailDisabled(false);
                      }
                    }}
                  >
                    Email it to them
                  </button>
                  <button
                    id="ccopy"
                    type="button"
                    onClick={() =>
                      copyText(given.text, setCst2, "Copied. Paste it in a private chat with them.")
                    }
                  >
                    Copy the message for WhatsApp
                  </button>
                  <button
                    id="cdone"
                    type="button"
                    onClick={() => {
                      setGiven(null);
                    }}
                  >
                    Close
                  </button>
                </div>
                <p id="cst2" role="status" style={{ marginBottom: 0 }}>
                  {cst2}
                </p>
              </div>
            )}

            <p id="adst" role="status">
              {adst}
            </p>

            <div id="edit">
              <form id="pf" ref={pfRef} onSubmit={handlePersonSubmit}>
                <h2 id="pft">{editingId ? `Edit ${pName}` : "Add a person"}</h2>
                <div className="grid">
                  <label>
                    Full name
                    <input
                      id="p-name"
                      ref={pNameRef}
                      maxLength={80}
                      required
                      value={pName}
                      onChange={(e) => setPName(e.target.value)}
                    />
                  </label>
                  <label>
                    Role
                    <input
                      id="p-role"
                      maxLength={80}
                      list="roles"
                      required
                      value={pRole}
                      onChange={(e) => setPRole(e.target.value)}
                    />
                  </label>
                  <label>
                    Email they will sign in with
                    <input
                      id="p-email"
                      type="email"
                      maxLength={120}
                      required
                      value={pEmail}
                      onChange={(e) => setPEmail(e.target.value)}
                    />
                  </label>
                  <fieldset className="w">
                    <legend>Organisations</legend>
                    <div id="p-orgs">
                      {orgs.length ? (
                        orgs.map((o) => (
                          <label className="ck" key={o.id}>
                            <input
                              type="checkbox"
                              id={`po-${o.id}`}
                              value={o.id}
                              checked={pOrgs.includes(o.id)}
                              onChange={(e) =>
                                setPOrgs((prev) =>
                                  e.target.checked
                                    ? [...prev, o.id]
                                    : prev.filter((id) => id !== o.id)
                                )
                              }
                            />
                            {o.name}
                          </label>
                        ))
                      ) : (
                        <p>Add an organisation first.</p>
                      )}
                    </div>
                  </fieldset>
                  <fieldset className="w">
                    <legend>What they can do</legend>
                    <label className="ck">
                      <input
                        type="checkbox"
                        id="p-leads"
                        checked={pLeads}
                        onChange={(e) => setPLeads(e.target.checked)}
                      />
                      See DF sheet leads and save call summaries there
                    </label>
                    <label className="ck">
                      <input
                        type="checkbox"
                        id="p-admin"
                        checked={pAdmin}
                        onChange={(e) => setPAdmin(e.target.checked)}
                      />
                      Admin: add people and organisations, and see every client
                    </label>
                  </fieldset>
                </div>
                <div className="row">
                  <button className="p" id="p-save" type="submit">
                    {editingId ? "Save changes" : "Add person"}
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      id="p-cancel"
                      onClick={() => {
                        resetPersonForm(null);
                        setPst("");
                      }}
                    >
                      Cancel
                    </button>
                  )}
                </div>
                <p id="pst" role="status">
                  {pst}
                </p>
              </form>

              <form id="of" style={{ margin: "28px 0" }} onSubmit={handleAddOrg}>
                <h2>Add an organisation</h2>
                <div className="grid">
                  <label>
                    Organisation name
                    <input
                      id="o-name"
                      maxLength={80}
                      required
                      value={oName}
                      onChange={(e) => setOName(e.target.value)}
                    />
                  </label>
                  <button type="submit" style={{ width: "auto", justifySelf: "start" }}>
                    Add organisation
                  </button>
                </div>
                <p id="ost" role="status">
                  {ost}
                </p>
              </form>
            </div>

            <h2>People</h2>
            <label htmlFor="pq" style={{ maxWidth: 340 }}>
              Find a person
              <input
                id="pq"
                type="search"
                value={pq}
                onChange={(e) => setPq(e.target.value)}
              />
            </label>
            <div id="people">
              {orgs.map((o) => {
                const orgPeople = filteredPeople.filter((p) => p.orgs.includes(o.id));
                const hasAnyPeople = people.some((p) => p.orgs.includes(o.id));
                return (
                  <section className="org" key={o.id}>
                    <header>
                      {renamingOrgId === o.id ? (
                        <form
                          className="row"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const v = renameOrgVal.trim();
                            if (!v) return;
                            if (orgs.some((x) => x.id !== o.id && x.name.toLowerCase() === v.toLowerCase())) {
                              setAdst("Another organisation has that name.");
                              return;
                            }
                            adminWrite(
                              () =>
                                api("saveOrg", { id: o.id, name: v }).then((saved) => {
                                  keepOrg(saved);
                                  setRenamingOrgId(null);
                                }),
                              setAdst,
                              "Name changed."
                            );
                          }}
                        >
                          <input
                            value={renameOrgVal}
                            maxLength={80}
                            required
                            aria-label={`New name for ${o.name}`}
                            style={{ width: "auto" }}
                            autoFocus
                            onChange={(e) => setRenameOrgVal(e.target.value)}
                          />
                          <button type="submit">Save name</button>
                        </form>
                      ) : (
                        <>
                          <h3>{o.name}</h3>
                          <div className="row">
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingOrgId(o.id);
                                setRenameOrgVal(o.name);
                              }}
                            >
                              Rename
                            </button>
                            {!hasAnyPeople && (
                              <TwiceButton
                                label="Delete"
                                confirmLabel="Press again to delete"
                                onConfirm={() =>
                                  adminWrite(
                                    async () => {
                                      await api("deleteOrg", { id: o.id });
                                      setOrgs((prev) => prev.filter((x) => x.id !== o.id));
                                    },
                                    setAdst,
                                    `${o.name} deleted.`
                                  )
                                }
                              />
                            )}
                          </div>
                        </>
                      )}
                    </header>
                    {orgPeople.length ? (
                      orgPeople.map(renderPersonRow)
                    ) : (
                      <p>{pq.trim() ? "No match here." : "No people added yet."}</p>
                    )}
                  </section>
                );
              })}

              {loosePeople.length > 0 && (
                <section className="org">
                  <header>
                    <h3>Not in any organisation</h3>
                  </header>
                  {loosePeople.map(renderPersonRow)}
                </section>
              )}

              {!orgs.length && !loosePeople.length && <p>No organisations yet.</p>}
            </div>

            <datalist id="roles">
              <option value="Founder and Principal Counsellor" />
              <option value="COO and Head of Partnerships and Outreach" />
              <option value="Student Engagement Executive" />
              <option value="Operations and Research Executive" />
              <option value="Customer Delight Manager" />
            </datalist>
          </main>
        )}

        {!isAdminView && (
          <main id="main" ref={mainRef}>
            {!currentRec ? (
              <p id="none">
                No clients yet. Paste a check-in message, or start blank for a phone caller.
              </p>
            ) : (
              <div id="rec">
                <h1 id="nm">{currentRec.t.name || "New client"}</h1>
                <p id="sub" style={{ margin: 0 }}>
                  {[
                    currentRec.t.city,
                    currentRec.a.stage && label("stage", currentRec.a),
                    currentRec.a.who && `Filled in by: ${label("who", currentRec.a)}`,
                    day(currentRec.at),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>

                <div id="brief">
                  <div>
                    <h3>Their problem</h3>
                    <p className="big">
                      {currentRec.a.need ? label("need", currentRec.a) : "Not known yet"}
                    </p>
                    <p>{currentRec.t.words}</p>
                    <p>Why now: {label("why", currentRec.a)}</p>
                  </div>
                  <div>
                    <h3>Who decides and pays</h3>
                    <p className="big">
                      {currentRec.a.decide ? label("decide", currentRec.a) : "Not known yet"}
                    </p>
                    <p>Pays: {label("pay", currentRec.a)}</p>
                    <p>Joining the call: {label("join", currentRec.a)}</p>
                    <p>Agreement at home: {label("s4", currentRec.a)}</p>
                  </div>
                  <div>
                    <h3>Offer to discuss</h3>
                    <p className="big">
                      {curJudge.offer == null ? "Not known yet" : OFFERS[curJudge.offer]}
                    </p>
                    <p>{curJudge.why}</p>
                  </div>
                  <div>
                    <h3>How ready they are</h3>
                    <p className="big">
                      {curJudge.ready == null ? "Not known yet" : CALL[curJudge.ready]}
                    </p>
                    <p>
                      {curJudge.ready == null
                        ? "Fill in timing, paid step, who joins, why now and the first three statements."
                        : `${curJudge.pts} of 11 points. Decide by: ${label("when", currentRec.a)}. Paid step: ${label("open", currentRec.a)}.`}
                    </p>
                  </div>
                </div>

                <label style={{ maxWidth: 320, marginBottom: 24 }}>
                  Organisation
                  <select
                    id="c-org"
                    value={currentRec.org || ""}
                    onChange={(e) =>
                      updateCurrentRecord((r) => ({ ...r, org: e.target.value }))
                    }
                  >
                    {orgs.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </label>
                <p id="svst" role="status" style={{ fontSize: 14 }}>
                  {svst}
                </p>

                {me.leads && (
                  <section id="df">
                    <h2>DF Protocol sheet</h2>
                    <label htmlFor="t2" style={{ maxWidth: 320 }}>
                      Phone number (from WhatsApp)
                      <input
                        id="t2"
                        type="tel"
                        value={currentRec.t.phone || ""}
                        onChange={(e) =>
                          updateCurrentRecord((r) => ({
                            ...r,
                            t: { ...r.t, phone: e.target.value },
                          }))
                        }
                      />
                    </label>
                    <div id="dfinfo">
                      {!leads ? (
                        <p style={{ margin: "10px 0 0", overflowWrap: "anywhere", whiteSpace: "pre-line" }}>
                          Not connected yet. Use Connect the DF sheet.
                        </p>
                      ) : ph(currentRec.t.phone).length < 10 ? (
                        <p style={{ margin: "10px 0 0", overflowWrap: "anywhere", whiteSpace: "pre-line" }}>
                          Enter the 10-digit phone number to match this client with a lead.
                        </p>
                      ) : curMatches.length > 1 ? (
                        <p style={{ margin: "10px 0 0", overflowWrap: "anywhere", whiteSpace: "pre-line" }}>
                          {`This phone number is on ${curMatches.length} rows. Correct the sheet before saving.`}
                        </p>
                      ) : !curMatches.length ? (
                        <p style={{ margin: "10px 0 0", overflowWrap: "anywhere", whiteSpace: "pre-line" }}>
                          New lead. Saving adds one row at the end of Sector 1, with status Follow Up.
                        </p>
                      ) : (
                        <>
                          <p style={{ margin: "10px 0 0", overflowWrap: "anywhere", whiteSpace: "pre-line" }}>
                            <b>Found: </b>
                            {`${curMatches[0].c[4]}, row ${curMatches[0].row}`}
                          </p>
                          <p style={{ margin: "10px 0 0", overflowWrap: "anywhere", whiteSpace: "pre-line" }}>
                            <b>Status: </b>
                            {curMatches[0].c[9] || "No status yet"}
                          </p>
                          <p style={{ margin: "10px 0 0", overflowWrap: "anywhere", whiteSpace: "pre-line" }}>
                            <b>Handler: </b>
                            {curMatches[0].c[3] || "None"}
                          </p>
                          <p style={{ margin: "10px 0 0", overflowWrap: "anywhere", whiteSpace: "pre-line" }}>
                            <b>Remarks so far: </b>
                            {curMatches[0].c[8] || "None"}
                          </p>
                        </>
                      )}
                    </div>

                    {leads && ph(currentRec.t.phone).length === 10 && !curMatches.length && (
                      <div id="dfnew" className="grid" style={{ margin: "12px 0" }}>
                        <label>
                          Outreach handler
                          <select
                            id="dfh"
                            ref={dfhRef}
                            value={dfh}
                            onChange={(e) => {
                              setDfh(e.target.value);
                              setDfSure(false);
                            }}
                          >
                            <option value="">Choose</option>
                            {handlers.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    )}

                    <p style={{ margin: "14px 0 4px", fontWeight: 600 }}>
                      What will be saved in Remarks
                    </p>
                    <p
                      id="dfprev"
                      style={{
                        background: "var(--soft)",
                        padding: "12px 14px",
                        borderRadius: 7,
                        margin: "0 0 10px",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {curSummary || "Nothing yet. Add the client's answers or your notes first."}
                    </p>
                    <button
                      className="p"
                      id="dfsave"
                      type="button"
                      disabled={dfSaveDisabled}
                      style={{ opacity: dfSaveDisabled ? 0.5 : 1 }}
                      onClick={handleDfSave}
                    >
                      {dfSure ? "Press again to save in the shared sheet" : "Save to the DF sheet"}
                    </button>
                    <p id="dfst2" role="status">
                      {dfst2}
                    </p>
                  </section>
                )}

                {curJudge.f.length > 0 && (
                  <section id="flags">
                    <h2>Take care</h2>
                    {curJudge.f.map((x, idx) => (
                      <p className="flag" key={idx}>
                        {x}
                      </p>
                    ))}
                  </section>
                )}

                <section>
                  <h2>Ask on the call</h2>
                  <ol id="ask">
                    {curJudge.q.map((x, idx) => (
                      <li key={idx}>{x}</li>
                    ))}
                  </ol>
                </section>

                <section>
                  <h2>Your notes from the call</h2>
                  <div className="grid" id="notes">
                    {Object.entries(NOTES).map(([k, [lbl, type]]) => {
                      const val = currentRec.n[k] || "";
                      return (
                        <label key={k} className={type === "t" ? "w" : undefined}>
                          {lbl}
                          {type === "t" ? (
                            <textarea
                              id={`n-${k}`}
                              value={val}
                              onChange={(e) =>
                                updateCurrentRecord((r) => ({
                                  ...r,
                                  n: { ...r.n, [k]: e.target.value },
                                }))
                              }
                            />
                          ) : Array.isArray(type) ? (
                            <select
                              id={`n-${k}`}
                              value={val}
                              onChange={(e) =>
                                updateCurrentRecord((r) => ({
                                  ...r,
                                  n: { ...r.n, [k]: e.target.value },
                                }))
                              }
                            >
                              <option value="">Not decided</option>
                              {type.map((o) => (
                                <option key={o} value={o}>
                                  {o}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              id={`n-${k}`}
                              type={type === "d" ? "date" : "text"}
                              list={k === "owner" ? "staff" : undefined}
                              value={val}
                              onChange={(e) =>
                                updateCurrentRecord((r) => ({
                                  ...r,
                                  n: { ...r.n, [k]: e.target.value },
                                }))
                              }
                            />
                          )}
                        </label>
                      );
                    })}
                  </div>
                </section>

                <details
                  id="ans"
                  ref={ansRef}
                  open={ansOpen}
                  onToggle={(e) => setAnsOpen(e.currentTarget.open)}
                >
                  <summary>See or correct the client's answers</summary>
                  <div className="grid" id="answers">
                    {Object.entries(TX).map(([k, lbl]) => (
                      <label key={k}>
                        {lbl}
                        <input
                          id={`t-${k}`}
                          ref={k === "name" ? tNameRef : undefined}
                          value={currentRec.t[k] || ""}
                          onChange={(e) =>
                            updateCurrentRecord((r) => ({
                              ...r,
                              t: { ...r.t, [k]: e.target.value },
                            }))
                          }
                        />
                      </label>
                    ))}
                    {KEYS.map((k) => (
                      <label key={k}>
                        {Q[k][0]}
                        <select
                          id={`a-${k}`}
                          value={currentRec.a[k] || 0}
                          onChange={(e) => {
                            const v = +e.target.value;
                            updateCurrentRecord((r) => {
                              const nextA = { ...r.a };
                              if (v) nextA[k] = v;
                              else delete nextA[k];
                              return { ...r, a: nextA };
                            });
                          }}
                        >
                          <option value={0}>Not answered</option>
                          {(Q[k][1] || ["1, not true", "2", "3", "4", "5, very true"]).map(
                            (opt, idx) => (
                              <option key={idx + 1} value={idx + 1}>
                                {opt}
                              </option>
                            )
                          )}
                        </select>
                      </label>
                    ))}
                  </div>
                </details>

                <div className="row">
                  <button className="p" id="copy1" type="button" onClick={handleCopyOne}>
                    Copy this client's brief
                  </button>
                  <button id="del" type="button" onClick={handleDeleteClient}>
                    {delArm ? "Press again to delete for good" : "Delete this client"}
                  </button>
                </div>
                <p id="st2" role="status">
                  {st2}
                </p>
              </div>
            )}
          </main>
        )}
      </div>

      <datalist id="staff">
        {staff.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
    </div>
  );
}
