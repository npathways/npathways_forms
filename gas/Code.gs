/**
 * Clarity Compass team desk: server side (Google Apps Script).
 * Functions whose names end in _ cannot be called from the web page.
 * The page can call only login() and api(), directly or through doPost() when it is hosted on another site.
 * setup() and newOwnerCode() work only from this editor.
 */
var DF_ID = '1UGMs6TdXXzVeXSjRlF1bMgWr_ZaulzeGwmSsv_gYt1g';
var DF_TAB = 'Sector 1';
var FORM_TAB = 'Clarity Compass Form Data';
var OWNER = { name: 'Deepak Rajaa', email: 'deepakrajaa2010@gmail.com', role: 'Founder and Principal Counsellor' };
// The address where the team opens the app, such as 'https://desk.npathways.world/'. It goes into the login messages.
var APP_URL = '';
var FIRST_ORGS = ['Skillinum Falcon LLP', 'nPathways Global', 'Little Sunbirds Preschool', 'ADG Fundamentals'];
var DF_HEAD = ['Source', 'Lead Received Date', 'Lead Called Date', 'Outreach Handler', 'Lead Name', 'Phone Number', 'Email Address', 'Location', 'Remarks', 'Lead Status', 'Lead handed Over Date'];

/* ---------- Run these from the editor ---------- */

function setup() {
  editorOnly_();
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('DATA_ID')) {
    Logger.log('Already set up. To get a new sign-in code for the owner, run newOwnerCode.');
    return;
  }
  SpreadsheetApp.openById(DF_ID).getSheetByName(DF_TAB).getLastRow(); // stops here if this account cannot open the DF sheet
  var ss = SpreadsheetApp.create('Clarity Compass app data - do not edit');
  ['Orgs', 'People', 'Clients', 'Log'].forEach(function (n) {
    ss.insertSheet(n).appendRow(['id', 'data', 'name', 'updated']);
  });
  ss.deleteSheet(ss.getSheets()[0]);
  props.setProperty('DATA_ID', ss.getId());
  var orgs = FIRST_ORGS.map(function (n) {
    return put_('Orgs', { id: id_(), name: n }).id;
  });
  var p = { id: id_(), name: OWNER.name, email: OWNER.email.toLowerCase(), role: OWNER.role, df: '', orgs: orgs, admin: true, leads: true, active: true };
  var code = setCode_(p);
  put_('People', p);
  Logger.log('Set-up finished. Sign in with ' + p.email + ' and this access code: ' + code);
}

function newOwnerCode() {
  editorOnly_();
  var p = all_('People').filter(function (x) {
    return x.email === OWNER.email.toLowerCase();
  })[0];
  if (!p) throw new Error('No person has the email ' + OWNER.email);
  p.active = true;
  p.admin = true;
  var code = setCode_(p);
  put_('People', p);
  Logger.log('New access code for ' + p.email + ': ' + code);
}

function editorOnly_() {
  var a = Session.getActiveUser().getEmail();
  if (!a || a !== Session.getEffectiveUser().getEmail()) {
    throw new Error('Run this from the Apps Script editor.');
  }
}

