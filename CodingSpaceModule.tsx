import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { cpp } from '@codemirror/lang-cpp';
import { python } from '@codemirror/lang-python';
import { java } from '@codemirror/lang-java';
import { javascript } from '@codemirror/lang-javascript';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { sql } from '@codemirror/lang-sql';
import { oneDark } from '@codemirror/theme-one-dark';
import {
  Bot,
  Check,
  Copy,
  Download,
  Eraser,
  FileCode2,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Terminal,
  Trash2,
} from 'lucide-react';
import { CodingLanguage } from '../types/horizon';
import { useHorizon } from '../context/HorizonContext';
import { buildLocalChatbotReply } from '../lib/freeChatbotFallback';
import { ClientRunResult, runClientCode } from '../lib/clientCodeRunner';

interface ScratchTab {
  id: string;
  name: string;
  language: CodingLanguage;
  code: string;
  stdin: string;
}

const LANGUAGE_META: {
  id: CodingLanguage;
  label: string;
  ext: string;
  modeNote: string;
}[] = [
  { id: 'python', label: 'Python', ext: 'py', modeNote: 'Client Python Interpreter (input/print)' },
  { id: 'javascript', label: 'JavaScript', ext: 'js', modeNote: 'Browser Web Worker (console.log/stdin)' },
  { id: 'sql', label: 'SQL (SQLite)', ext: 'sql', modeNote: 'In-browser SQLite WASM' },
  { id: 'cpp', label: 'C++', ext: 'cpp', modeNote: 'Client C++ Simulator (cout/stdin)' },
  { id: 'c', label: 'C', ext: 'c', modeNote: 'Client C Simulator (printf/stdin)' },
  { id: 'java', label: 'Java', ext: 'java', modeNote: 'Client Java Simulator (println/stdin)' },
  { id: 'html', label: 'HTML / JS', ext: 'html', modeNote: 'Live Sandboxed Preview' },
  { id: 'css', label: 'CSS', ext: 'css', modeNote: 'Live Card Preview' },
];

const STARTER_SNIPPETS: Record<CodingLanguage, string> = {
  python: `# Coding Space — Python I/O Scratchpad
# Test input() and print() functions:
name = input("Enter your name: ")
print(f"Hello, {name}! Welcome to HORIZON Coding Space.")

nums = [1, 2, 3, 4, 5]
print("Squares:", [x * x for x in nums])
`,
  javascript: `// Coding Space — JavaScript Scratchpad
const nums = [3, 7, 12, 18, 25];
const squares = nums.map((n) => n * n);

console.log("Input:", nums);
console.log("Squares:", squares);
console.log("Sum:", nums.reduce((a, b) => a + b, 0));
`,
  sql: `-- Coding Space — In-Browser SQLite Playground
CREATE TABLE learners (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  track TEXT NOT NULL,
  hours INTEGER NOT NULL
);

INSERT INTO learners (name, track, hours) VALUES
  ('Aarav', 'DSA & Coding', 18),
  ('Diya', 'Data Analytics', 24),
  ('Kabir', 'Cybersecurity', 15);

SELECT track, COUNT(*) AS members, SUM(hours) AS total_hours
FROM learners
GROUP BY track
ORDER BY total_hours DESC;
`,
  cpp: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> nums = {2, 4, 6, 8};
    int sum = 0;
    for (int x : nums) sum += x;
    cout << "Sum = " << sum << "\\n";
    return 0;
}
`,
  c: `#include <stdio.h>

int main(void) {
    int n = 5;
    int fact = 1;
    for (int i = 1; i <= n; i++) fact *= i;
    printf("Factorial(%d) = %d\\n", n, fact);
    return 0;
}
`,
  java: `public class Main {
    public static void main(String[] args) {
        String msg = "HORIZON Coding Space";
        System.out.println("Running: " + msg);
        int sum = 0;
        for (int i = 1; i <= 5; i++) sum += i;
        System.out.println("Sum 1..5 = " + sum);
    }
}
`,
  html: `<!DOCTYPE html>
<html>
  <head>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        font-family: system-ui, sans-serif;
        background: linear-gradient(135deg, #070817, #15193b);
        color: #f8fafc;
      }
      .card {
        padding: 24px 28px;
        border-radius: 18px;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(167, 139, 250, 0.35);
        text-align: center;
      }
      button {
        margin-top: 12px;
        padding: 8px 16px;
        border-radius: 999px;
        border: 0;
        background: #7c3aed;
        color: white;
        cursor: pointer;
      }
    </style>
  </head>
  <body>
    <div class="card">
      <h2>HORIZON Live Preview</h2>
      <p id="status">Edit HTML, CSS, or JS and hit Run.</p>
      <button onclick="document.getElementById('status').textContent = 'Interactive preview active!'">
        Test Click
      </button>
    </div>
  </body>
