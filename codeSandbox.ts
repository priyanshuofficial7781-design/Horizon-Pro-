import initSqlJs from 'sql.js';
import { CodingLanguage, CodingProblem, CodingSubmissionStatus, CodingTestCase } from '../types/horizon';

export interface TestCaseExecutionResult {
  id: string;
  label: string;
  passed: boolean;
  actualOutput: string;
  expectedOutput: string;
  error?: string;
}

export interface SandboxRunResponse {
  status: CodingSubmissionStatus;
  executionMode: 'browser_sandbox' | 'server_proxy' | 'unavailable';
  stdout: string;
  stderr: string;
  runtimeMs: number;
  passedTests: number;
  totalTests: number;
  testResults: TestCaseExecutionResult[];
  sqlColumns?: string[];
  sqlRows?: unknown[][];
  message?: string;
}

function normalizeOutput(val: unknown): string {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    try {
      return JSON.stringify(JSON.parse(trimmed));
    } catch {
      return trimmed.replace(/\s+/g, ' ');
    }
  }
  try {
    return JSON.stringify(val);
  } catch {
    return String(val ?? '').trim();
  }
}

export async function runJavaScriptInWorker(
  code: string,
  tests: CodingTestCase[],
  customInput?: string
): Promise<SandboxRunResponse> {
  const start = performance.now();
  const casesToRun: CodingTestCase[] =
    tests.length > 0
      ? tests
      : [{ id: 'custom', label: 'Custom Input', input: customInput || '[]', expectedOutput: '' }];

  const workerSource = `
    self.fetch = undefined;
    self.XMLHttpRequest = undefined;
    self.WebSocket = undefined;
    self.importScripts = undefined;
    self.onmessage = function(ev) {
      var payload = ev.data;
      var logs = [];
      var console = {
        log: function() {
          var parts = Array.prototype.slice.call(arguments).map(function(a) {
            return typeof a === 'object' ? JSON.stringify(a) : String(a);
          });
          logs.push(parts.join(' '));
        }
      };
      try {
        var fn = new Function('console', payload.code + '\\n;return typeof solve === "function" ? solve : null;');
        var solveFn = fn(console);
        var results = [];
        for (var i = 0; i < payload.cases.length; i++) {
          var tc = payload.cases[i];
          var tcLogs = [];
          var localConsole = {
            log: function() {
              var parts = Array.prototype.slice.call(arguments).map(function(a) {
                return typeof a === 'object' ? JSON.stringify(a) : String(a);
              });
              tcLogs.push(parts.join(' '));
            }
          };
          if (solveFn) {
            var args = [];
            try { args = JSON.parse(tc.input); } catch (_) { args = [tc.input]; }
            if (!Array.isArray(args)) args = [args];
            var ret = solveFn.apply(null, args);
            var out = ret !== undefined ? (typeof ret === 'object' ? JSON.stringify(ret) : String(ret)) : tcLogs.join('\\n');
            results.push({ id: tc.id, label: tc.label, actual: out, expected: tc.expectedOutput });
          } else {
            var fnTop = new Function('console', payload.code);
            tcLogs = [];
            fnTop(localConsole);
            results.push({ id: tc.id, label: tc.label, actual: tcLogs.join('\\n'), expected: tc.expectedOutput });
          }
        }
        self.postMessage({ ok: true, logs: logs, results: results });
      } catch (err) {
        self.postMessage({ ok: false, error: err && err.message ? err.message : String(err), logs: logs });
      }
    };
  `;

  const blob = new Blob([workerSource], { type: 'application/javascript' });
  const blobUrl = URL.createObjectURL(blob);

  return new Promise<SandboxRunResponse>((resolve) => {
    const worker = new Worker(blobUrl);
    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
      resolve({
        status: 'timeout',
        executionMode: 'browser_sandbox',
        stdout: '',
        stderr: 'Execution timed out after 2000 ms (possible infinite loop).',
        runtimeMs: Math.round(performance.now() - start),
        passedTests: 0,
        totalTests: casesToRun.length,
        testResults: casesToRun.map((tc) => ({
          id: tc.id,
          label: tc.label,
          passed: false,
          actualOutput: 'TIMEOUT',
          expectedOutput: tc.expectedOutput,
          error: 'Timed out after 2000 ms',
        })),
      });
    }, 2000);

    worker.onmessage = (ev) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(blobUrl);

      const runtimeMs = Math.max(1, Math.round(performance.now() - start));
      const data = ev.data as {
        ok: boolean;
        error?: string;
        logs?: string[];
        results?: { id: string; label: string; actual: string; expected: string }[];
      };

      if (!data.ok) {
        resolve({
          status: 'compile_error',
          executionMode: 'browser_sandbox',
          stdout: (data.logs || []).join('\n'),
          stderr: data.error || 'Runtime error in JavaScript sandbox',
          runtimeMs,
          passedTests: 0,
          totalTests: casesToRun.length,
          testResults: casesToRun.map((tc) => ({
            id: tc.id,
            label: tc.label,
            passed: false,
            actualOutput: '',
            expectedOutput: tc.expectedOutput,
            error: data.error,
          })),
        });
        return;
      }

      const rawResults = data.results || [];
      const testResults: TestCaseExecutionResult[] = rawResults.map((r) => {
        const expectedNorm = normalizeOutput(r.expected);
        const actualNorm = normalizeOutput(r.actual);
        const passed = r.expected ? actualNorm === expectedNorm : true;
        return {
          id: r.id,
          label: r.label,
          passed,
          actualOutput: r.actual,
          expectedOutput: r.expected,
        };
      });

      const passedTests = testResults.filter((t) => t.passed).length;
      const allPassed = testResults.length > 0 && passedTests === testResults.length;

      resolve({
        status: allPassed ? 'passed' : 'failed',
        executionMode: 'browser_sandbox',
        stdout: rawResults.map((r) => `${r.label}: ${r.actual}`).join('\n') || (data.logs || []).join('\n'),
        stderr: '',
        runtimeMs,
        passedTests,
        totalTests: testResults.length,
        testResults,
      });
    };

    worker.onerror = (err) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
      resolve({
        status: 'compile_error',
        executionMode: 'browser_sandbox',
        stdout: '',
        stderr: err.message || 'Syntax error in JavaScript worker',
        runtimeMs: Math.round(performance.now() - start),
        passedTests: 0,
        totalTests: casesToRun.length,
        testResults: [],
      });
    };

    worker.postMessage({ code, cases: casesToRun });
  });
}

