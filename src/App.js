        import React, { useState, useMemo, useEffect } from 'react';
import { BookOpen, Folder, Download, Loader, Menu, X, Search } from 'lucide-react';
import Analytics from './Analytics';
import TutorBot from './TutorBot';
import { supabase } from './supabaseClient';

const trackEvent = async (eventType, subject = null, grade = null) => {
  try {
    await supabase.from('analytics').insert([{ event_type: eventType, subject, grade, timestamp: new Date() }]);
  } catch (error) {
    console.error('Analytics error:', error);
  }
};

const PRIMARY_SUBJECTS = ['English', 'Mathematics', 'Science', 'Social Studies', 'CTS', 'Special paper 1', 'Special paper 2'];
const JUNIOR_SUBJECTS = [
  'Art & Design', 'Agriculture Science', 'Business Studies', 'Cinyanja', 'Civics', 'Design & Technology',
  'English', 'French', 'Geography', 'Home Economics', 'History', 'ICT', 'Mathematics', 'Musical Art Education',
  'Office Practice', 'Physical Education', 'Religious Education', 'Science', 'Social Studies'
];
const SENIOR_SUBJECTS = [
  'English', 'Mathematics', 'Biology', 'Chemistry', 'Physics', 'Accounts', 'Commerce', 'Science', 'Civics',
  'Geography', 'History', 'Computer Studies', 'Additional Maths', 'Art & Design', 'Cinyanja', 'French',
  'Metal Work', 'Musical Art Education', 'Physical Education', 'Religious Education (2046)',
  'Religious Education (2044)', 'Wood Work', 'Home Management', 'Geometrical & Mechanical Drawing', 'Food Nutrition'
];

// id is what goes in the Supabase "grade" column. Forms use 104 and 106 so they never clash with grades.
// TODO: replace the Grade 6, Form 4 and Form 6 subject lists with the new syllabus subjects.
const LEVELS = [
  { id: 6, name: 'Grade 6', group: 'New curriculum', note: 'Primary School Leaving, first exams 2028', subjects: PRIMARY_SUBJECTS },
  { id: 104, name: 'Form 4', group: 'New curriculum', note: 'School Certificate (O Level), first exams 2028', subjects: SENIOR_SUBJECTS },
  { id: 106, name: 'Form 6', group: 'New curriculum', note: 'A Level', subjects: SENIOR_SUBJECTS },
  { id: 7, name: 'Grade 7', group: 'Old curriculum', note: 'Primary School Leaving', subjects: PRIMARY_SUBJECTS },
  { id: 9, name: 'Grade 9', group: 'Old curriculum', note: 'Junior Secondary (past papers archive)', subjects: JUNIOR_SUBJECTS },
  { id: 12, name: 'Grade 12', group: 'Old curriculum', note: 'School Certificate', subjects: SENIOR_SUBJECTS }
];

const LINKS = [['home', 'Home'], ['grades', 'Past papers'], ['about', 'About'], ['contact', 'Contact'], ['analytics', 'Analytics']];
const EMAIL = 'benardmusonda11@gmail.com';
const PHONE = '+260 764 877 770';