/* ---------- Web page ---------- */

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Clarity Compass team desk')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// Used when Index.html / the React app is hosted on your own site
function doPost(e) {
  var out;
  try {
    var q = JSON.parse(e.postData.contents);
    var a = Array.isArray(q.args) ? q.args : [];
    out =
      q.fn === 'login'
        ? login(a[0], a[1])
        : q.fn === 'api'
          ? api(a[0], a[1], a[2])
          : q.fn === 'submitCheckIn'
            ? submitCheckIn(a[0])
            : { error: 'This action is not available.' };
  } catch (x) {
    console.error(x);
    out = { error: 'The server could not read this request.' };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function submitCheckIn(d) {
  try {
    d = d || {};
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) return { error: 'Busy. Please try again.' };
    try {
      var id = str_(d.id, 60) || id_();
      var at = Number(d.at) || Date.now();
      var t = pick_(d.t, ['name', 'phone', 'city', 'words', 'hope'], 600);
      var a = {};
      FORM_KEYS_.forEach(function (k) {
        var v = Number(d.a && d.a[k]);
        if (v >= 1 && v <= 7 && v % 1 === 0) a[k] = v;
      });
      var report = pick_(d.report, ['start', 'talk', 'offer', 'ready', 'flags'], 2000);
      syncFormSheet_({ id: id, at: at, org: '', t: t, a: a, n: {}, report: report, by: 'Check-in form' });
      SpreadsheetApp.flush();
      return { ok: { id: id } };
    } finally {
      lock.releaseLock();
    }
  } catch (e) {
    console.error('submitCheckIn', (e && e.stack) || e);
    return { error: 'Could not save to sheet.' };
  }
}

function login(email, code) {
  email = str_(email, 120).toLowerCase();
  code = str_(code, 40).toUpperCase().replace(/[^A-Z0-9]/g, '');
  var cache = CacheService.getScriptCache();
  var key = 'f_' + hash_(email);
  var tries = Number(cache.get(key) || 0);
  if (tries >= 8) return { error: 'Too many attempts. Try again after 15 minutes.' };
  var p = all_('People').filter(function (x) {
    return x.email === email;
  })[0];
  if (!p || p.active === false || !p.hash || hash_(p.salt + code) !== p.hash) {
    cache.put(key, String(tries + 1), 900);
    return { error: 'The email or access code is not correct.' };
  }
  cache.remove(key);
  var lock = LockService.getScriptLock();
  if (lock.tryLock(5000)) {
    try {
      var q = get_('People', p.id);
      if (q && q.hash === p.hash) {
        q.last = Date.now();
        put_('People', q);
        SpreadsheetApp.flush();
      }
    } finally {
      lock.releaseLock();
    }
  }
  var token = Utilities.getUuid() + Utilities.getUuid();
  cache.put('s_' + hash_(token), p.id + '|' + p.hash, 21600);
  return { ok: { token: token } };
}

function api(token, action, d) {
  try {
    var me = who_(token);
    if (!me) return { error: 'signin' };
    var f = Object.prototype.hasOwnProperty.call(ACTIONS_, action) && ACTIONS_[action];
    if (!f) fail_('This action is not available.');
    d = d || {};
    if (f.admin && !me.admin) fail_('Only an admin can do this.');
    if (f.leads && !me.leads) fail_('You do not have access to the DF sheet leads. Ask an admin.');
    if (!f.write) return { ok: f.run(me, d, token) };
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) fail_('Someone else is saving. Try again.');
    try {
      var out = f.run(me, d, token);
      SpreadsheetApp.flush();
      return { ok: out };
    } finally {
      lock.releaseLock();
    }
  } catch (e) {
    if (e && e.shown) return { error: e.shown };
    console.error(action, (e && e.stack) || e);
    return { error: 'Something went wrong on the server. Nothing more is known here; check before you save again.' };
  }
}

function who_(token) {
  if (typeof token !== 'string' || token.length < 60) return null;
  var s = CacheService.getScriptCache().get('s_' + hash_(token));
  if (!s) return null;
  s = s.split('|');
  var p = get_('People', s[0]);
  return p && p.active !== false && p.hash === s[1] ? p : null;
}