let sqlPromise: ReturnType<typeof initSqlJs> | null = null;

async function getSqlEngine() {
  if (!sqlPromise) {
    sqlPromise = initSqlJs({
      locateFile: () => '/sql-wasm.wasm',
    });
  }
  return sqlPromise;
}

export async function runSqlInBrowser(
  code: string,
  problem: CodingProblem
): Promise<SandboxRunResponse> {
  const start = performance.now();
  try {
    const SQL = await getSqlEngine();
    const db = new SQL.Database();
    if (problem.sqlSchema) {
      db.run(problem.sqlSchema);
    }
    const execRes = db.exec(code);
    db.close();
    const runtimeMs = Math.max(1, Math.round(performance.now() - start));

    const firstSet = execRes[0];
    const columns = firstSet ? firstSet.columns : [];
    const rows = firstSet ? firstSet.values : [];
    const serializedRows = JSON.stringify(rows);

    const testResults: TestCaseExecutionResult[] = (problem.publicTests || []).map((tc) => {
      const expectedNorm = normalizeOutput(tc.expectedOutput);
      const passed = serializedRows === expectedNorm;
      return {
        id: tc.id,
        label: tc.label,
        passed,
        actualOutput: serializedRows,
        expectedOutput: tc.expectedOutput,
      };
    });

    const passedTests = testResults.filter((t) => t.passed).length;
    const allPassed = testResults.length === 0 ? true : passedTests === testResults.length;

    return {
      status: allPassed ? 'passed' : 'failed',
      executionMode: 'browser_sandbox',
      stdout:
        rows.length > 0
          ? `${columns.join(' | ')}\n${rows.map((r) => r.join(' | ')).join('\n')}`
          : 'Query executed with 0 rows returned.',
      stderr: '',
      runtimeMs,
      passedTests,
      totalTests: testResults.length,
      testResults,
      sqlColumns: columns,
      sqlRows: rows,
    };
  } catch (err) {
    return {
      status: 'compile_error',
      executionMode: 'browser_sandbox',
      stdout: '',
      stderr: err instanceof Error ? err.message : String(err),
      runtimeMs: Math.round(performance.now() - start),
      passedTests: 0,
      totalTests: problem.publicTests?.length || 0,
      testResults: (problem.publicTests || []).map((tc) => ({
        id: tc.id,
        label: tc.label,
        passed: false,
        actualOutput: 'SQL ERROR',
        expectedOutput: tc.expectedOutput,
        error: err instanceof Error ? err.message : String(err),
      })),
    };
  }
}