</html>`,
  css: `/* Coding Space — Live CSS Card Preview */
.preview-stage {
  min-height: 220px;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at top, #1e1b4b, #070817);
  padding: 24px;
  font-family: system-ui, sans-serif;
}

.glass-badge {
  padding: 20px 28px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(56, 189, 248, 0.45);
  color: #f8fafc;
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.4);
  text-align: center;
}
`,
};

function createDefaultTab(index = 1, lang: CodingLanguage = 'python'): ScratchTab {
  return {
    id: `tab_${Date.now().toString(36)}_${index}`,
    name: `scratch-${index}`,
    language: lang,
    code: STARTER_SNIPPETS[lang],
    stdin: 'StudentLearner\n100\n',
  };
}

export const CodingSpaceModule: React.FC = () => {
  const { user, preferences, pushToast } = useHorizon();
  const storageKey = `horizon_coding_space_tabs_${user?.uid || 'guest'}_v2`;

  const [tabs, setTabs] = useState<ScratchTab[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as ScratchTab[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [createDefaultTab(1, 'python'), createDefaultTab(2, 'javascript')];
  });

  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0]?.id || '');
  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [activeTabId, tabs]
  );

  const [fontSize, setFontSize] = useState<12 | 14 | 16>(14);
  const [showStdin, setShowStdin] = useState(true);
  const [copied, setCopied] = useState(false);
  const [output, setOutput] = useState<{
    status: 'idle' | 'running' | 'passed' | 'error';
    stdout: string;
    stderr: string;
    runtimeMs: number;
    executionLabel: string;
    sqlSets?: { columns: string[]; rows: unknown[][] }[];
    htmlPreview?: string;
  }>({
    status: 'idle',
    stdout: '',
    stderr: '',
    runtimeMs: 0,
    executionLabel: '',
  });

  const [aiHelperLoading, setAiHelperLoading] = useState(false);
  const [aiHelperText, setAiHelperText] = useState<string | null>(null);
  const [aiHelperProvider, setAiHelperProvider] = useState<string | null>(null);

  const runRef = useRef<() => void>(() => {});

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(tabs));
    } catch {
      // ignore
    }
  }, [storageKey, tabs]);

  const updateActiveTab = useCallback(
    (patch: Partial<ScratchTab>) => {
      if (!activeTab) return;
      setTabs((prev) => prev.map((t) => (t.id === activeTab.id ? { ...t, ...patch } : t)));
    },
    [activeTab]
  );

  const handleLanguageChange = (nextLang: CodingLanguage) => {
    if (!activeTab) return;
    const currentStarter = STARTER_SNIPPETS[activeTab.language]?.trim();
    const isUnedited = activeTab.code.trim() === '' || activeTab.code.trim() === currentStarter;
    updateActiveTab({
      language: nextLang,
      code: isUnedited ? STARTER_SNIPPETS[nextLang] : activeTab.code,
    });
    setOutput({ status: 'idle', stdout: '', stderr: '', runtimeMs: 0, executionLabel: '' });
  };

  const handleAddTab = () => {
    const next = createDefaultTab(tabs.length + 1, activeTab?.language || 'python');
    setTabs((prev) => [...prev, next]);
    setActiveTabId(next.id);
    setOutput({ status: 'idle', stdout: '', stderr: '', runtimeMs: 0, executionLabel: '' });
  };

  const handleCloseTab = (id: string) => {
    if (tabs.length <= 1) return;
    const filtered = tabs.filter((t) => t.id !== id);
    setTabs(filtered);
    if (activeTabId === id && filtered[0]) {
      setActiveTabId(filtered[0].id);
    }
  };

  const handleRunCode = useCallback(async () => {
    if (!activeTab) return;
    const { language, code, stdin } = activeTab;
    if (!code.trim()) {
      pushToast('Write some code before running.', 'info');
      return;
    }

    setOutput({ status: 'running', stdout: '', stderr: '', runtimeMs: 0, executionLabel: '' });

    try {
      const res = await runClientCode(language, code, stdin);
      setOutput({ ...res, status: res.status });
    } catch (err) {
      setOutput({
        status: 'error',
        stdout: '',
        stderr: err instanceof Error ? err.message : String(err),
        runtimeMs: 1,
        executionLabel: 'Client Runner',
      });
    }
  }, [activeTab, pushToast]);

  runRef.current = handleRunCode;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        runRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleDebugWithBot = async () => {
    if (!activeTab || !activeTab.code.trim()) return;
    setAiHelperLoading(true);
    setAiHelperText(null);

    const local = buildLocalChatbotReply({
      prompt: 'Debug and trace input/output execution for this scratchpad code',
      agentId: 'debug_bot',
      contextText: activeTab.code,
    });
    setAiHelperText(local.reply);
    setAiHelperProvider(local.providerLabel);
    setAiHelperLoading(false);
  };

  const editorExtension = useMemo(() => {
    const lang = activeTab?.language || 'python';
    switch (lang) {
      case 'cpp':
      case 'c':
        return cpp();
      case 'python':
        return python();
      case 'java':
        return java();
      case 'html':
        return html();
      case 'css':
        return css();
      case 'sql':
        return sql();
      case 'javascript':
      default:
        return javascript();
    }
  }, [activeTab?.language]);

  const langInfo = LANGUAGE_META.find((l) => l.id === activeTab?.language) || LANGUAGE_META[0];

  const handleCopy = async () => {
    if (!activeTab) return;
    try {
      await navigator.clipboard.writeText(activeTab.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      pushToast('Clipboard copy failed.', 'error');
    }
  };

  const handleDownload = () => {
    if (!activeTab) return;
    const blob = new Blob([activeTab.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTab.name.replace(/[^a-z0-9_-]/gi, '_')}.${langInfo.ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="glass-panel glass-panel-glow rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-violet-600/25 border border-cyan-400/30 flex items-center justify-center text-cyan-500 dark:text-cyan-300 shrink-0">
            <Terminal className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">
              Coding Space
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Instant in-browser code runner with full input (`stdin` / `input()`) &amp; output support (no questions, no grading).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeTab?.language || 'python'}
            onChange={(e) => handleLanguageChange(e.target.value as CodingLanguage)}
            aria-label="Coding Space language"
            className="px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-950/70 border border-slate-200 dark:border-white/10 text-xs font-medium"
          >
            {LANGUAGE_META.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.label}
              </option>
            ))}
          </select>

          <select
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value) as 12 | 14 | 16)}
            aria-label="Editor font size"
            className="px-2.5 py-2 rounded-xl bg-white/80 dark:bg-slate-950/70 border border-slate-200 dark:border-white/10 text-xs font-mono tabular-nums"
          >
            <option value={12}>12px</option>
            <option value={14}>14px</option>
            <option value={16}>16px</option>
          </select>

          <button
            type="button"
            onClick={() => setShowStdin((s) => !s)}
            className={`px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
              showStdin
                ? 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-600 dark:text-cyan-300'
                : 'glass-panel-subtle text-slate-600 dark:text-slate-300'
            }`}
          >
            Input (stdin)
          </button>

          <button
            type="button"
            disabled={output.status === 'running'}
            onClick={() => void handleRunCode()}
            className="btn-cosmic-primary inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-semibold disabled:opacity-50"
            title="Ctrl+Enter / Cmd+Enter"
          >
            {output.status === 'running' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>{output.status === 'running' ? 'Running...' : 'Run Code'}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {tabs.map((t) => {
          const isCurrent = t.id === activeTab?.id;
          return (
            <div
              key={t.id}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs border transition-colors ${
                isCurrent
                  ? 'glass-panel border-violet-400/50 text-slate-900 dark:text-white font-semibold'
                  : 'glass-panel-subtle border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <button
                type="button"
                onClick={() => setActiveTabId(t.id)}
                className="inline-flex items-center gap-1.5"
              >
                <FileCode2 className="w-3.5 h-3.5 text-cyan-500" />
                <span>
                  {t.name}.{LANGUAGE_META.find((l) => l.id === t.language)?.ext || 'txt'}
                </span>
              </button>
              {tabs.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleCloseTab(t.id)}
                  aria-label={`Close ${t.name}`}
                  className="text-slate-400 hover:text-rose-500 ml-0.5"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={handleAddTab}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl glass-panel-subtle text-xs font-medium text-cyan-600 dark:text-cyan-300 hover:border-cyan-400/50"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Tab</span>
        </button>
      </div>

      {/* Split Editor & Output */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Editor Pane */}
        <div className="lg:col-span-7 glass-panel glass-panel-glow rounded-3xl overflow-hidden flex flex-col border border-slate-200/80 dark:border-white/10">
          <div className="px-4 py-2.5 border-b border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={activeTab?.name || ''}
                onChange={(e) => updateActiveTab({ name: e.target.value.slice(0, 32) })}
                aria-label="Scratchpad tab name"
                className="px-2 py-0.5 rounded-lg bg-white/60 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs font-mono w-32"
              />
              <span className="text-[11px] text-slate-500 dark:text-slate-400">{langInfo.modeNote}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-panel-subtle text-[11px]"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-panel-subtle text-[11px]"
              >
                <Download className="w-3 h-3" />
                <span>Save File</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeTab) {
                    updateActiveTab({ code: STARTER_SNIPPETS[activeTab.language] });
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-panel-subtle text-[11px]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-[360px] text-left" style={{ fontSize: `${fontSize}px` }}>
            <CodeMirror
              value={activeTab?.code || ''}
              height="410px"
              theme={preferences.theme === 'dark' ? oneDark : 'light'}
              extensions={[editorExtension]}
              onChange={(val) => updateActiveTab({ code: val })}
            />
          </div>

          {showStdin && (
            <div className="p-3 border-t border-slate-200/70 dark:border-white/10 space-y-1.5 bg-slate-50/70 dark:bg-[#080b1f]">
              <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Standard Input (stdin / input() lines):
              </label>
              <textarea
                rows={3}
                value={activeTab?.stdin || ''}
                onChange={(e) => updateActiveTab({ stdin: e.target.value })}
                placeholder="Type input lines for input() / scanf / cin..."
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-white/10 text-xs font-mono"
              />
            </div>
          )}
        </div>

        {/* Output Pane */}
        <div className="lg:col-span-5 glass-panel glass-panel-glow rounded-3xl p-4 flex flex-col space-y-3 border border-slate-200/80 dark:border-white/10">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-white/10">
            <div className="min-w-0">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Execution Output &amp; I/O Terminal
              </h2>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {output.executionLabel
                  ? `${output.executionLabel}${output.runtimeMs ? ` · ${output.runtimeMs} ms` : ''}`
                  : 'Press Run Code or Ctrl+Enter'}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={aiHelperLoading}
                onClick={() => void handleDebugWithBot()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full glass-panel-subtle text-[11px] font-medium text-cyan-600 dark:text-cyan-300 hover:border-cyan-400/50"
              >
                <Bot className="w-3 h-3" />
                <span>Debugger Bot</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setOutput({ status: 'idle', stdout: '', stderr: '', runtimeMs: 0, executionLabel: '' })
                }
                aria-label="Clear output"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <Eraser className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {output.status === 'idle' && (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <Terminal className="w-7 h-7 text-violet-400/80" />
              <p className="font-medium text-slate-700 dark:text-slate-200">Ready for Execution</p>
              <p className="max-w-xs">
                Supports Python (`print` / `input`), JavaScript, SQL (`sql.js`), HTML, CSS, and C/C++/Java simulation instantly in your browser.
              </p>
            </div>
          )}

          {output.status === 'running' && (
            <div className="flex-1 flex items-center justify-center gap-2 py-12 text-xs text-cyan-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Running code...</span>
            </div>
          )}

          {output.htmlPreview && (
            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white min-h-[260px]">
              <iframe
                title="Coding Space Live Preview"
                sandbox=""
                srcDoc={output.htmlPreview}
                className="w-full h-[280px] border-0"
              />
            </div>
          )}

          {output.sqlSets && output.sqlSets.length > 0 && (
            <div className="space-y-3 overflow-auto max-h-[300px]">
              {output.sqlSets.map((set, sIdx) => (
                <div
                  key={sIdx}
                  className="rounded-2xl overflow-auto border border-slate-200/80 dark:border-white/10"
                >
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200">
                      <tr>
                        {set.columns.map((col, cIdx) => (
                          <th key={cIdx} className="px-3 py-2 border-b border-slate-200 dark:border-white/10">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {set.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="border-b border-slate-200/50 dark:border-white/5">
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-3 py-1.5 text-slate-700 dark:text-slate-200">
                              {cell === null ? 'NULL' : String(cell)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}

          {output.stdout && !output.htmlPreview && (!output.sqlSets || output.sqlSets.length === 0) && (
            <pre className="flex-1 p-3.5 rounded-2xl bg-slate-950/90 text-emerald-300 font-mono text-xs overflow-auto max-h-[300px] whitespace-pre-wrap">
              {output.stdout}
            </pre>
          )}

          {output.stderr && (
            <pre className="p-3.5 rounded-2xl font-mono text-xs overflow-auto max-h-[200px] whitespace-pre-wrap bg-rose-500/10 border border-rose-500/35 text-rose-700 dark:text-rose-200">
              {output.stderr}
            </pre>
          )}

          {(aiHelperLoading || aiHelperText) && (
            <div className="rounded-2xl glass-panel-subtle border border-cyan-400/30 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-600 dark:text-cyan-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  {aiHelperProvider || 'Debugger Bot'}
                </span>
                <button
                  type="button"
                  onClick={() => setAiHelperText(null)}
                  className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  Close
                </button>
              </div>
              {aiHelperLoading ? (
                <p className="text-slate-500 flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Inspecting code...
                </p>
              ) : (
                <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {aiHelperText}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
