import fs from 'fs';

const file = 'src/components/AdminPanel.tsx';
let content = fs.readFileSync(file, 'utf8');

// Header wrapper
content = content.replace(/<header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-8 sticky top-0 z-20 shadow-sm backdrop-blur-sm bg-white\/90">/g, 
  '<header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 sticky top-0 z-20 shadow-sm backdrop-blur-sm bg-white/90">');

// Tables
content = content.replace(/className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden"/g, 
  'className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden"');
content = content.replace(/className="bg-white rounded border border-slate-200 overflow-hidden shadow-sm"/g, 
  'className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm"');
content = content.replace(/className="bg-white p-6 rounded-xl shadow-sm border border-gray-100"/g, 
  'className="bg-white p-6 rounded-xl shadow-sm border border-slate-200"');
content = content.replace(/className="bg-white p-5 rounded border border-slate-200 shadow-sm hover:shadow-md transition-shadow"/g, 
  'className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow"');

// Table headers
content = content.replace(/className="px-4 py-3 font-semibold text-slate-500/g, 
  'className="px-4 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider');

// Buttons
content = content.replace(/className="bg-indigo-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-indigo-700 shadow-sm flex items-center gap-2"/g, 
  'className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 hover:shadow-lg hover:shadow-indigo-200 transition-all flex items-center gap-2"');

content = content.replace(/className="px-4 py-2 border border-slate-200 rounded text-sm font-medium flex items-center gap-2 hover:bg-slate-50 text-slate-600"/g, 
  'className="px-4 py-2 border border-slate-200 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-slate-50 hover:border-indigo-300 hover:text-indigo-600 transition-all text-slate-600"');

// View wrappers
content = content.replace(/className="space-y-6"/g, 'className="space-y-6 animate-in fade-in duration-300"');

fs.writeFileSync(file, content);
console.log('Updated AdminPanel.tsx UI classes');
