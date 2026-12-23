// Section types, example resume and suggested phrases.
const uid = () => Math.random().toString(36).slice(2, 9);
const today = () => new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

// fields: [key, label, placeholder, wide?]
const KINDS = {
  summary: { title: 'Profile', text: 1, hint: 'Two to four sentences on who you are, what you are good at and what you want next.' },
  work: { title: 'Work experience', add: 'Add a job', desc: 'What you did and achieved', phrases: 1, f: [['a', 'Job title', 'Store manager'], ['b', 'Employer', 'Northside Market'], ['from', 'Start', 'Mar 2021'], ['to', 'End', 'Present'], ['c', 'City', 'Austin, TX']] },
  edu: { title: 'Education', add: 'Add a school', desc: 'Honors, subjects, activities', f: [['a', 'Degree or course', 'BA in Business'], ['b', 'School', 'State University'], ['from', 'Start', '2016'], ['to', 'End', '2020'], ['c', 'City', 'Austin, TX']] },
  skills: { title: 'Skills', add: 'Add a skill', rows: 1, f: [['a', 'Skill', 'Customer service']] },
  langs: { title: 'Languages', add: 'Add a language', rows: 1, f: [['a', 'Language', 'Spanish']] },
  certs: { title: 'Certificates', add: 'Add a certificate', desc: 'Details', f: [['a', 'Certificate', 'Food Safety Manager'], ['b', 'Issued by', 'ServSafe'], ['to', 'Date', '2023']] },
  projects: { title: 'Projects', add: 'Add a project', desc: 'What it was and your part in it', f: [['a', 'Project', 'Neighborhood website'], ['b', 'Role or tools', 'Designer'], ['from', 'Start', '2022'], ['to', 'End', '2023']] },
  vol: { title: 'Volunteering', add: 'Add a role', desc: 'What you did', f: [['a', 'Role', 'Youth coach'], ['b', 'Organization', 'City Soccer Club'], ['from', 'Start', '2019'], ['to', 'End', 'Present'], ['c', 'City', '']] },
  refs: { title: 'References', add: 'Add a reference', desc: 'Phone, email or a note', f: [['a', 'Name', 'Full name'], ['b', 'Company or role', 'Manager, Northside Market']] },
  hobbies: { title: 'Interests', text: 1, hint: 'A few interests that say something about you.' },
  custom: { title: 'Custom section', add: 'Add an entry', desc: 'Description', multi: 1, f: [['a', 'Title', ''], ['b', 'Subtitle', ''], ['from', 'Start', ''], ['to', 'End', ''], ['c', 'City', '']] },
};
const LANG_LEVELS = ['', 'Native', 'Fluent', 'Advanced', 'Intermediate', 'Basic'];
const section = (k, o = {}) => ({ id: uid(), k, title: KINDS[k].title, ...(KINDS[k].text ? { html: '' } : { items: [] }), ...o });
const li = (...a) => '<ul>' + a.map(x => `<li>${x}</li>`).join('') + '</ul>';

