import fs from 'fs';

const file = 'src/components/AdminPanel.tsx';
let content = fs.readFileSync(file, 'utf8');

// Replace gray with slate for consistency
content = content.replace(/gray-/g, 'slate-');

// Update all table headers to be professional
content = content.replace(/<th className="px-6 py-3 font-medium text-slate-500/g, '<th className="px-6 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider');
content = content.replace(/<th className="px-4 py-3 font-medium text-slate-500/g, '<th className="px-4 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider');
content = content.replace(/<th className="px-4 py-3 font-semibold text-slate-500/g, '<th className="px-4 py-3 font-bold text-slate-600 text-xs uppercase tracking-wider');
content = content.replace(/<th className="text-left pb-4 font-semibold text-slate-500/g, '<th className="text-left pb-4 font-bold text-slate-600 text-xs uppercase tracking-wider');
content = content.replace(/<th className="text-right pb-4 font-semibold text-slate-500/g, '<th className="text-right pb-4 font-bold text-slate-600 text-xs uppercase tracking-wider');

// Update buttons
content = content.replace(/className="bg-indigo-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-indigo-700"/g, 'className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 hover:shadow-lg hover:shadow-indigo-200 transition-all flex items-center gap-2"');
content = content.replace(/className="bg-white border border-slate-300 text-slate-700 px-4 py-2 rounded text-sm font-medium hover:bg-slate-50 flex items-center gap-2"/g, 'className="bg-white border border-slate-200 text-slate-700 px-4 py-2 rounded-lg text-sm font-bold hover:bg-slate-50 hover:border-indigo-300 hover:text-indigo-600 transition-all flex items-center gap-2"');

// Update inputs
content = content.replace(/className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"/g, 'className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all font-mono"');

fs.writeFileSync(file, content);
console.log('Updated more UI classes');