var ACTIONS_ = {
  load: {
    run: function (me) {
      var orgs = all_('Orgs').filter(function (o) {
        return me.admin || me.orgs.indexOf(o.id) >= 0;
      });
      return {
        me: safe_(me),
        orgs: orgs,
        clients: all_('Clients').filter(function (c) {
          return sees_(me, c);
        }),
        people: me.admin ? all_('People').map(safe_) : [],
        staff: all_('People')
          .filter(function (p) {
            return (
              p.active !== false &&
              (me.admin ||
                p.orgs.some(function (o) {
                  return me.orgs.indexOf(o) >= 0;
                }))
            );
          })
          .map(function (p) {
            return p.name;
          }),
      };
    },
  },
  logout: {
    run: function (me, d, token) {
      CacheService.getScriptCache().remove('s_' + hash_(token));
      return true;
    },
  },

  saveClient: {
    write: true,
    run: function (me, d) {
      var c = d.client || {};
      var old = c.id ? get_('Clients', c.id) : null;
      if (c.id && !old) fail_('This client was deleted by someone else.');
      if (old && !sees_(me, old)) fail_('You do not have access to this client.');
      if (old && old.rev !== c.rev) fail_('conflict');
      if (!get_('Orgs', c.org) || !sees_(me, c)) fail_('Choose an organisation that you belong to.');
      var n = {
        id: old ? old.id : id_(),
        at: old ? old.at : Date.now(),
        org: c.org,
        rev: old ? old.rev + 1 : 1,
        by: me.name,
        sent: old ? old.sent || '' : '',
        t: pick_(c.t, ['name', 'phone', 'city', 'words', 'hope'], 600),
        n: pick_(c.n, ['real', 'said', 'decider', 'budget', 'objection', 'offer', 'ready', 'owner', 'next', 'date'], 2000),
        a: {},
      };
      ['who', 'stage', 'need', 'why', 's1', 's2', 's3', 's4', 's5', 's6', 'decide', 'pay', 'when', 'tried', 'want', 'open', 'join'].forEach(function (k) {
        var v = Number(c.a && c.a[k]);
        if (v >= 1 && v <= 7 && v % 1 === 0) n.a[k] = v;
      });
      n.name = n.t.name;
      put_('Clients', n);
      syncFormSheet_(n);
      return n;
    },
  },
  deleteClient: {
    write: true,
    run: function (me, d) {
      var c = get_('Clients', d.id);
      if (!c) return true;
      if (!sees_(me, c)) fail_('You do not have access to this client.');
      log_(me, 'Deleted client ' + c.id);
      delFormRow_(d.id);
      return del_('Clients', d.id);
    },
  },

  savePerson: {
    write: true,
    admin: true,
    run: function (me, d) {
      var x = d.person || {};
      var people = all_('People');
      var old = x.id ? get_('People', x.id) : null;
      if (x.id && !old) fail_('This person was deleted.');
      var orgIds = all_('Orgs').map(function (o) {
        return o.id;
      });
      var p = old || { id: id_() };
      p.name = str_(x.name, 80);
      p.role = str_(x.role, 80);
      p.email = str_(x.email, 120).toLowerCase();
      p.df = str_(x.df, 40);
      p.orgs = (Array.isArray(x.orgs) ? x.orgs : []).filter(function (o) {
        return orgIds.indexOf(o) >= 0;
      });
      p.admin = x.admin === true;
      p.leads = x.leads === true;
      p.active = x.active !== false;
      if (!p.name || !p.role) fail_('Enter a name and a role.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) fail_('Enter a valid email. They will sign in with it.');
      if (!p.orgs.length) fail_('Choose at least one organisation.');
      if (
        people.some(function (q) {
          return q.id !== p.id && q.email === p.email;
        })
      ) {
        fail_('Someone on the list already has this email. Use Edit to add another organisation.');
      }
      if (p.id === me.id && (!p.admin || !p.active)) fail_('You cannot remove your own admin access. Ask another admin.');
      put_('People', p);
      log_(me, (old ? 'Changed ' : 'Added ') + p.name);
      return { person: safe_(p) };
    },
  },
  giveLogin: {
    write: true,
    admin: true,
    run: function (me, d) {
      var p = get_('People', d.id);
      if (!p) fail_('This person was deleted.');
      if (p.active === false) fail_('Make this person active first.');
      var code = setCode_(p);
      put_('People', p);
      log_(me, 'Login details made for ' + p.name);
      return { person: safe_(p), code: code, text: loginText_(p, code) };
    },
  },
  emailLogin: {
    write: true,
    admin: true,
    run: function (me, d) {
      var p = get_('People', d.id);
      var code = str_(d.code, 40).replace(/[^A-Z0-9]/g, '');
      if (!p || !p.hash || hash_(p.salt + code) !== p.hash) fail_('This code has been replaced. Give the login details again.');
      MailApp.sendEmail({
        to: p.email,
        subject: 'Your login for the Clarity Compass team desk',
        name: 'Skillinum Falcon LLP',
        body: loginText_(p, str_(d.code, 40)),
      });
      log_(me, 'Login details emailed to ' + p.name);
      return true;
    },
  },
  deletePerson: {
    write: true,
    admin: true,
    run: function (me, d) {
      if (d.id === me.id) fail_('You cannot delete yourself.');
      var p = get_('People', d.id);
      if (p) log_(me, 'Deleted ' + p.name);
      return del_('People', d.id);
    },
  },
  saveOrg: {
    write: true,
    admin: true,
    run: function (me, d) {
      var name = str_(d.name, 80);
      var old = d.id ? get_('Orgs', d.id) : null;
      if (!name) fail_('Enter a name.');
      if (d.id && !old) fail_('This organisation was deleted.');
      if (
        all_('Orgs').some(function (o) {
          return o.id !== d.id && o.name.toLowerCase() === name.toLowerCase();
        })
      ) {
        fail_('That organisation is already on the list.');
      }
      log_(me, 'Saved organisation ' + name);
      return put_('Orgs', { id: old ? old.id : id_(), name: name });
    },
  },
  deleteOrg: {
    write: true,
    admin: true,
    run: function (me, d) {
      if (
        all_('People').some(function (p) {
          return p.orgs.indexOf(d.id) >= 0;
        }) ||
        all_('Clients').some(function (c) {
          return c.org === d.id;
        })
      ) {
        fail_('Move its people and clients to another organisation first.');
      }
      log_(me, 'Deleted organisation ' + d.id);
      return del_('Orgs', d.id);
    },
  },

  leads: {
    leads: true,
    run: function () {
      var s = df_();
      return { leads: dfRows_(s), handlers: handlers_(s) };
    },
  },
  saveLead: {
    leads: true,
    write: true,
    run: function (me, d) {
      var c = get_('Clients', d.id);
      var text = str_(d.text, 6000);
      if (!c || !sees_(me, c)) fail_('Save the client first.');
      if (text.indexOf('Clarity Compass ') !== 0) fail_('There is nothing to save yet.');
      var phone = ph_(c.t.phone);
      var s = df_();
      var find = function () {
        return dfRows_(s).filter(function (l) {
          return ph_(l.c[5]) === phone;
        });
      };
      if (phone.length !== 10) fail_('Enter the 10-digit phone number first.');
      var m = find();
      if (m.length > 1) fail_('This phone number is on more than one row. Correct the sheet first.');
      if (m.length) {
        var cell = s.getRange(m[0].row, 9);
        var was = String(cell.getValue());
        if (was.indexOf(text) < 0) cell.setValue(cell_(was ? was + '\n\n' + text : text));
      } else {
        if (handlers_(s).indexOf(d.handler) < 0) fail_('Choose the outreach handler first.');
        var row = s.getLastRow() + 1;
        var day = new Date();
        day.setHours(0, 0, 0, 0);
        if (row > s.getMaxRows()) s.insertRowAfter(s.getMaxRows());
        s.getRange(row, 1, 1, 11).setValues([
          ['Clarity Compass', day, day, d.handler, cell_(c.t.name), Number(phone), '', cell_(c.t.city), text, 'Follow Up', ''],
        ]);
        s.getRange(row, 2, 1, 2).setNumberFormat('dd/mm/yyyy');
      }
      SpreadsheetApp.flush();
      m = find();
      if (m.length !== 1 || m[0].c[8].indexOf(text) < 0) fail_('The save could not be confirmed. Open the DF sheet and check this lead.');
      c.sent = text;
      c.rev++;
      put_('Clients', c);
      log_(me, 'Saved to DF sheet row ' + m[0].row);
      return { client: c, row: m[0].row, leads: dfRows_(s) };
    },
  },
};

/* ---------- DF Protocol sheet. Only Sector 1 is written to; Sectors 2 and 3 fill from it by formula. ---------- */

function df_() {
  var s = SpreadsheetApp.openById(DF_ID).getSheetByName(DF_TAB);
  var h = s ? s.getRange(1, 1, 1, 11).getDisplayValues()[0] : [];
  if (
    DF_HEAD.some(function (x, i) {
      return String(h[i] || '').trim().toLowerCase() !== x.toLowerCase();
    })
  ) {
    fail_('The columns in Sector 1 have changed, so nothing was read or saved. Check the headings.');
  }
  return s;
}
function dfRows_(s) {
  var n = s.getLastRow() - 1;
  if (n < 1) return [];
  return s
    .getRange(2, 1, n, 11)
    .getDisplayValues()
    .map(function (c, i) {
      return { row: i + 2, c: c };
    })
    .filter(function (l) {
      return l.c.some(Boolean);
    });
}
function handlers_(s) {
  var v = s.getRange(2, 4).getDataValidation();
  var a = v ? v.getCriteriaValues()[0] : null;
  return Array.isArray(a) ? a.map(String) : ['Gabriel', 'Jamuna', 'Khushi', 'Deepak', 'Anuthama'];
}

/* ---------- Clarity Compass Form Data subsheet in DF_Protocol_V2 ---------- */

var FORM_QUESTIONS_ = [
  ['who', 'Who is filling this in?', ['The student', 'A parent or guardian', 'Student and parent together']],
  ['stage', 'Where is the student now?', ['Class 9 or 10', 'Class 11 or 12', 'In college', 'Finished college']],
  [
    'need',
    'Which one is closest to your main question?',
    [
      'Choosing a stream or subjects',
      'Choosing a course or college',
      'Too many options, and we cannot decide',
      'We do not know what would suit the student',
      'Whether to study abroad',
      'The present course does not feel right',
      'Getting ready for a job',
    ],
  ],
  [
    'why',
    'Why are you looking at this now?',
    [
      'Results or admissions are close',
      'We see it differently at home',
      'A form or fee is due soon',
      'An earlier choice did not work out',
      'No hurry, we want to plan early',
    ],
  ],
  ['s1', 'Can name two or three careers that would suit'],
  ['s2', 'Knows own strengths, with examples'],
  ['s3', 'We know what the next step is after the present class or course.'],
  ['s4', 'Everyone at home broadly agrees on the direction.'],
  ['s5', 'We have spoken at home about what we can spend on education.'],
  ['s6', 'This decision is causing worry or arguments at home.'],
  ['decide', 'Who will take the final decision?', ['The student', 'Mother', 'Father', 'Both parents', 'The whole family together', 'Another relative or sponsor']],
  ['pay', 'If you take up paid guidance later, who would pay for it?', ['Parents', 'The student', 'Parents and student together', 'Another relative or sponsor', 'We have not discussed it']],
  ['when', 'By when do you need to decide?', ['Within a month', 'In 1 to 3 months', 'In 3 to 12 months', 'More than a year away', 'Not sure']],
  ['tried', 'What have you tried so far?', ['Nothing yet', 'Friends, relatives or the internet', 'A teacher or school counsellor', 'A paid counsellor or consultant', 'A career test']],
  [
    'want',
    'What would help you most?',
    ['A clear picture of the student\'s strengths', 'A shortlist of careers that suit', 'A written plan we can follow', 'Someone to guide us for some months', 'Help to reach agreement at home'],
  ],
  [
    'open',
    'If the first call is useful, how would you feel about a paid assessment?',
    ['Open to it', 'I would like to know the cost first', 'We would have to discuss it at home', 'We want only free guidance for now'],
  ],
  ['join', 'Who can join the first call?', ['Student and parent', 'Parent only', 'Student only']],
];
var FORM_KEYS_ = FORM_QUESTIONS_.map(function (q) {
  return q[0];
});
var FORM_QMAP_ = {};
FORM_QUESTIONS_.forEach(function (q) {
  FORM_QMAP_[q[0]] = q;
});

var FORM_COLUMNS_ = [
  { key: 'who', label: 'Who is filling this in?' },
  { key: 'name', label: 'What should we call you?', text: true },
  { key: 'phone', label: 'What is your WhatsApp or phone number?', text: true },
  { key: 'stage', label: 'Where is the student now?' },
  { key: 'city', label: 'Which town or city are you in?', text: true },
  { key: 'need', label: 'Which one is closest to your main question?' },
  { key: 'words', label: 'In your own words, what is worrying or confusing you most?', text: true },
  { key: 'why', label: 'Why are you looking at this now?' },
  { key: 's1', label: 'Can name two or three careers that would suit' },
  { key: 's2', label: 'Knows own strengths, with examples' },
  { key: 's3', label: 'We know what the next step is after the present class or course.' },
  { key: 's4', label: 'Everyone at home broadly agrees on the direction.' },
  { key: 's5', label: 'We have spoken at home about what we can spend on education.' },
  { key: 's6', label: 'This decision is causing worry or arguments at home.' },
  { key: 'decide', label: 'Who will take the final decision?' },
  { key: 'pay', label: 'If you take up paid guidance later, who would pay for it?' },
  { key: 'join', label: 'Who can join the first call?' },
  { key: 'when', label: 'By when do you need to decide?' },
  { key: 'tried', label: 'What have you tried so far?' },
  { key: 'want', label: 'What would help you most?' },
  { key: 'open', label: 'If the first call is useful, how would you feel about a paid assessment?' },
  { key: 'hope', label: 'What would make the first call worth your time?', text: true },
];

var FORM_HEADERS_ = FORM_COLUMNS_.map(function (col) {
  return col.label;
}).concat(['Where to Start', 'Talk About at Home', 'Suggested Offer', 'Readiness', 'Take Care Flags', 'Client ID', 'Updated']);
var FORM_ID_COL_ = FORM_HEADERS_.length - 1;

function formSheet_() {
  var ss = SpreadsheetApp.openById(DF_ID);
  var s = ss.getSheetByName(FORM_TAB);
  if (!s) s = ss.insertSheet(FORM_TAB);
  if (s.getLastRow() === 0 || s.getLastColumn() !== FORM_HEADERS_.length || String(s.getRange(1, 1).getValue()) !== FORM_HEADERS_[0]) {
    s.getRange(1, 1, 1, FORM_HEADERS_.length).setValues([FORM_HEADERS_]);
    if (s.getLastColumn() > FORM_HEADERS_.length) {
      s.getRange(1, FORM_HEADERS_.length + 1, 1, s.getLastColumn() - FORM_HEADERS_.length).clearContent();
    }
  }
  return s;
}

function formRowOf_(s, id) {
  var n = s.getLastRow() - 1;
  if (n < 1) return 0;
  var i = s
    .getRange(2, FORM_ID_COL_, n, 1)
    .getValues()
    .map(function (r) {
      return String(r[0]);
    })
    .indexOf(String(id));
  return i < 0 ? 0 : i + 2;
}

function answerValue_(key, val) {
  if (!val) return 'To discuss on the call';
  var q = FORM_QMAP_[key];
  if (!q) return '';
  return q[2] ? q[2][val - 1] || '' : val;
}

function syncFormSheet_(c) {
  var s = formSheet_();
  var rpt = c.report || {};
  var rowVals = FORM_COLUMNS_.map(function (col) {
    if (col.text) {
      var tv = (c.t && c.t[col.key]) || '';
      if (!tv && (col.key === 'words' || col.key === 'hope')) return 'To discuss on the call';
      return cell_(tv);
    }
    return cell_(answerValue_(col.key, c.a && c.a[col.key]));
  }).concat([
    cell_(rpt.start || ''),
    cell_(rpt.talk || ''),
    cell_(rpt.offer || (c.n && c.n.offer) || ''),
    cell_(rpt.ready || (c.n && c.n.ready) || ''),
    cell_(rpt.flags || ''),
    c.id,
    new Date(),
  ]);
  var row = formRowOf_(s, c.id) || s.getLastRow() + 1;
  if (row > s.getMaxRows()) s.insertRowAfter(s.getMaxRows());
  s.getRange(row, 1, 1, rowVals.length).setValues([rowVals]);
  s.getRange(row, FORM_HEADERS_.length).setNumberFormat('dd/mm/yyyy hh:mm');
}

function delFormRow_(id) {
  var ss = SpreadsheetApp.openById(DF_ID);
  var s = ss.getSheetByName(FORM_TAB);
  if (!s) return;
  var r = formRowOf_(s, id);
  if (r) s.deleteRow(r);
}

/* ---------- Storage: one row per record, kept as JSON in column B ---------- */

function tab_(name) {
  return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('DATA_ID')).getSheetByName(name);
}
function all_(name) {
  var s = tab_(name);
  var n = s.getLastRow() - 1;
  return n < 1
    ? []
    : s
        .getRange(2, 2, n, 1)
        .getValues()
        .map(function (r) {
          return JSON.parse(r[0]);
        });
}
function get_(name, id) {
  return (
    all_(name).filter(function (x) {
      return x.id === id;
    })[0] || null
  );
}
function rowOf_(s, id) {
  var n = s.getLastRow() - 1;
  if (n < 1) return 0;
  var i = s
    .getRange(2, 1, n, 1)
    .getValues()
    .map(function (r) {
      return String(r[0]);
    })
    .indexOf(String(id));
  return i < 0 ? 0 : i + 2;
}
function put_(name, x) {
  var s = tab_(name);
  var j = JSON.stringify(x);
  if (j.length > 45000) fail_('This record is too long. Shorten the notes.');
  var row = rowOf_(s, x.id) || s.getLastRow() + 1;
  if (row > s.getMaxRows()) s.insertRowAfter(s.getMaxRows());
  s.getRange(row, 1, 1, 4).setValues([[x.id, j, cell_(x.name || ''), new Date()]]);
  return x;
}
function del_(name, id) {
  var s = tab_(name);
  var r = rowOf_(s, id);
  if (r) s.deleteRow(r);
  return true;
}
function log_(me, what) {
  tab_('Log').appendRow([id_(), JSON.stringify({ who: me.name, what: what }), cell_(me.name + ': ' + what), new Date()]);
}