function Layout({ view, go, children }) {
  const [open, setOpen] = useState(false);
  const links = LINKS.map(([id, label]) => (
    <button key={id} onClick={() => { go(id); setOpen(false); }}
      className={`text-left font-semibold py-1 border-b-2 ${view === id ? 'border-green-800 text-green-900' : 'border-transparent text-gray-600 hover:text-gray-900'}`}>
      {label}
    </button>
  ));
  return (
    <div className="min-h-screen bg-white flex flex-col">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <button onClick={() => go('home')} className="flex items-center gap-2">
            <img src="/past_paper_hub.png" alt="" className="h-10 w-auto" />
            <span className="font-bold text-gray-900">Past Paper Hub</span>
          </button>
          <nav className="hidden md:flex gap-6">{links}</nav>
          <button onClick={() => setOpen(!open)} aria-label="Menu" className="md:hidden text-gray-900 p-2">
            {open ? <X /> : <Menu />}
          </button>
        </div>
        {open && <nav className="md:hidden flex flex-col gap-3 px-4 pb-4">{links}</nav>}
      </header>
      <main className="flex-grow max-w-5xl w-full mx-auto px-4 py-6 sm:py-10">{children}</main>
      <footer className="border-t border-gray-200 text-gray-600">
        <div className="max-w-5xl mx-auto px-4 pt-6 pb-24 flex flex-col md:flex-row justify-between gap-4">
          <p>Free ECZ past papers for Zambian students.</p>
          <div className="flex flex-col md:items-end">
            <a href={`mailto:${EMAIL}`} className="hover:text-gray-900">{EMAIL}</a>
            <a href="tel:+260764877770" className="hover:text-gray-900">{PHONE}</a>
            <span>© {new Date().getFullYear()} Past Paper Hub, Lusaka</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function LevelPicker({ onPick }) {
  return ['New curriculum', 'Old curriculum'].map(group => (
    <section key={group} className="max-w-md mx-auto mb-8">
      <h2 className="text-center text-sm font-semibold text-gray-500 mb-3">{group}</h2>
      <div className="flex flex-col gap-3">
        {LEVELS.filter(l => l.group === group).map(l => (
          <button key={l.id} onClick={() => onPick(l.id)}
            className="w-full bg-green-900 hover:bg-green-800 text-white rounded-xl py-4 px-4 text-center focus:outline-none focus:ring-4 focus:ring-amber-300">
            <span className="block text-2xl font-bold">{l.name}</span>
            <span className="block text-sm text-green-100">{l.note}</span>
          </button>
        ))}
      </div>
    </section>
  ));
}

function PastPaperHub() {
  const [view, setView] = useState('home');
  const [grade, setGrade] = useState(null);
  const [subject, setSubject] = useState(null);
  const [year, setYear] = useState('');
  const [query, setQuery] = useState('');
  const [papers, setPapers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const level = LEVELS.find(l => l.id === grade);
  const go = (next) => { setView(next); setGrade(null); setSubject(null); setQuery(''); };
  const pickLevel = (id) => { setGrade(id); setQuery(''); setView('subjects'); };

  useEffect(() => {
    if (['home', 'about', 'contact', 'grades'].includes(view)) trackEvent('page_view');
  }, [view]);

  const fetchPapers = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error } = await supabase.from('past_papers').select('*')
        .eq('grade', grade).eq('subject', subject).order('year', { ascending: false });
      if (error) throw error;
      setPapers(data || []);
    } catch (err) {
      setError('Papers did not load. Check your connection and try again.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (view === 'papers' && grade && subject) fetchPapers();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, grade, subject]);

  const years = useMemo(() => [...new Set(papers.map(p => p.year))].sort((a, b) => b - a), [papers]);
  const shown = year ? papers.filter(p => p.year === Number(year)) : papers;

  const download = (paper) => {
    trackEvent('download', subject, grade);
    window.open(`${paper.file_url}?download=`, '_blank');
  };

  if (view === 'analytics') {
    return <Analytics setCurrentView={setView} setSelectedGrade={setGrade} setSelectedSubject={setSubject} />;
  }

  let page;
  if (view === 'home' || view === 'grades') {
    page = (
      <>
        <h1 className="text-center text-2xl sm:text-4xl font-bold text-gray-900 mb-2">ECZ past papers, free to download</h1>
        <p className="text-center text-gray-600 mb-8">Choose your exam to start.</p>
        <LevelPicker onPick={pickLevel} />
      </>
    );
  } else if (view === 'about') {
    page = (
      <div className="max-w-2xl space-y-4 text-lg text-gray-700">
        <h1 className="text-4xl font-bold text-green-900">About Past Paper Hub</h1>
        <p>Past papers are often scattered and hard to find. Past Paper Hub puts them in one free place so every Zambian student can practise before the real exam.</p>
        <p>We cover both the old curriculum and the new 2023 curriculum.</p>
      </div>
    );
  } else if (view === 'contact') {
    page = (
      <div className="max-w-2xl space-y-3 text-gray-700">
        <h1 className="text-4xl font-bold text-green-900">Contact us</h1>
        <p>Email: <a className="text-green-800 underline" href={`mailto:${EMAIL}`}>{EMAIL}</a></p>
        <p>Phone: <a className="text-green-800 underline" href="tel:+260764877770">{PHONE}</a></p>
        <p>Built by Benard Musonda, a second-year Computer Science student at the University of Zambia. Get in touch to contribute papers, report bugs or collaborate.</p>
      </div>
    );
  } else if (view === 'subjects' && level) {
    const matches = level.subjects.filter(s => s.toLowerCase().includes(query.toLowerCase()));
    page = (
      <>
        <button onClick={() => go('grades')} className="text-green-800 font-semibold mb-4">Back to exams</button>
        <h1 className="text-2xl sm:text-3xl font-bold text-green-900 mb-4">{level.name} subjects</h1>
        <label className="flex items-center gap-2 bg-white border border-slate-300 rounded-lg px-3 mb-5">
          <Search size={18} className="text-gray-400" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search subjects" className="w-full py-3 outline-none" />
        </label>
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
          {matches.map(s => (
            <button key={s} onClick={() => { setSubject(s); setPapers([]); setYear(''); setView('papers'); }}
              className="flex items-center gap-3 text-left bg-white border border-slate-200 rounded-lg p-4 hover:border-green-900">
              <Folder className="text-amber-500 flex-shrink-0" />
              <span className="font-semibold text-gray-900">{s}</span>
            </button>
          ))}
        </div>
        {matches.length === 0 && <p className="text-gray-500">No subject matches “{query}”.</p>}
      </>
    );
  } else {
    page = (
      <>
        <button onClick={() => { setSubject(null); setView('subjects'); }} className="text-green-800 font-semibold mb-4">Back to subjects</button>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-green-900">{level?.name} {subject}</h1>
          {years.length > 0 && (
            <select value={year} onChange={e => setYear(e.target.value)} aria-label="Year" className="px-4 py-2 border border-slate-300 rounded-lg bg-white">
              <option value="">All years</option>
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          )}
        </div>
        {loading && <Loader size={36} className="mx-auto text-green-900 animate-spin" />}
        {error && (
          <p className="text-red-600">{error} <button onClick={fetchPapers} className="underline">Try again</button></p>
        )}
        {!loading && !error && shown.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <BookOpen size={48} className="mx-auto text-gray-300 mb-3" />
            <p>No papers here yet. Have one? Send it to <a className="underline" href={`mailto:${EMAIL}`}>{EMAIL}</a>.</p>
          </div>
        )}
        {!loading && !error && shown.length > 0 && (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white">
            {shown.map(paper => (
              <button key={paper.id} onClick={() => download(paper)} className="w-full flex items-center justify-between gap-3 px-4 py-4 text-left hover:bg-amber-50">
                <span className="font-semibold text-green-900">{paper.year} {paper.paper_type}</span>
                <Download size={18} className="text-gray-500" />
              </button>
            ))}
          </div>
        )}
      </>
    );
  }

  return <Layout view={view === 'subjects' || view === 'papers' ? 'grades' : view} go={go}>{page}</Layout>;
}

export default function App() {
  return (
    <>
      <PastPaperHub />
      <TutorBot />
    </>
  );
}