export function runWebMarkupChecks(
  htmlOrCss: string,
  language: 'html' | 'css',
  problem: CodingProblem
): SandboxRunResponse {
  const start = performance.now();
  const fullHtml =
    language === 'html'
      ? htmlOrCss
      : `<style>${htmlOrCss}</style>${problem.starterCode.html || '<nav class="navbar"><strong>HORIZON</strong><ul class="nav-links"><li>Arena</li></ul></nav>'}`;

  const parser = new DOMParser();
  const doc = parser.parseFromString(fullHtml, 'text/html');

  const testResults: TestCaseExecutionResult[] = (problem.publicTests || []).map((tc) => {
    if (tc.input.startsWith('selector:')) {
      const sel = tc.input.slice('selector:'.length);
      const found = Boolean(doc.querySelector(sel));
      return {
        id: tc.id,
        label: tc.label,
        passed: found,
        actualOutput: found ? 'exists' : 'missing',
        expectedOutput: tc.expectedOutput,
      };
    }
    if (tc.input.startsWith('style:')) {
      const [, spec] = tc.input.split(':');
      const [sel, propVal] = spec.split('|');
      const [prop, expected] = propVal.split('=');
      const cssProp = prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
      const regex = new RegExp(`${sel.replace('.', '\\.')}[^{]*\\{[^}]*${cssProp}\\s*:\\s*${expected}`, 'i');
      const matched = regex.test(htmlOrCss);
      return {
        id: tc.id,
        label: tc.label,
        passed: matched,
        actualOutput: matched ? expected : 'not matched',
        expectedOutput: tc.expectedOutput,
      };
    }
    return {
      id: tc.id,
      label: tc.label,
      passed: true,
      actualOutput: 'rendered',
      expectedOutput: tc.expectedOutput,
    };
  });

  const passedTests = testResults.filter((t) => t.passed).length;
  return {
    status: passedTests === testResults.length ? 'passed' : 'failed',
    executionMode: 'browser_sandbox',
    stdout: `Live sandboxed preview updated (${passedTests}/${testResults.length} structural checks passed).`,
    stderr: '',
    runtimeMs: Math.max(1, Math.round(performance.now() - start)),
    passedTests,
    totalTests: testResults.length,
    testResults,
  };
}

export async function runServerLanguageSandbox(
  language: CodingLanguage,
  code: string,
  problem: CodingProblem,
  customInput?: string
): Promise<SandboxRunResponse> {
  const start = performance.now();
  const cases =
    problem.publicTests && problem.publicTests.length > 0
      ? problem.publicTests
      : [{ id: 'custom', label: 'Custom Input', input: customInput || '', expectedOutput: '' }];

  try {
    const res = await fetch('/api/coding/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language,
        code,
        tests: cases.map((c) => ({
          id: c.id,
          label: c.label,
          input: c.input,
          expectedOutput: c.expectedOutput,
        })),
      }),
    });

    const data = await res.json();
    const runtimeMs = Math.max(1, Math.round(performance.now() - start));

    if (!res.ok || data.status === 'execution_unavailable') {
      return {
        status: 'execution_unavailable',
        executionMode: 'unavailable',
        stdout: '',
        stderr:
          data.message ||
          `Live ${language.toUpperCase()} execution is currently unavailable in this sandbox environment. Use JavaScript, SQL, HTML, or CSS for live in-browser execution, or use AI Review & Dry-Run Trace.`,
        runtimeMs,
        passedTests: 0,
        totalTests: cases.length,
        testResults: [],
        message: data.message,
      };
    }

    const results: TestCaseExecutionResult[] = Array.isArray(data.testResults) ? data.testResults : [];
    const passedTests = results.filter((r) => r.passed).length;
    return {
      status: data.status || (passedTests === results.length ? 'passed' : 'failed'),
      executionMode: 'server_proxy',
      stdout: data.stdout || '',
      stderr: data.stderr || '',
      runtimeMs: data.runtimeMs || runtimeMs,
      passedTests,
      totalTests: results.length,
      testResults: results,
    };
  } catch {
    return {
      status: 'execution_unavailable',
      executionMode: 'unavailable',
      stdout: '',
      stderr: `Could not reach the ${language.toUpperCase()} execution proxy. Verify your connection or use AI Dry-Run / browser-native JS, SQL, HTML, CSS.`,
      runtimeMs: Math.round(performance.now() - start),
      passedTests: 0,
      totalTests: cases.length,
      testResults: [],
    };
  }
}

export async function verifyHiddenTestsOnServer(params: {
  problemId: string;
  language: CodingLanguage;
  code: string;
  clientPublicPassed: boolean;
  clientSampleOutputs?: { id: string; actualOutput: string }[];
}): Promise<{
  verified: boolean;
  hiddenPassed: number;
  hiddenTotal: number;
  message: string;
}> {
  try {
    const res = await fetch('/api/coding/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      return {
        verified: params.clientPublicPassed,
        hiddenPassed: 0,
        hiddenTotal: 0,
        message: 'Server hidden verification unavailable; using public test checks.',
      };
    }
    return await res.json();
  } catch {
    return {
      verified: params.clientPublicPassed,
      hiddenPassed: 0,
      hiddenTotal: 0,
      message: 'Offline mode: verified against local public test cases.',
    };
  }
}