/* ---------- Small helpers ---------- */

function sees_(me, c) {
  return me.admin || me.orgs.indexOf(c.org) >= 0;
}
function safe_(p) {
  return {
    id: p.id,
    name: p.name,
    email: p.email,
    role: p.role,
    df: p.df,
    orgs: p.orgs,
    admin: p.admin,
    leads: p.leads,
    active: p.active,
    given: p.hash ? p.given || 0 : 0,
    last: p.last || 0,
  };
}
function fail_(m) {
  var e = new Error(m);
  e.shown = m;
  throw e;
}
function str_(s, n) {
  return String(s === null || s === undefined ? '' : s)
    .trim()
    .slice(0, n);
}
function loginText_(p, code) {
  return (
    'Dear ' +
    p.name +
    ',\n\nWelcome to the team. These are your login details for the Clarity Compass team desk.\n\nLink: ' +
    (APP_URL || ScriptApp.getService().getUrl()) +
    '\nEmail: ' +
    p.email +
    '\nAccess code: ' +
    code +
    '\n\nKindly do not share the code with anyone, as the app holds details of students and families. If you lose it, ask your admin for a new one.\n\nRegards,\nSkillinum Falcon LLP'
  );
}
function pick_(o, keys, n) {
  var r = {};
  keys.forEach(function (k) {
    var v = str_(o && o[k], n);
    if (v) r[k] = v;
  });
  return r;
}
function ph_(s) {
  return String(s || '')
    .replace(/\D/g, '')
    .slice(-10);
}
function cell_(s) {
  s = String(s || '');
  return /^[=+\-@']/.test(s) ? "'" + s : s;
}
function id_() {
  return 'x' + Utilities.getUuid().replace(/-/g, '');
}
function hash_(s) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8));
}
function setCode_(p) {
  var abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  var c = '';
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid());
  for (var i = 0; i < 12; i++) c += abc.charAt(((b[i] + 256) % 256) % abc.length);
  p.salt = Utilities.getUuid();
  p.given = Date.now();
  p.last = 0;
  p.hash = hash_(p.salt + c);
  return c.replace(/(.{4})(?=.)/g, '$1-');
}
