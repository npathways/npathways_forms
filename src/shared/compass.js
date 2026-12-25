export const Q = {
  who: ["Who is filling this in?", ["The student", "A parent or guardian", "Student and parent together"]],
  stage: ["Where is the student now?", ["Class 9 or 10", "Class 11 or 12", "In college", "Finished college"]],
  need: [
    "Which one is closest to your main question?",
    [
      "Choosing a stream or subjects",
      "Choosing a course or college",
      "Too many options, and we cannot decide",
      "We do not know what would suit the student",
      "Whether to study abroad",
      "The present course does not feel right",
      "Getting ready for a job",
    ],
  ],
  why: [
    "Why are you looking at this now?",
    [
      "Results or admissions are close",
      "We see it differently at home",
      "A form or fee is due soon",
      "An earlier choice did not work out",
      "No hurry, we want to plan early",
    ],
  ],
  s1: ["Can name two or three careers that would suit"],
  s2: ["Knows own strengths, with examples"],
  s3: ["Knows the next step"],
  s4: ["Home broadly agrees on the direction"],
  s5: ["Education spending discussed at home"],
  s6: ["Decision is causing worry or arguments"],
  decide: [
    "Who will take the final decision?",
    ["The student", "Mother", "Father", "Both parents", "The whole family together", "Another relative or sponsor"],
  ],
  pay: [
    "If you take up paid guidance later, who would pay for it?",
    ["Parents", "The student", "Parents and student together", "Another relative or sponsor", "We have not discussed it"],
  ],
  when: [
    "By when do you need to decide?",
    ["Within a month", "In 1 to 3 months", "In 3 to 12 months", "More than a year away", "Not sure"],
  ],
  tried: [
    "What have you tried so far?",
    [
      "Nothing yet",
      "Friends, relatives or the internet",
      "A teacher or school counsellor",
      "A paid counsellor or consultant",
      "A career test",
    ],
  ],
  want: [
    "What would help you most?",
    [
      "A clear picture of the student's strengths",
      "A shortlist of careers that suit",
      "A written plan we can follow",
      "Someone to guide us for some months",
      "Help to reach agreement at home",
    ],
  ],
  open: [
    "If the first call is useful, how would you feel about a paid assessment?",
    [
      "Open to it",
      "I would like to know the cost first",
      "We would have to discuss it at home",
      "We want only free guidance for now",
    ],
  ],
  join: ["Who can join the first call?", ["Student and parent", "Parent only", "Student only"]],
};

export const KEYS = Object.keys(Q);
export const SC = ["s1", "s2", "s3", "s4", "s5", "s6"];

export const OFFERS = [
  "Compass Core, ₹8,000 + GST",
  "Compass Pro, ₹14,500 + GST",
  "Single assessment and session, ₹5,500 + GST",
  "No paid offer yet",
];

export const CALL = ["Call within 24 hours", "Call this week", "Nurture, no sales call yet"];

export const encode = (a) => "CC1-" + KEYS.map((k) => a[k] || 0).join("");

export const label = (k, a) =>
  a[k] ? (SC.includes(k) ? `${a[k]} of 5` : Q[k][1][a[k] - 1]) : "Not answered";

export const clean = (s) => (s || "").replace(/\s+/g, " ").trim();

export function judge(a) {
  const have = KEYS.filter((k) => a[k]).length;
  const minor = Boolean(a.stage && a.stage < 3);

  let offer = null;
  let why = "";
  if (!a.want || !a.open) {
    offer = null;
    why = "Ask what would help most, and how they feel about a paid step.";
  } else if (a.open === 4) {
    offer = 3;
    why = "They want only free guidance now. Give one useful answer and stay in touch.";
  } else if (a.want === 4) {
    offer = 1;
    why = "They asked for guidance over some months, and Pro has the six-month follow-through.";
  } else if (a.want === 1) {
    offer = 2;
    why =
      "They want to understand strengths. One assessment and a session answers that. Move to Core only if they also need a written plan.";
  } else {
    offer = 0;
    why = [
      "",
      "",
      "They want a shortlist of careers. Core has the assessment, report and debrief that lead to one.",
      "They want a written plan, and Core ends in one.",
      "",
      "They need to agree at home. The Core debrief puts student and parents in one conversation.",
    ][a.want];
  }

  const parts = [a.when, a.open, a.join, a.why, a.s1, a.s2, a.s3];
  let ready = null;
  let pts = 0;
  if (parts.every(Boolean)) {
    const gap = 5 - (a.s1 + a.s2 + a.s3) / 3;
    pts =
      [3, 3, 2, 0, 1][a.when - 1] +
      [3, 2, 1, 0][a.open - 1] +
      (a.join === 1 ? 2 : a.join === 2 ? 1 : minor ? 0 : 2) +
      (a.why === 5 ? 0 : 1) +
      (gap >= 2.5 ? 2 : gap >= 1.5 ? 1 : 0);
    ready = a.open === 4 ? 2 : pts >= 8 ? 0 : pts >= 5 ? 1 : 2;
  }

  const f = [];
  if (minor && a.who === 1) f.push("A school student filled this in alone. Speak to the parent before anything else.");
  if (a.s6 >= 4)
    f.push(
      "They report worry or arguments at home. Begin with how the student is doing, and leave fees for later. If the student sounds unwell or unsafe, stop the sales conversation and involve the parent and a qualified professional."
    );
  if (a.join === 3 && [2, 3, 4, 5, 6].includes(a.decide))
    f.push("The person who decides is not joining. Fix a time when they can.");
  if (a.join === 2) f.push("The student is not joining. You will hear only one side.");
  if (a.decide === 6 || a.pay === 4) f.push("A relative or sponsor has a say. Find out who, and what they expect.");
  if (a.s4 <= 2 || a.why === 2) f.push("The family does not agree yet. Do not take sides on the first call.");
  if (a.pay === 5 || a.s5 <= 2)
    f.push("Money has not been discussed at home. Let them discuss it before you ask for a decision.");
  if (a.why === 3) f.push("A form or fee is due soon. Get the exact date first.");
  if (a.tried === 4)
    f.push("They have paid for guidance before. Find out what disappointed them before describing yours.");
  if (a.tried === 5) f.push("They have taken a career test. Ask to see that report before proposing another.");

  const q = [];
  q.push(
    {
      1: "Which streams are you choosing between, and what does each one mean to you?",
      2: "Which courses or colleges are on your list, and who added each one?",
      3: "If you had to remove half of the options today, which would go first?",
      4: "When does the student lose track of time? What were they doing?",
      5: "What do you hope to get abroad that you cannot get here?",
      6: "When did the present course begin to feel wrong? What happened?",
      7: "Which job would you apply for this week, and what stops you?",
    }[a.need] || "What made you contact us now?"
  );
  if (a.s4 <= 3) q.push("How would each person at home describe the right choice?");
  if (a.why === 4) q.push("How was the earlier choice made? Who was in the room?");
  if (a.s2 <= 3) q.push("Tell me about something the student did well without being asked.");
  if (a.tried > 1) q.push("What helped in what you tried, and what did not?");
  q.push(
    "If nothing changes in six months, what worries you most?",
    "Besides the people on this call, who else should be comfortable with the decision?"
  );
  if (a.open === 2) q.push("They asked about cost. State the fee plainly, then stop and let them respond.");

  return { have, offer, why, ready, pts, f, q };
}