function blankResume(tpl) {
  return { id: uid(), name: 'My resume', updated: Date.now(), tpl, accent: '', font: '', size: 1, gap: 1, paper: /-(US|CA|MX|PH)$/i.test(navigator.language) ? 'letter' : 'a4', skill: '', photoOn: true,
    d: { name: '', title: '', email: '', phone: '', city: '', site: '', linkedin: '', extra: '', photo: '' },
    sections: [section('summary'), section('work'), section('edu'), section('skills')], letter: { date: '', to: '', role: '', company: '', address: '', subject: '', html: '', sign: '' } };
}
function sampleResume(tpl) {
  const r = blankResume(tpl), it = o => ({ id: uid(), a: '', b: '', c: '', from: '', to: '', html: '', ...o });
  return Object.assign(r, { name: 'Example resume', d: { ...r.d, name: 'Maya Okafor', title: 'Restaurant Operations Manager', email: 'maya.okafor@example.com', phone: '(512) 555-0148', city: 'Austin, TX', linkedin: 'linkedin.com/in/example', photo: SAMPLE_PHOTO },
    sections: [
      section('summary', { html: '<p>Operations manager with nine years in busy restaurants, from the host stand to running three locations. Known for calm service, tidy numbers and teams that stay. Looking for a regional role with room to train new managers.</p>' }),
      section('work', { items: [
        it({ a: 'Operations Manager', b: 'Juniper & Salt', c: 'Austin, TX', from: 'Mar 2021', to: 'Present', html: li('Run daily operations for <b>three locations</b> and a team of 64', 'Cut food waste by 22% in one year with a shared prep plan', 'Built a six-week training course now used for every new shift lead') }),
        it({ a: 'Assistant Manager', b: 'Copper Kettle', c: 'Austin, TX', from: 'Jun 2018', to: 'Feb 2021', html: li('Scheduled 28 staff and kept labor cost under target for ten quarters', 'Moved ordering to a tablet system, saving about five hours a week') }),
        it({ a: 'Shift Lead', b: 'Harbor Street Cafe', c: 'San Antonio, TX', from: 'Aug 2015', to: 'May 2018', html: li('Led a team of eight on weekend brunch, up to 300 covers a day', 'Trained new servers on menu, allergens and till') })] }),
      section('edu', { items: [it({ a: 'BBA in Hospitality Management', b: 'Hill Country College', c: 'San Marcos, TX', from: '2011', to: '2015' })] }),
      section('skills', { items: [['Team leadership', 5], ['Scheduling', 5], ['Inventory', 4], ['Budgeting', 4], ['Food safety', 5], ['Hiring', 3]].map(([a, lv]) => it({ a, lv })) }),
      ...(tpl === 'lagoon' ? [] : [section('langs', { items: [it({ a: 'English', b: 'Native' }), it({ a: 'Spanish', b: 'Advanced' })] })]),
      ...(tpl === 'lagoon' ? [section('refs', { items: [it({ a: 'Priya Raman', b: 'Juniper & Salt', html: '<p>priya.raman@example.com</p><p>(512) 555-0162</p>' }), it({ a: 'Tom Alvarez', b: 'Copper Kettle', html: '<p>tom.alvarez@example.com</p>' })] })] : []),
      section('certs', { items: [it({ a: 'Food Protection Manager', b: 'State of Texas', to: '2024' })] })],
    letter: { date: today(), to: 'Hiring Manager', role: '', company: 'Lakeside Hospitality', address: 'Austin, TX', subject: 'Regional Operations Manager', html: '<p>Dear Hiring Manager,</p><p>I run daily operations for three restaurants in Austin, and I would like to bring that experience to your regional team.</p><p>Over the past four years I have cut food waste by 22%, kept a team of 64 staffed and trained, and built the course every new shift lead now takes. I enjoy the part of the job where a good system makes a hard Friday night feel easy.</p><p>I would welcome the chance to talk about how I could help your locations do the same. Thank you for your time.</p>', sign: 'Sincerely,\nMaya Okafor' } });
}
// A drawn portrait for the example, so no real person's photo is used.
const SAMPLE_PHOTO = (() => {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 320;
  const f = (col, fn) => { x.fillStyle = col; x.beginPath(); fn(); x.fill(); };
  f('#f3b64b', () => x.rect(0, 0, 320, 320)); f('#f7cb7a', () => x.arc(245, 70, 120, 0, 7));
  f('#2b1a16', () => x.ellipse(160, 135, 88, 94, 0, 0, 7)); f('#2b1a16', () => x.ellipse(160, 200, 80, 60, 0, 0, 7));
  f('#8a5236', () => x.rect(134, 180, 52, 70)); f('#0f6b5c', () => { x.moveTo(30, 320); x.bezierCurveTo(45, 235, 110, 240, 134, 228); x.lineTo(160, 262); x.lineTo(186, 228); x.bezierCurveTo(210, 240, 275, 235, 290, 320); });
  f('#a5653f', () => x.ellipse(160, 150, 55, 68, 0, 0, 7)); f('#2b1a16', () => { x.moveTo(100, 145); x.bezierCurveTo(98, 60, 222, 60, 220, 145); x.bezierCurveTo(205, 100, 160, 112, 140, 98); x.bezierCurveTo(128, 118, 108, 122, 100, 145); });
  f('#2b1a16', () => { x.arc(139, 148, 5, 0, 7); }); f('#2b1a16', () => { x.arc(181, 148, 5, 0, 7); });
  x.strokeStyle = '#5d2f1f'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); x.arc(160, 168, 20, .35, 2.8); x.stroke();
  return c.toDataURL('image/jpeg', .85);
})();

