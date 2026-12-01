import { CodingLanguage, CodingProblem } from '../types/horizon';

export const CODING_CATEGORIES = [
  'All Topics',
  'Programming Basics',
  'C Programming',
  'C++ & STL',
  'Python',
  'Java',
  'JavaScript',
  'HTML & Semantic Web',
  'CSS & Layouts',
  'SQL & Databases',
  'Arrays',
  'Strings',
  'Recursion & Backtracking',
  'Searching & Sorting',
  'Stacks & Queues',
  'Linked Lists',
  'Trees & BST',
  'Graphs',
  'Dynamic Programming',
  'Greedy Algorithms',
  'Hashing & Maps',
  'OOP & Design',
  'Debugging Labs',
  'Output Prediction',
] as const;

export const LANGUAGE_LABELS: Record<CodingLanguage, string> = {
  c: 'C',
  cpp: 'C++',
  python: 'Python',
  java: 'Java',
  javascript: 'JavaScript',
  html: 'HTML',
  css: 'CSS',
  sql: 'SQL (SQLite)',
};

export const LANGUAGE_EXECUTION_SUPPORT: Record<
  CodingLanguage,
  { kind: 'browser_sandbox' | 'server_proxy'; label: string }
> = {
  javascript: { kind: 'browser_sandbox', label: 'Browser Web Worker Sandbox' },
  html: { kind: 'browser_sandbox', label: 'Sandboxed Iframe Live DOM' },
  css: { kind: 'browser_sandbox', label: 'Sandboxed Iframe Computed Style' },
  sql: { kind: 'browser_sandbox', label: 'In-Browser SQLite WASM' },
  c: { kind: 'server_proxy', label: 'Server Compiler Sandbox (Piston)' },
  cpp: { kind: 'server_proxy', label: 'Server Compiler Sandbox (Piston)' },
  python: { kind: 'server_proxy', label: 'Server Runtime Sandbox (Piston)' },
  java: { kind: 'server_proxy', label: 'Server JVM Sandbox (Piston)' },
};

