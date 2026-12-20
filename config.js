/* My Career Journey — configuration.
 *
 * TEMPLATE RULE: everything generic (section list, field lists, colours) lives
 * here and in app.js. Personal content for this copy lives ONLY in PROFILE below.
 * A later commercial version changes PROFILE, THEME and the SECTIONS labels.
 */

const THEME = {
  gold: '#c9a227',
  goldLight: '#f3d978',
  ink: '#0d0d10',
  card: '#17171d',
  text: '#f4efe3',
  muted: '#a9a195'
};

/* Instance profile. Name, photo, GPA details and Daddy's message are entered by the owner in Settings
 * and stored only on that device. The private message is NOT in this public code.
 * gpa is fixed for this copy. */
/* Cash App payment links for paid members. Paste the two links here.
 * Empty = the Subscribe button stays off. */
const PAY_LINKS = {
  monthly: '',  // Cash App link for $12.99/month
  yearly: '',   // Cash App link for $99.99/year
  // Stripe placeholders: switched off until Stripe is set up. Payment links only, never keys.
  stripeMonthly: '',
  stripeYearly: ''
};

const PROFILE = {
  gpa: '4.0',
  fatherName: 'Daddy'
};

/* Sections. kind: 'list' (default), 'single' (one editable document),
 * 'messages' (notes from the contributor). sort: 'asc' | 'desc' by date.
 * Field t: 'date' | 'area' (multi-line) | 'select' (needs options). The first field is the title. */
const SECTIONS = [
  { key: 'journey', title: 'My Journey', blurb: 'The milestones, in order from the first step to today.', sort: 'asc',
    fields: [
      { k: 'title', l: 'Milestone' }, { k: 'date', l: 'Date', t: 'date' }, { k: 'detail', l: 'Details', t: 'area' }
    ] },
  { key: 'performances', title: 'My Performances', blurb: 'Every performance: date, title, role and venue.', sort: 'desc',
    fields: [
      { k: 'title', l: 'Title' }, { k: 'date', l: 'Date', t: 'date' }, { k: 'role', l: 'Role' },
      { k: 'venue', l: 'Venue' }, { k: 'notes', l: 'Notes', t: 'area' }
    ] },
  { key: 'videos', title: 'My Videos', blurb: 'Upload and organise video clips by folder.', sort: 'desc',
    fields: [
      { k: 'title', l: 'Title' }, { k: 'date', l: 'Date', t: 'date' }, { k: 'category', l: 'Folder / category' },
      { k: 'notes', l: 'Notes', t: 'area' }
    ] },
  { key: 'gallery', title: 'My Gallery', blurb: 'Photos, organised by album.', sort: 'desc',
    fields: [
      { k: 'title', l: 'Caption' }, { k: 'date', l: 'Date', t: 'date' }, { k: 'category', l: 'Album' }
    ] },
  { key: 'achievements', title: 'My Achievements', blurb: 'Awards, honours and milestones. The GPA is featured at the top.', sort: 'desc',
    fields: [
      { k: 'title', l: 'Achievement' }, { k: 'date', l: 'Date', t: 'date' }, { k: 'detail', l: 'Details', t: 'area' }
    ] },
  { key: 'press', title: 'My Press', blurb: 'Articles, interviews and programmes. Attach the file or link.', sort: 'desc',
    fields: [
      { k: 'title', l: 'Headline' }, { k: 'date', l: 'Date', t: 'date' },
      { k: 'kind', l: 'Type', t: 'select', options: ['Article', 'Interview', 'Programme', 'Certificate', 'Other'] },
      { k: 'outlet', l: 'Outlet / programme' }, { k: 'notes', l: 'Notes', t: 'area' }
    ] },
  { key: 'upcoming', title: 'My Upcoming Shows', blurb: 'Coming up, soonest first.', sort: 'asc',
    fields: [
      { k: 'title', l: 'Show' }, { k: 'date', l: 'Date', t: 'date' }, { k: 'venue', l: 'Venue' },
      { k: 'role', l: 'Role' }, { k: 'notes', l: 'Notes', t: 'area' }
    ] },
  { key: 'resume', title: 'My Professional Resume', blurb: 'One editable resume. Keep it current.', kind: 'single',
    fields: [
      { k: 'title', l: 'Full name' }, { k: 'headline', l: 'Headline' }, { k: 'summary', l: 'Summary', t: 'area' },
      { k: 'experience', l: 'Experience', t: 'area' }, { k: 'training', l: 'Training', t: 'area' },
      { k: 'education', l: 'Education', t: 'area' }, { k: 'skills', l: 'Skills', t: 'area' }
    ] },
  { key: 'showreel', title: 'My Showreel', blurb: 'Your best clips in one place.', sort: 'desc',
    fields: [
      { k: 'title', l: 'Reel / clip' }, { k: 'date', l: 'Date', t: 'date' }, { k: 'notes', l: 'Notes', t: 'area' }
    ] },
  { key: 'opportunities', title: 'My Opportunities', blurb: 'Auditions, callbacks, follow-ups and contacts.', sort: 'asc',
    fields: [
      { k: 'title', l: 'Opportunity' }, { k: 'date', l: 'Date', t: 'date' },
      { k: 'type', l: 'Type', t: 'select', options: ['Audition', 'Callback', 'Follow-up', 'Contact', 'Other'] },
      { k: 'status', l: 'Status', t: 'select', options: ['Open', 'Submitted', 'Callback', 'Booked', 'Closed'] },
      { k: 'contact', l: 'Contact person' }, { k: 'notes', l: 'Notes', t: 'area' }
    ] },
  { key: 'corner', title: "Daddy's Corner", blurb: 'Private messages from your father.', sort: 'desc',
    fields: [
      { k: 'title', l: 'Subject' }, { k: 'body', l: 'Message', t: 'area' }
    ] },
  { key: 'portfolio', title: 'My Professional Portfolio', blurb: 'Choose approved items, then save as PDF or share.', kind: 'portfolio' }
];