const PHRASES = {
  'Any job': ['Trained new team members and answered their day-to-day questions', 'Solved customer problems quickly and politely, in person and by phone', 'Kept accurate records and met every weekly deadline', 'Suggested a change to [process] that saved [number] hours a week', 'Trusted to open and close, handle cash and hold keys'],
  'Retail and sales': ['Helped [number] customers a day find the right product', 'Reached [number]% of my sales target in [year]', 'Kept shelves stocked and displays tidy during busy periods', 'Handled cash, cards and returns with no till differences', 'Built a base of repeat customers through friendly follow-up'],
  'Food and hospitality': ['Served up to [number] guests a shift while keeping service calm', 'Prepared food to recipe, on time and to food safety standards', 'Took orders, handled payments and looked after allergies', 'Cut waste by [number]% by checking stock and planning prep'],
  'Office and admin': ['Managed calendars, travel and meetings for [number] people', 'Answered phones and email and sent each request to the right person', 'Prepared reports, letters and presentations for managers', 'Set up a filing system that made records easier to find'],
  'Healthcare and care': ['Gave safe, respectful daily care to [number] patients or residents', 'Recorded vital signs, medication and changes accurately', 'Kept families informed and listened to their concerns', 'Followed infection control and privacy rules at all times'],
  'Teaching and childcare': ['Planned and taught lessons for groups of [number] children aged [ages]', 'Kept parents up to date on progress and behavior', 'Adapted activities for children who needed extra support', 'Created a safe, welcoming and well-organized classroom'],
  'Trades and construction': ['Completed [type of work] safely, on time and to code', 'Read plans, measured materials and prepared the site', 'Maintained tools and equipment and reported faults early', 'Worked with other trades to keep the project on schedule'],
  'Warehouse and driving': ['Picked, packed and checked [number] orders a shift', 'Drove [number] miles a week with a clean safety record', 'Operated a forklift and pallet jack safely', 'Checked deliveries against paperwork and reported damage'],
  'Tech': ['Built and shipped [feature], used by [number] people', 'Reduced page load time by [number]% by [change]', 'Fixed bugs, reviewed code and wrote automated tests', 'Supported [number] users and closed tickets within [time]'],
  'First job or student': ['Balanced studies with [number] hours of part-time work a week', 'Organized [event or project] with a team of [number]', 'Presented research on [topic] to a class of [number]', 'Volunteered regularly at [organization], helping with [task]'],
};

// Checklist behind the "how complete is it" meter: [points, test, advice, section to open]
const CHECKS = r => {
  const s = k => r.sections.filter(x => x.k === k && !x.off), w = s('work').flatMap(x => x.items).filter(itemFull), t = s('summary').map(x => richText(x.html)).join(' ');
  return [
    [10, has(r.d.name), 'Add your full name', 'd'], [8, has(r.d.title), 'Add the job title you want', 'd'], [8, has(r.d.email), 'Add your email', 'd'], [7, has(r.d.phone), 'Add your phone number', 'd'], [4, has(r.d.city), 'Add your city', 'd'],
    [13, t.length > 80, 'Write a short profile of two or three sentences', 'summary'], [15, w.length > 0, 'Add your most recent job', 'work'],
    [12, w.length > 0 && w.slice(0, 2).every(i => richLines(i.html).length >= 2), 'Give your recent jobs at least two bullet points', 'work'],
    [5, w.some(i => /\d/.test(richText(i.html))), 'Put a number in a job description, such as team size', 'work'],
    [8, s('edu').some(x => x.items.some(itemFull)), 'Add your education', 'edu'], [10, s('skills').some(x => x.items.filter(i => has(i.a)).length >= 4), 'List at least four skills', 'skills'],
  ];
};