export const CODING_PROBLEMS_CATALOG: CodingProblem[] = [
  {
    id: 'js_two_sum',
    title: 'Two Sum Index Finder',
    topic: 'Arrays & Hashing',
    category: 'Arrays',
    difficulty: 'Beginner',
    supportedLanguages: ['javascript', 'python', 'cpp', 'java', 'c'],
    defaultLanguage: 'javascript',
    description:
      'Given an array of integers `nums` and an integer `target`, return an array `[i, j]` of the two distinct indices such that `nums[i] + nums[j] === target`. In JavaScript, define `function solve(nums, target)`.',
    inputFormat: 'First line JSON array of integers, second line target integer (for stdin languages); or solve(nums, target) in JS.',
    outputFormat: 'Two space-separated indices (e.g. `0 1`), or JSON array `[0,1]` in JS.',
    constraints: ['2 <= nums.length <= 10^4', 'Exactly one valid pair exists'],
    examples: [
      { input: '[2, 7, 11, 15], target = 9', output: '[0, 1]', explanation: 'nums[0] + nums[1] = 2 + 7 = 9' },
      { input: '[3, 2, 4], target = 6', output: '[1, 2]' },
    ],
    starterCode: {
      javascript: `function solve(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}\n`,
      python: `import json, sys\nnums = json.loads(sys.stdin.readline())\ntarget = int(sys.stdin.readline())\nseen = {}\nfor i, x in enumerate(nums):\n    if target - x in seen:\n        print(seen[target - x], i)\n        break\n    seen[x] = i\n`,
      cpp: `#include <iostream>\n#include <vector>\n#include <unordered_map>\nusing namespace std;\nint main() {\n  int n, target; cin >> n >> target;\n  vector<int> a(n);\n  unordered_map<int, int> seen;\n  for (int i = 0; i < n; i++) {\n    cin >> a[i];\n    if (seen.count(target - a[i])) {\n      cout << seen[target - a[i]] << " " << i << "\\n";\n      return 0;\n    }\n    seen[a[i]] = i;\n  }\n  return 0;\n}\n`,
      java: `import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int n = sc.nextInt(), target = sc.nextInt();\n    Map<Integer, Integer> seen = new HashMap<>();\n    for (int i = 0; i < n; i++) {\n      int x = sc.nextInt();\n      if (seen.containsKey(target - x)) {\n        System.out.println(seen.get(target - x) + " " + i);\n        return;\n      }\n      seen.put(x, i);\n    }\n  }\n}\n`,
      c: `#include <stdio.h>\nint main(void) {\n  int n, target; scanf("%d %d", &n, &target);\n  int a[1000];\n  for (int i = 0; i < n; i++) scanf("%d", &a[i]);\n  for (int i = 0; i < n; i++) {\n    for (int j = i + 1; j < n; j++) {\n      if (a[i] + a[j] == target) {\n        printf("%d %d\\n", i, j);\n        return 0;\n      }\n    }\n  }\n  return 0;\n}\n`,
    },
    brokenCode: {
      javascript: `function solve(nums, target) {\n  for (let i = 0; i < nums.length; i++) {\n    // BUG: allows pairing an index with itself and returns wrong order\n    for (let j = i; j < nums.length; j++) {\n      if (nums[i] + nums[j] === target) return [j, i];\n    }\n  }\n  return [];\n}\n`,
    },
    outputChallenge: {
      language: 'javascript',
      snippet: `const nums = [3, 2, 4];\nconst map = new Map();\nfor (let i = 0; i < nums.length; i++) {\n  if (map.has(6 - nums[i])) console.log(map.get(6 - nums[i]), i);\n  map.set(nums[i], i);\n}`,
      choices: ['0 2', '1 2', '2 1', '0 1'],
    },
    publicTests: [
      { id: 'pt1', label: 'Basic pair', input: JSON.stringify([[2, 7, 11, 15], 9]), expectedOutput: '[0,1]' },
      { id: 'pt2', label: 'Middle elements', input: JSON.stringify([[3, 2, 4], 6]), expectedOutput: '[1,2]' },
    ],
    hints: [
      'Using a nested loop gives O(n^2). Can you store previously visited values in a Hash Map?',
      'At index i, look up (target - nums[i]) before inserting nums[i] so you never reuse the same element.',
    ],
    interviewFollowUp: 'What if the input array is already sorted? Could you solve it in O(1) extra space?',
  },
  {
    id: 'js_valid_parentheses',
    title: 'Balanced Brackets Validator',
    topic: 'Stacks & Strings',
    category: 'Stacks & Queues',
    difficulty: 'Beginner',
    supportedLanguages: ['javascript', 'python', 'cpp', 'java'],
    defaultLanguage: 'javascript',
    description:
      'Given a string `s` containing only `()[]{}`, determine whether every opening bracket is closed in the correct LIFO order. Define `function solve(s)` returning a boolean.',
    inputFormat: 'Single string s.',
    outputFormat: 'true or false',
    constraints: ['1 <= s.length <= 10^4'],
    examples: [
      { input: '"()[]{}"', output: 'true' },
      { input: '"(]"', output: 'false' },
    ],
    starterCode: {
      javascript: `function solve(s) {\n  const stack = [];\n  const match = { ')': '(', ']': '[', '}': '{' };\n  for (const ch of s) {\n    if (ch === '(' || ch === '[' || ch === '{') {\n      stack.push(ch);\n    } else if (stack.pop() !== match[ch]) {\n      return false;\n    }\n  }\n  return stack.length === 0;\n}\n`,
      python: `s = input().strip()\nstack = []\npairs = {')': '(', ']': '[', '}': '{'}\nok = True\nfor ch in s:\n    if ch in '([{':\n        stack.append(ch)\n    elif not stack or stack.pop() != pairs.get(ch):\n        ok = False\n        break\nprint('true' if ok and not stack else 'false')\n`,
    },
    brokenCode: {
      javascript: `function solve(s) {\n  let count = 0;\n  // BUG: single counter breaks interleaved order like "([)]"\n  for (const ch of s) {\n    if ('([{'.includes(ch)) count++;\n    else count--;\n  }\n  return count === 0;\n}\n`,
    },
    publicTests: [
      { id: 'pt1', label: 'Nested valid', input: JSON.stringify(['({[]})']), expectedOutput: 'true' },
      { id: 'pt2', label: 'Interleaved invalid', input: JSON.stringify(['([)]']), expectedOutput: 'false' },
    ],
    hints: [
      'A simple counter fails on "([)]". You need a Stack to verify the most recently opened bracket.',
      'Remember to verify the stack is empty at the end so unclosed openers like "((" return false.',
    ],
    interviewFollowUp: 'How would you extend this to ignore non-bracket characters inside mathematical expressions?',
  },
  {
    id: 'js_max_subarray',
    title: 'Maximum Subarray Sum (Kadane)',
    topic: 'Dynamic Programming',
    category: 'Dynamic Programming',
    difficulty: 'Intermediate',
    supportedLanguages: ['javascript', 'python', 'cpp'],
    defaultLanguage: 'javascript',
    description:
      'Given an integer array `nums` (which may contain negative values), find the contiguous non-empty subarray with the largest sum and return its sum via `function solve(nums)`.',
    inputFormat: 'Array of integers nums.',
    outputFormat: 'Maximum contiguous subarray sum.',
    constraints: ['1 <= nums.length <= 10^5'],
    examples: [
      { input: '[-2,1,-3,4,-1,2,1,-5,4]', output: '6', explanation: '[4,-1,2,1] sums to 6' },
      { input: '[-5,-2,-9]', output: '-2' },
    ],
    starterCode: {
      javascript: `function solve(nums) {\n  let cur = nums[0];\n  let best = nums[0];\n  for (let i = 1; i < nums.length; i++) {\n    cur = Math.max(nums[i], cur + nums[i]);\n    best = Math.max(best, cur);\n  }\n  return best;\n}\n`,
      python: `import json, sys\nnums = json.loads(sys.stdin.read())\ncur = best = nums[0]\nfor x in nums[1:]:\n    cur = max(x, cur + x)\n    best = max(best, cur)\nprint(best)\n`,
    },
    brokenCode: {
      javascript: `function solve(nums) {\n  let cur = 0, best = 0; // BUG: fails when all numbers are negative!\n  for (const x of nums) {\n    cur = Math.max(0, cur + x);\n    best = Math.max(best, cur);\n  }\n  return best;\n}\n`,
    },
    publicTests: [
      { id: 'pt1', label: 'Mixed array', input: JSON.stringify([[-2, 1, -3, 4, -1, 2, 1, -5, 4]]), expectedOutput: '6' },
      { id: 'pt2', label: 'All negative', input: JSON.stringify([[-5, -2, -9]]), expectedOutput: '-2' },
    ],
    hints: [
      'Initialize both currentSum and bestSum to nums[0] instead of 0 so all-negative inputs still work.',
      'At each step, decide whether to extend the previous subarray or start fresh at nums[i].',
    ],
  },
  {
    id: 'js_binary_search',
    title: 'Binary Search First Position',
    topic: 'Searching & Sorting',
    category: 'Searching & Sorting',
    difficulty: 'Beginner',
    supportedLanguages: ['javascript', 'python', 'cpp', 'c', 'java'],
    defaultLanguage: 'javascript',
    description:
      'Given a sorted array `nums` (possibly containing duplicates) and `target`, return the lowest index of `target`, or `-1` if absent. Implement `function solve(nums, target)`.',
    inputFormat: 'Sorted array nums and integer target.',
    outputFormat: 'First matching index or -1.',
    constraints: ['O(log n) runtime expected'],
    examples: [
      { input: '[1,2,2,2,5], target = 2', output: '1' },
      { input: '[1,3,5], target = 4', output: '-1' },
    ],
    starterCode: {
      javascript: `function solve(nums, target) {\n  let lo = 0, hi = nums.length - 1, ans = -1;\n  while (lo <= hi) {\n    const mid = lo + ((hi - lo) >> 1);\n    if (nums[mid] === target) {\n      ans = mid;\n      hi = mid - 1;\n    } else if (nums[mid] < target) {\n      lo = mid + 1;\n    } else {\n      hi = mid - 1;\n    }\n  }\n  return ans;\n}\n`,
    },
    outputChallenge: {
      language: 'javascript',
      snippet: `let lo = 0, hi = 4, a = [2, 4, 4, 4, 9], ans = -1;\nwhile (lo <= hi) {\n  const mid = (lo + hi) >> 1;\n  if (a[mid] === 4) { ans = mid; hi = mid - 1; }\n  else if (a[mid] < 4) lo = mid + 1;\n  else hi = mid - 1;\n}\nconsole.log(ans);`,
      choices: ['1', '2', '3', '-1'],
    },
    publicTests: [
      { id: 'pt1', label: 'Duplicates', input: JSON.stringify([[1, 2, 2, 2, 5], 2]), expectedOutput: '1' },
      { id: 'pt2', label: 'Missing target', input: JSON.stringify([[1, 3, 5], 4]), expectedOutput: '-1' },
    ],
    hints: [
      'Do not return immediately on nums[mid] === target; record `ans = mid` and continue searching the left half (`hi = mid - 1`).',
    ],
  },
  {
    id: 'sql_top_students',
    title: 'SQL: Top Active Learners by Course',
    topic: 'SQL & Relational Queries',
    category: 'SQL & Databases',
    difficulty: 'Beginner',
    supportedLanguages: ['sql'],
    defaultLanguage: 'sql',
    description:
      'Write a SQL query against the `students` and `enrollments` tables to list each track (`track`) along with the count of completed enrollments (`completed_count`), ordered by `completed_count` DESC then `track` ASC.',
    inputFormat: 'Pre-seeded SQLite tables: students(id, name, semester), enrollments(id, student_id, track, status, score).',
    outputFormat: 'Columns: track, completed_count',
    constraints: ["Only count rows where status = 'completed'", 'Include only tracks with at least 1 completed enrollment'],
    examples: [
      {
        input: 'enrollments seeded with DSA (2 completed), Cyber (1 completed), SQL (1 completed, 1 in_progress)',
        output: 'DSA | 2\nCyber | 1\nSQL | 1',
      },
    ],
    sqlSchema: `CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT, semester INTEGER);
CREATE TABLE enrollments (id INTEGER PRIMARY KEY, student_id INTEGER, track TEXT, status TEXT, score INTEGER);
INSERT INTO students VALUES (1, 'Aarav', 3), (2, 'Diya', 4), (3, 'Kabir', 3), (4, 'Meera', 5);
INSERT INTO enrollments VALUES
  (10, 1, 'DSA', 'completed', 92),
  (11, 2, 'DSA', 'completed', 88),
  (12, 3, 'Cyber', 'completed', 85),
  (13, 4, 'SQL', 'completed', 95),
  (14, 2, 'SQL', 'in_progress', 60);`,
    starterCode: {
      sql: `SELECT track, COUNT(*) AS completed_count\nFROM enrollments\nWHERE status = 'completed'\nGROUP BY track\nORDER BY completed_count DESC, track ASC;\n`,
    },
    brokenCode: {
      sql: `SELECT track, COUNT(*) AS completed_count\nFROM enrollments\n-- BUG: missing WHERE status = 'completed' and wrong sort order\nGROUP BY track\nORDER BY track ASC;\n`,
    },
    publicTests: [
      {
        id: 'sql1',
        label: 'Grouped completed counts',
        input: 'seeded_db',
        expectedOutput: JSON.stringify([
          ['DSA', 2],
          ['Cyber', 1],
          ['SQL', 1],
        ]),
      },
    ],
    hints: [
      "Filter with WHERE status = 'completed' before GROUP BY track.",
      'Sort ties alphabetically using ORDER BY completed_count DESC, track ASC.',
    ],
  },
  {
    id: 'sql_having_average',
    title: 'SQL: High-Scoring Subjects (HAVING)',
    topic: 'SQL Aggregations',
    category: 'SQL & Databases',
    difficulty: 'Intermediate',
    supportedLanguages: ['sql'],
    defaultLanguage: 'sql',
    description:
      'Query the `assessments` table to return `subject` and rounded average score `avg_score` (`ROUND(AVG(score), 1)`) ONLY for subjects with an average score >= 80, ordered by `avg_score` DESC.',
    inputFormat: 'Table assessments(id, student, subject, score).',
    outputFormat: 'Columns: subject, avg_score',
    constraints: ['Use GROUP BY and HAVING', 'Round AVG(score) to 1 decimal place'],
    examples: [
      { input: 'DBMS avg 87.5, OS avg 72.0, CN avg 84.0', output: 'DBMS | 87.5\nCN | 84.0' },
    ],
    sqlSchema: `CREATE TABLE assessments (id INTEGER PRIMARY KEY, student TEXT, subject TEXT, score INTEGER);
INSERT INTO assessments VALUES
  (1, 'Aarav', 'DBMS', 90),
  (2, 'Diya', 'DBMS', 85),
  (3, 'Aarav', 'OS', 70),
  (4, 'Diya', 'OS', 74),
  (5, 'Kabir', 'CN', 84);`,
    starterCode: {
      sql: `SELECT subject, ROUND(AVG(score), 1) AS avg_score\nFROM assessments\nGROUP BY subject\nHAVING AVG(score) >= 80\nORDER BY avg_score DESC;\n`,
    },
    publicTests: [
      {
        id: 'sql_h1',
        label: 'HAVING avg >= 80',
        input: 'seeded_db',
        expectedOutput: JSON.stringify([
          ['DBMS', 87.5],
          ['CN', 84],
        ]),
      },
    ],
    hints: ['Remember: WHERE filters rows before grouping; HAVING filters aggregated groups.'],
  },
  {
    id: 'html_accessible_card',
    title: 'HTML/CSS: Accessible Hero Card',
    topic: 'HTML & Semantic Web',
    category: 'HTML & Semantic Web',
    difficulty: 'Beginner',
    supportedLanguages: ['html', 'css'],
    defaultLanguage: 'html',
    description:
      'Build a semantic HTML `<article>` profile card containing an `<h1>` heading, a descriptive `<p>`, and an interactive `<button>` styled with a dark card background and flex/grid alignment.',
    inputFormat: 'Complete HTML document or fragment rendered inside sandboxed iframe.',
    outputFormat: 'Must contain <article>, <h1>, <p>, and <button> elements with non-empty text.',
    constraints: ['Must use semantic tags: article, h1, p, button', 'Zero external scripts allowed'],
    examples: [{ input: '<article><h1>HORIZON</h1><p>Learner</p><button>Start</button></article>', output: 'Rendered live card + 4 DOM checks passed' }],
    starterCode: {
      html: `<style>\n  body { margin: 0; font-family: system-ui, sans-serif; background: #070b1a; color: #f8fafc; display: grid; place-items: center; min-height: 100vh; }\n  article { width: 300px; padding: 20px; border-radius: 16px; background: rgba(25, 32, 65, 0.9); border: 1px solid rgba(56, 189, 248, 0.35); }\n  h1 { margin: 0 0 8px; font-size: 20px; }\n  p { margin: 0 0 16px; color: #cbd5e1; font-size: 14px; }\n  button { background: linear-gradient(90deg, #7c3aed, #06b6d4); color: white; border: none; padding: 10px 16px; border-radius: 10px; font-weight: 600; cursor: pointer; }\n</style>\n<article>\n  <h1>HORIZON Scholar</h1>\n  <p>Building verified CS & coding mastery step by step.</p>\n  <button type="button">Launch Track</button>\n</article>\n`,
      css: `.card {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  padding: 20px;\n  border-radius: 16px;\n  background: #0f172a;\n  color: #f8fafc;\n  border: 1px solid #38bdf8;\n}\n`,
    },
    publicTests: [
      { id: 'dom1', label: 'Semantic <article> + <h1>', input: 'selector:article h1', expectedOutput: 'exists' },
      { id: 'dom2', label: 'Action <button> inside <article>', input: 'selector:article button', expectedOutput: 'exists' },
    ],
    hints: ['Include <article>, <h1>, <p>, and <button> directly in your markup.'],
  },
  {
    id: 'css_flex_navbar',
    title: 'CSS: Responsive Flex Navigation Bar',
    topic: 'CSS & Layouts',
    category: 'CSS & Layouts',
    difficulty: 'Beginner',
    supportedLanguages: ['css', 'html'],
    defaultLanguage: 'css',
    description:
      'Style `.navbar` using CSS Flexbox so the brand title sits on the left and navigation links align cleanly on the right with horizontal spacing (`display: flex; justify-content: space-between; align-items: center;`).',
    inputFormat: 'CSS targeting `.navbar` and `.nav-links`.',
    outputFormat: 'Computed flex layout verified inside sandboxed iframe.',
    constraints: ['Use display: flex on .navbar', 'Align items vertically centered'],
    examples: [{ input: '.navbar { display: flex; justify-content: space-between; align-items: center; }', output: 'Flex computed layout verified' }],
    starterCode: {
      css: `.navbar {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  padding: 14px 20px;\n  border-radius: 14px;\n  background: #0f172a;\n  color: #f8fafc;\n  border: 1px solid rgba(139, 92, 246, 0.4);\n}\n.nav-links {\n  display: flex;\n  gap: 14px;\n  list-style: none;\n  margin: 0;\n  padding: 0;\n}\n`,
      html: `<nav class="navbar"><strong>HORIZON</strong><ul class="nav-links"><li>Arena</li><li>Galaxy</li></ul></nav>`,
    },
    publicTests: [
      { id: 'css1', label: '.navbar uses display: flex', input: 'style:.navbar|display=flex', expectedOutput: 'flex' },
      { id: 'css2', label: '.nav-links uses display: flex', input: 'style:.nav-links|display=flex', expectedOutput: 'flex' },
    ],
    hints: ['Set `display: flex; justify-content: space-between; align-items: center;` on `.navbar`.'],
  },
  {
    id: 'py_frequency_counter',
    title: 'Python: Most Frequent Character',
    topic: 'Strings & Dictionaries',
    category: 'Python',
    difficulty: 'Beginner',
    supportedLanguages: ['python', 'javascript'],
    defaultLanguage: 'python',
    description:
      'Given a lowercase string `s`, find and print the character that appears most frequently (tie-break by smallest alphabetical character).',
    inputFormat: 'Single string s.',
    outputFormat: 'Single character.',
    constraints: ['1 <= len(s) <= 10^4'],
    examples: [
      { input: 'banana', output: 'a', explanation: 'a appears 3 times; n appears 2 times' },
      { input: 'cbba', output: 'b' },
    ],
    starterCode: {
      python: `from collections import Counter\ns = input().strip()\ncounts = Counter(s)\nbest = min(counts.keys(), key=lambda c: (-counts[c], c))\nprint(best)\n`,
      javascript: `function solve(s) {\n  const freq = {};\n  for (const ch of s) freq[ch] = (freq[ch] || 0) + 1;\n  return Object.keys(freq).sort((a, b) => freq[b] - freq[a] || a.localeCompare(b))[0] || '';\n}\n`,
    },
    publicTests: [
      { id: 'py1', label: 'banana', input: 'banana', expectedOutput: 'a' },
      { id: 'py2', label: 'tie-break', input: 'bbaa', expectedOutput: 'a' },
    ],
    hints: ['Sort keys by `(-count, char)` to simultaneously maximize count and tie-break alphabetically.'],
  },
  {
    id: 'c_reverse_array',
    title: 'C: In-Place Two-Pointer Array Reverse',
    topic: 'C Pointers & Arrays',
    category: 'C Programming',
    difficulty: 'Beginner',
    supportedLanguages: ['c', 'cpp'],
    defaultLanguage: 'c',
    description:
      'Read `n` followed by `n` integers, reverse the array in-place using two pointers/indices, and print the reversed elements separated by spaces.',
    inputFormat: 'Line 1: n. Line 2: n integers.',
    outputFormat: 'n space-separated integers.',
    constraints: ['1 <= n <= 1000', 'O(1) extra space'],
    examples: [{ input: '5\n1 2 3 4 5', output: '5 4 3 2 1' }],
    starterCode: {
      c: `#include <stdio.h>\nint main(void) {\n  int n; if (scanf("%d", &n) != 1) return 0;\n  int a[1000];\n  for (int i = 0; i < n; i++) scanf("%d", &a[i]);\n  int l = 0, r = n - 1;\n  while (l < r) {\n    int tmp = a[l]; a[l] = a[r]; a[r] = tmp;\n    l++; r--;\n  }\n  for (int i = 0; i < n; i++) printf("%d%s", a[i], i + 1 < n ? " " : "");\n  printf("\\n");\n  return 0;\n}\n`,
      cpp: `#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\nint main() {\n  int n; cin >> n;\n  vector<int> a(n);\n  for (int &x : a) cin >> x;\n  reverse(a.begin(), a.end());\n  for (int i = 0; i < n; i++) cout << a[i] << (i + 1 < n ? " " : "\\n");\n  return 0;\n}\n`,
    },
    publicTests: [
      { id: 'c1', label: 'Odd length array', input: '5\n1 2 3 4 5', expectedOutput: '5 4 3 2 1' },
      { id: 'c2', label: 'Even length array', input: '4\n10 20 30 40', expectedOutput: '40 30 20 10' },
    ],
    hints: ['Swap `a[l]` and `a[r]` while `l < r`, then increment `l` and decrement `r`.'],
  },
  {
    id: 'java_palindrome_check',
    title: 'Java: Alphanumeric Palindrome Check',
    topic: 'Java Strings & Two Pointers',
    category: 'Java',
    difficulty: 'Beginner',
    supportedLanguages: ['java', 'javascript', 'python'],
    defaultLanguage: 'java',
    description:
      'Ignore non-alphanumeric characters and letter case to check whether the input string reads the same forward and backward.',
    inputFormat: 'Single line string s.',
    outputFormat: 'true or false',
    constraints: ['O(n) time, O(1) extra space preferred'],
    examples: [{ input: 'A man, a plan, a canal: Panama', output: 'true' }],
    starterCode: {
      java: `import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    String s = sc.hasNextLine() ? sc.nextLine() : "";\n    int l = 0, r = s.length() - 1;\n    boolean ok = true;\n    while (l < r) {\n      while (l < r && !Character.isLetterOrDigit(s.charAt(l))) l++;\n      while (l < r && !Character.isLetterOrDigit(s.charAt(r))) r--;\n      if (Character.toLowerCase(s.charAt(l)) != Character.toLowerCase(s.charAt(r))) { ok = false; break; }\n      l++; r--;\n    }\n    System.out.println(ok);\n  }\n}\n`,
      javascript: `function solve(s) {\n  const clean = s.toLowerCase().replace(/[^a-z0-9]/g, '');\n  let l = 0, r = clean.length - 1;\n  while (l < r) {\n    if (clean[l++] !== clean[r--]) return false;\n  }\n  return true;\n}\n`,
      python: `s = ''.join(ch.lower() for ch in input() if ch.isalnum())\nprint('true' if s == s[::-1] else 'false')\n`,
    },
    publicTests: [
      { id: 'jv1', label: 'Classic phrase', input: 'A man, a plan, a canal: Panama', expectedOutput: 'true' },
      { id: 'jv2', label: 'Non-palindrome', input: 'race a car', expectedOutput: 'false' },
    ],
    hints: ['Skip punctuation with `Character.isLetterOrDigit` from both ends toward the center.'],
  },
  {
    id: 'js_merge_intervals',
    title: 'Merge Overlapping Intervals',
    topic: 'Sorting & Greedy',
    category: 'Greedy Algorithms',
    difficulty: 'Intermediate',
    supportedLanguages: ['javascript', 'python', 'cpp'],
    defaultLanguage: 'javascript',
    description:
      'Given an array of `[start, end]` intervals, merge all overlapping intervals and return the sorted non-overlapping list via `function solve(intervals)`.',
    inputFormat: '2D array of [start, end] pairs.',
    outputFormat: 'Merged sorted 2D array.',
    constraints: ['1 <= intervals.length <= 10^4'],
    examples: [{ input: '[[1,3],[2,6],[8,10],[15,18]]', output: '[[1,6],[8,10],[15,18]]' }],
    starterCode: {
      javascript: `function solve(intervals) {\n  if (!intervals.length) return [];\n  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);\n  const merged = [sorted[0].slice()];\n  for (let i = 1; i < sorted.length; i++) {\n    const last = merged[merged.length - 1];\n    if (sorted[i][0] <= last[1]) {\n      last[1] = Math.max(last[1], sorted[i][1]);\n    } else {\n      merged.push(sorted[i].slice());\n    }\n  }\n  return merged;\n}\n`,
    },
    publicTests: [
      { id: 'mi1', label: 'Standard overlap', input: JSON.stringify([[[1, 3], [2, 6], [8, 10], [15, 18]]]), expectedOutput: '[[1,6],[8,10],[15,18]]' },
      { id: 'mi2', label: 'Touching edges', input: JSON.stringify([[[1, 4], [4, 5]]]), expectedOutput: '[[1,5]]' },
    ],
    hints: ['Sort intervals by start time first, then compare current start <= previous end.'],
  },
  {
    id: 'js_bfs_shortest_path',
    title: 'Shortest Path in Unweighted Graph (BFS)',
    topic: 'Graphs & BFS',
    category: 'Graphs',
    difficulty: 'Advanced',
    supportedLanguages: ['javascript', 'python', 'cpp'],
    defaultLanguage: 'javascript',
    description:
      'Given `n` nodes (`0..n-1`), undirected `edges`, `src`, and `dst`, return the minimum number of edges from `src` to `dst` (or `-1` if unreachable) using `function solve(n, edges, src, dst)`.',
    inputFormat: 'n, edges, src, dst',
    outputFormat: 'Integer shortest distance or -1.',
    constraints: ['1 <= n <= 10^4'],
    examples: [{ input: 'n=4, edges=[[0,1],[1,2],[2,3],[0,3]], src=0, dst=2', output: '2' }],
    starterCode: {
      javascript: `function solve(n, edges, src, dst) {\n  if (src === dst) return 0;\n  const adj = Array.from({ length: n }, () => []);\n  for (const [u, v] of edges) {\n    adj[u].push(v);\n    adj[v].push(u);\n  }\n  const dist = new Array(n).fill(-1);\n  dist[src] = 0;\n  const q = [src];\n  for (let head = 0; head < q.length; head++) {\n    const u = q[head];\n    for (const v of adj[u]) {\n      if (dist[v] === -1) {\n        dist[v] = dist[u] + 1;\n        if (v === dst) return dist[v];\n        q.push(v);\n      }\n    }\n  }\n  return -1;\n}\n`,
    },
    publicTests: [
      { id: 'g1', label: 'Cycle shortest path', input: JSON.stringify([4, [[0, 1], [1, 2], [2, 3], [0, 3]], 0, 2]), expectedOutput: '2' },
      { id: 'g2', label: 'Disconnected node', input: JSON.stringify([4, [[0, 1]], 0, 3]), expectedOutput: '-1' },
    ],
    hints: ['Mark visited (`dist[v] = dist[u] + 1`) when enqueueing `v`, not when popping, to avoid duplicate queue entries.'],
    interviewFollowUp: 'If edges had positive weights instead of unit weights, which algorithm would you switch to?',
  },
];
