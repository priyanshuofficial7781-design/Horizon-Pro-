import {
  AiAgentId,
  AiMemory,
  AppModuleId,
  DerivedMetrics,
  DsaProblem,
  KnowledgeDoc,
  MistakeRecord,
  Note,
  PracticeDifficulty,
  QuestionFormatType,
  GeneratedQuestionItem,
  StudyTask,
} from '../types/horizon';
import { getAgentDefinition } from '../data/aiAgents';
import { searchKnowledgeSources } from './knowledgeParser';

export interface LocalChatbotReplyParams {
  prompt: string;
  agentId: AiAgentId;
  mode?: string;
  contextText?: string;
  notes?: Note[];
  knowledgeDocs?: KnowledgeDoc[];
  aiMemories?: AiMemory[];
  mistakeRecords?: MistakeRecord[];
  dsaProblems?: DsaProblem[];
  studyTasks?: StudyTask[];
  metrics?: DerivedMetrics;
}

export interface LocalChatbotReplyResult {
  reply: string;
  resolvedAgent: AiAgentId;
  providerLabel: string;
  fallbackUsed: true;
  citedSources: string[];
  suggestedActionTab: AppModuleId | '';
  suggestedActionLabel: string;
}

function resolveBestLocalAgent(prompt: string, requestedAgent: AiAgentId): AiAgentId {
  if (requestedAgent && requestedAgent !== 'auto') {
    return requestedAgent === 'planning' ? 'study_planner' : requestedAgent;
  }
  const lower = prompt.toLowerCase();
  if (/\b(bug|debug|fix|error|exception|syntax|segfault|traceback|wrong output)\b/.test(lower)) {
    return 'debug_bot';
  }
  if (/\b(interview|hr|behavioral|mock round|tell me about yourself)\b/.test(lower)) {
    return 'mock_interviewer';
  }
  if (/\b(quiz|test me|mcq|drill|rapid fire)\b/.test(lower)) {
    return 'quiz_bot';
  }
  if (/\b(roadmap|week by week|syllabus|path|from scratch)\b/.test(lower)) {
    return 'roadmap_advisor';
  }
  if (/\b(cyber|owasp|xss|sql injection|tcp|firewall|linux|encryption|port)\b/.test(lower)) {
    return 'cyber_bot';
  }
  if (/\b(hint|socratic|guide me|why does|intuition)\b/.test(lower)) {
    return 'socratic_mentor';
  }
  if (/\b(code|c\+\+|python|java|javascript|sql|dsa|complexity|array|tree|graph)\b/.test(lower)) {
    return 'coding';
  }
  if (/\b(plan|schedule|task|deadline|focus|timetable)\b/.test(lower)) {
    return 'study_planner';
  }
  if (/\b(note|summarize|summary|pdf|document)\b/.test(lower)) {
    return 'document_intelligence';
  }
  return 'socratic_mentor';
}

function analyzeCodeLocally(codeInput: string): string[] {
  const findings: string[] = [];
  const trimmed = codeInput.trim();
  if (!trimmed) return findings;

  // Check balanced brackets/parens/braces
  const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
  const closing = new Set([')', ']', '}']);
  const stack: string[] = [];
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    const prev = i > 0 ? trimmed[i - 1] : '';
    if (ch === "'" && !inDouble && prev !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && prev !== '\\') inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (pairs[ch]) stack.push(ch);
      else if (closing.has(ch)) {
        const top = stack.pop();
        if (!top || pairs[top] !== ch) {
          findings.push(`Mismatched bracket near "${ch}" (character ${i + 1}).`);
          break;
        }
      }
    }
  }
  if (stack.length > 0) {
    findings.push(`Unclosed "${stack[stack.length - 1]}" bracket/brace detected.`);
  }
  if (inSingle || inDouble) {
    findings.push('Unclosed string literal quote detected.');
  }

  // Assignment inside condition check
  if (/\b(if|while)\s*\([^)]*[^=!<>]=[^=][^)]*\)/.test(trimmed)) {
    findings.push('Possible assignment `=` inside an `if`/`while` condition instead of comparison `==` / `===`.');
  }

  // Loop off-by-one or infinite loop signs
  if (/for\s*\([^;]*;\s*[^;]*<=[^;]*\.length\s*;/.test(trimmed)) {
    findings.push('Check `<= .length` in loop condition — arrays are 0-indexed (`< .length` prevents out-of-bounds).');
  }
  if (/while\s*\(\s*(true|1)\s*\)/.test(trimmed) && !/\bbreak\b|\breturn\b/.test(trimmed)) {
    findings.push('Detected `while (true)` / `while (1)` without an obvious `break` or `return` exit condition.');
  }

  // Python def/if/for missing colon
  const pyLines = trimmed.split('\n');
  pyLines.forEach((line, idx) => {
    const clean = line.trim();
    if (/^(def|class|if|elif|else|for|while|try|except)\b/.test(clean) && !clean.endsWith(':') && !clean.includes(';') && !clean.includes('{')) {
      findings.push(`Line ${idx + 1}: Python block header "${clean.slice(0, 36)}" appears to be missing a trailing colon \`: \`.`);
    }
  });

  if (findings.length === 0) {
    findings.push('Brackets and string literals look balanced. Trace edge cases: empty input, single element, negative/zero values, and loop exit conditions.');
  }
  return findings;
}

export function buildLocalChatbotReply(params: LocalChatbotReplyParams): LocalChatbotReplyResult {
  const {
    prompt,
    agentId,
    contextText = '',
    notes = [],
    knowledgeDocs = [],
    aiMemories = [],
    mistakeRecords = [],
    dsaProblems = [],
    studyTasks = [],
    metrics,
  } = params;

  const resolvedAgent = resolveBestLocalAgent(prompt, agentId);
  const agentDef = getAgentDefinition(resolvedAgent);
  const combinedInput = `${prompt}\n${contextText}`.trim();

  const snippets = searchKnowledgeSources(prompt, knowledgeDocs, notes, true, 3);
  const citedSources = snippets.map((s) => s.source);

  const activeMemories = aiMemories.filter((m) => m.active).slice(0, 3);
  const pendingTasks = studyTasks.filter((t) => t.status === 'pending').slice(0, 3);
  const pendingMistakes = mistakeRecords.filter((m) => m.status !== 'understood').slice(0, 3);

  const parts: string[] = [];
  let suggestedActionTab: AppModuleId | '' = '';
  let suggestedActionLabel = '';

  if (resolvedAgent === 'debug_bot' || resolvedAgent === 'coding') {
    const codeTarget = contextText.trim() || (/[{};()=>]|def |class |SELECT /i.test(prompt) ? prompt : '');
    const findings = codeTarget ? analyzeCodeLocally(codeTarget) : [];
    parts.push(`[${agentDef.name} — Zero-Quota Local Analysis]`);
    if (findings.length > 0) {
      parts.push('Static Diagnostics:');
      findings.forEach((f, idx) => parts.push(`${idx + 1}. ${f}`));
    } else {
      parts.push(
        'Paste your code in the Code/Context box or test it directly inside Coding Space (zero-question sandbox) to inspect live stdout/errors.'
      );
    }
    parts.push(
      'Debugging Checklist:\n• Verify base cases (empty array, null, 0, 1 element).\n• Print intermediate state at each loop iteration.\n• Check integer overflow / off-by-one bounds (< vs <=).'
    );
    suggestedActionTab = 'coding_space';
    suggestedActionLabel = 'Test in Coding Space';
  } else if (resolvedAgent === 'socratic_mentor') {
    parts.push(`[${agentDef.name} — Guided Mode]`);
    parts.push(`Let's break down "${prompt.slice(0, 120)}" together step-by-step:`);
    parts.push(
      '1. What are the exact inputs, constraints, and expected outputs?\n2. What is the simplest brute-force approach before optimizing?\n3. Which invariant or data structure (HashMap, Stack, Two Pointers, Binary Search, SQL Join) removes repeated work?\n\nReply with your intuition on step 1 or 2 and we can refine it.'
    );
    suggestedActionTab = 'smart_practice';
    suggestedActionLabel = 'Practice Topic';
  } else if (resolvedAgent === 'mock_interviewer') {
    const lower = prompt.toLowerCase();
    parts.push(`[${agentDef.name} — Structured Round]`);
    if (lower.includes('sql') || lower.includes('data')) {
      parts.push(
        'Interview Question (SQL / Analytics):\n"Explain the difference between WHERE and HAVING, and write a query using a Window Function (ROW_NUMBER or RANK) to find the top 2 salaries per department."\n\nFramework to answer:\n1. State execution order (FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY).\n2. Explain PARTITION BY vs GROUP BY.\n3. Mention tie handling (RANK vs DENSE_RANK).'
      );
    } else if (lower.includes('hr') || lower.includes('behavior')) {
      parts.push(
        'Behavioral Question (STAR Method):\n"Tell me about a tough technical bug or deadline challenge you solved in a project."\n\nStructure your reply using Situation -> Task -> Action (specific technical steps you took) -> Result (measurable improvement).'
      );
    } else {
      parts.push(
        'Technical DSA Question:\n"Given an array of integers and a target sum, how would you find two numbers adding to target in O(n) time? What changes if the array is already sorted?"\n\nFollow-up Check:\n• Explain time vs space tradeoff (Hash Map O(n)/O(n) vs Two Pointers O(n)/O(1) on sorted input).\n• State how you handle duplicate values.'
      );
    }
    suggestedActionTab = 'career';
    suggestedActionLabel = 'Open Career Center';
  } else if (resolvedAgent === 'quiz_bot') {
    parts.push(`[${agentDef.name} — Quick Recall Drill]`);
    parts.push(
      'Quick Question 1: Which data structure guarantees O(1) amortized lookup and why can worst-case degrade to O(n)?\nQuick Question 2: In DBMS, what anomaly does 3NF eliminate beyond 2NF?\nQuick Question 3: What is the key difference between TCP and UDP?\n\nType your answers (or open Smart Practice to generate up to 60 mixed-format questions).'
    );
    suggestedActionTab = 'smart_practice';
    suggestedActionLabel = 'Generate 50+ Questions';
  } else if (resolvedAgent === 'roadmap_advisor') {
    const solved = metrics?.dsaSolved ?? dsaProblems.filter((p) => p.status === 'solved').length;
    parts.push(`[${agentDef.name} — Execution Roadmap]`);
    parts.push(
      `Current tracked progress: ${solved} DSA solved · ${metrics?.courseProgressPercent ?? 0}% course progress · ${metrics?.learningStreak ?? 0}d streak.`
    );
    parts.push(
      'Recommended 4-Week Focus Plan:\n• Week 1: Arrays, Hashing, Two Pointers + SQL SELECT/JOIN fundamentals\n• Week 2: Recursion, Stacks/Queues, Binary Search + OS Processes/Threads\n• Week 3: Trees, BFS/DFS Graphs + DBMS Normalization & Indexing\n• Week 4: Dynamic Programming essentials, Cybersecurity OWASP Top 10 & Mock Interviews'
    );
    suggestedActionTab = 'course_hub';
    suggestedActionLabel = 'Open Course Hub';
  } else if (resolvedAgent === 'cyber_bot') {
    parts.push(`[${agentDef.name} — Defensive Security & Systems]`);
    parts.push(
      'Core Security Reference:\n• Injection (SQLi/XSS): Always use parameterized queries & context-aware output encoding.\n• Auth & Access Control: Enforce least privilege and verify ownership server-side (never trust client-sent role flags).\n• Networking: TLS encrypts transport (HTTPS), TCP handles 3-way handshake (SYN -> SYN-ACK -> ACK), ports 22/80/443/5432.'
    );
    suggestedActionTab = 'cybersecurity';
    suggestedActionLabel = 'Open Cybersecurity';
  } else {
    parts.push(`[${agentDef.name} — Local HORIZON Bot]`);
    if (snippets.length > 0) {
      parts.push('Matched from your workspace knowledge:');
      snippets.forEach((s, idx) => {
        parts.push(`${idx + 1}. [${s.source}] ${s.excerpt.slice(0, 260).replace(/\s+/g, ' ')}...`);
      });
    } else {
      parts.push(
        `Local assistant mode is active while external free AI endpoints are unavailable or at quota. Here is a workspace summary for "${prompt.slice(0, 100)}":`
      );
    }
    if (pendingTasks.length > 0) {
      parts.push(
        `Pending Study Tasks: ${pendingTasks.map((t) => `${t.title} (${t.subject})`).join('; ')}`
      );
    }
    if (pendingMistakes.length > 0) {
      parts.push(
        `Mistakes Due for Review: ${pendingMistakes.map((m) => `${m.topic}: ${m.question.slice(0, 65)}`).join(' | ')}`
      );
    }
    if (activeMemories.length > 0) {
      parts.push(
        `Active Personal Memories Applied: ${activeMemories.map((m) => m.title).join(', ')}`
      );
    }
    if (combinedInput.toLowerCase().includes('code')) {
      suggestedActionTab = 'coding_space';
      suggestedActionLabel = 'Open Coding Space';
    } else {
      suggestedActionTab = 'smart_practice';
      suggestedActionLabel = 'Open Smart Practice';
    }
  }

  return {
    reply: parts.join('\n\n'),
    resolvedAgent,
    providerLabel: 'Local HORIZON Bot (Zero-Quota Fallback)',
    fallbackUsed: true,
    citedSources,
    suggestedActionTab,
    suggestedActionLabel,
  };
}

interface SeedQuestionBlueprint {
  type: QuestionFormatType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

const LOCAL_CS_QUESTION_BANK: SeedQuestionBlueprint[] = [
  {
    type: 'mcq',
    prompt: 'Which time complexity best describes Binary Search on a sorted array of N elements?',
    options: ['O(1)', 'O(log N)', 'O(N)', 'O(N log N)'],
    correctAnswer: 'O(log N)',
    explanation: 'Binary Search halves the search interval on every comparison, taking at most log2(N) steps.',
  },
  {
    type: 'mcq',
    prompt: 'Which data structure follows Last-In, First-Out (LIFO) ordering and powers function call stacks?',
    options: ['Queue', 'Stack', 'Min-Heap', 'Hash Table'],
    correctAnswer: 'Stack',
    explanation: 'A stack pushes and pops from the top, matching nested function invocation frames.',
  },
  {
    type: 'true_false',
    prompt: 'A Hash Table always guarantees O(1) worst-case lookup even when all keys collide into the same bucket.',
    options: ['True', 'False'],
    correctAnswer: 'False',
    explanation: 'In the worst case where every key hashes to the same bucket (chaining), lookup degrades to O(N).',
  },
  {
    type: 'multiple_answer',
    prompt: 'Which of the following sorting algorithms have O(N log N) worst-case time complexity?',
    options: ['Merge Sort', 'Heap Sort', 'Quick Sort', 'Bubble Sort'],
    correctAnswer: 'Merge Sort, Heap Sort',
    explanation: 'Merge Sort and Heap Sort guarantee O(N log N) in the worst case; Quick Sort is O(N^2) worst-case without safeguards.',
  },
  {
    type: 'code_output',
    prompt: 'What does this JavaScript snippet output?\nconst arr = [1, 2, 3];\nconst res = arr.map(x => x * 2).filter(x => x > 2);\nconsole.log(res.join(","));',
    options: ['2,4,6', '4,6', '3,6', '2,4'],
    correctAnswer: '4,6',
    explanation: 'map transforms [1,2,3] to [2,4,6], and filter keeps values > 2, resulting in [4,6].',
  },
  {
    type: 'debugging',
    prompt: 'Find the bug in this C++ binary search loop:\nwhile (left < right) { int mid = (left + right) / 2; if (nums[mid] == target) return mid; ... }\nWhat happens when target is at left == right?',
    options: [],
    correctAnswer: 'Use `while (left <= right)` and compute `left + (right - left) / 2` to avoid missing single-element ranges and integer overflow.',
    explanation: 'Using `<` skips checking when `left == right`, missing valid target positions at single-element intervals.',
  },
  {
    type: 'scenario',
    prompt: 'An API endpoint executes `SELECT * FROM users WHERE name = "${userInput}"`. An attacker sends `\' OR \'1\'=\'1`. What vulnerability is this and how do you fix it?',
    options: [],
    correctAnswer: 'SQL Injection (SQLi); fix by using parameterized queries / prepared statements instead of string concatenation.',
    explanation: 'Prepared statements separate SQL code structure from user-supplied data parameters.',
  },
  {
    type: 'short_answer',
    prompt: 'State the key rule required for a relational table to satisfy Third Normal Form (3NF).',
    options: [],
    correctAnswer: 'It must be in 2NF and have no transitive dependencies (every non-prime attribute depends directly on the primary key).',
    explanation: '3NF removes dependencies between non-key columns, preventing update and deletion anomalies.',
  },
  {
    type: 'descriptive',
    prompt: 'Compare Process and Thread in Operating Systems across memory isolation, creation overhead, and communication cost.',
    options: [],
    correctAnswer: 'Processes have isolated address spaces and higher context-switch overhead; threads share memory within a process, making communication fast but requiring synchronization.',
    explanation: 'Threads share heap/code/open files, whereas processes require IPC mechanisms like pipes or sockets.',
  },
  {
    type: 'mcq',
    prompt: 'Which HTTP status code specifically indicates the client has exceeded an API rate or quota limit?',
    options: ['401 Unauthorized', '403 Forbidden', '429 Too Many Requests', '502 Bad Gateway'],
    correctAnswer: '429 Too Many Requests',
    explanation: 'HTTP 429 communicates rate limiting or quota throttling to the caller.',
  },
  {
    type: 'true_false',
    prompt: 'In SQL, the WHERE clause is evaluated before GROUP BY aggregation, whereas HAVING filters grouped results.',
    options: ['True', 'False'],
    correctAnswer: 'True',
    explanation: 'WHERE filters individual rows first; HAVING filters aggregated groups after GROUP BY.',
  },
  {
    type: 'mcq',
    prompt: 'Which traversal of a Binary Search Tree (BST) visits nodes in ascending sorted order?',
    options: ['Preorder', 'Inorder', 'Postorder', 'Level-order'],
    correctAnswer: 'Inorder',
    explanation: 'Inorder traversal visits Left subtree -> Root -> Right subtree, yielding sorted keys for a valid BST.',
  },
  {
    type: 'code_output',
    prompt: 'What is printed by this Python snippet?\nx = [10, 20, 30]\ny = x\ny.append(40)\nprint(len(x))',
    options: ['3', '4', 'Error', '0'],
    correctAnswer: '4',
    explanation: '`y = x` aliases the same list object in memory, so mutating `y` mutates `x` as well.',
  },
  {
    type: 'mcq',
    prompt: 'Which graph algorithm finds shortest paths from a single source when all edge weights are non-negative?',
    options: ['Kruskal’s Algorithm', 'Dijkstra’s Algorithm', 'Topological Sort', 'Floyd-Warshall'],
    correctAnswer: 'Dijkstra’s Algorithm',
    explanation: 'Dijkstra greedily relaxes edges with a priority queue assuming non-negative weights.',
  },
  {
    type: 'multiple_answer',
    prompt: 'Which properties belong to ACID transactions in relational databases?',
    options: ['Atomicity', 'Consistency', 'Availability', 'Durability'],
    correctAnswer: 'Atomicity, Consistency, Durability',
    explanation: 'ACID stands for Atomicity, Consistency, Isolation, and Durability (Availability is from CAP theorem).',
  },
  {
    type: 'true_false',
    prompt: 'Breadth-First Search (BFS) guarantees finding the shortest path in terms of edge count on an unweighted graph.',
    options: ['True', 'False'],
    correctAnswer: 'True',
    explanation: 'BFS explores vertices layer-by-layer by hop distance, reaching any node via minimal edges first.',
  },
  {
    type: 'short_answer',
    prompt: 'What is the difference between `==` and `===` in JavaScript?',
    options: [],
    correctAnswer: '`==` performs type coercion before comparing values, whereas `===` checks strict equality of both type and value.',
    explanation: 'Strict equality avoids unexpected coercions like `"0" == 0` returning true.',
  },
  {
    type: 'debugging',
    prompt: 'A React component updates `items.push(newItem); setItems(items);` and the UI does not re-render. Why?',
    options: [],
    correctAnswer: 'Mutating the array in place preserves the same object reference; create a new array `[...items, newItem]`.',
    explanation: 'React uses Object.is reference equality to detect state updates.',
  },
  {
    type: 'scenario',
    prompt: 'Your SQL query takes 4 seconds on a 5M-row table filtering by `WHERE customer_email = ?`. What is the first optimization to evaluate?',
    options: [],
    correctAnswer: 'Verify with EXPLAIN and add an index on `customer_email` to replace a full table scan with an index lookup.',
    explanation: 'B-tree indexing turns O(N) sequential scans into O(log N) lookups for selective equality filters.',
  },
  {
    type: 'mcq',
    prompt: 'Which TCP/IP layer handles IP addressing and packet routing between networks?',
    options: ['Application Layer', 'Transport Layer', 'Network / Internet Layer', 'Data Link Layer'],
    correctAnswer: 'Network / Internet Layer',
    explanation: 'IP operates at the Network/Internet layer to route packets across hops.',
  },
];

export function buildLocalQuestionBankFallback(params: {
  subject: string;
  topic: string;
  difficulty: PracticeDifficulty;
  questionTypes: QuestionFormatType[];
  count: number;
  sourceText?: string;
}): GeneratedQuestionItem[] {
  const { subject, topic, difficulty, questionTypes, count, sourceText = '' } = params;
  const safeCount = Math.max(1, Math.min(60, count));
  const formats: QuestionFormatType[] = questionTypes.length > 0 ? questionTypes : ['mcq'];

  const sourceSentences = sourceText
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25 && s.length <= 240);

  const generated: GeneratedQuestionItem[] = [];
  const usedPrompts = new Set<string>();

  // 1. Extract source-grounded questions first if notes/PDF text was supplied
  for (let i = 0; i < sourceSentences.length && generated.length < safeCount; i++) {
    const sent = sourceSentences[i];
    const fmt = formats[generated.length % formats.length];
    const qId = `local_src_${Date.now().toString(36)}_${generated.length}`;

    if (fmt === 'true_false') {
      const prompt = `[${subject} · ${topic}] Verify this statement from your study material: "${sent}"`;
      if (!usedPrompts.has(prompt)) {
        usedPrompts.add(prompt);
        generated.push({
          id: qId,
          type: 'true_false',
          prompt,
          options: ['True', 'False'],
          correctAnswer: 'True',
          explanation: `Directly supported by your supplied study text: "${sent}"`,
        });
      }
    } else if (fmt === 'short_answer' || fmt === 'descriptive') {
      const prompt = `[${difficulty}] Explain the significance and practical implication of this concept in ${topic}: "${sent}"`;
      if (!usedPrompts.has(prompt)) {
        usedPrompts.add(prompt);
        generated.push({
          id: qId,
          type: fmt,
          prompt,
          options: [],
          correctAnswer: sent,
          explanation: `Key takeaway grounded in your uploaded material for ${subject} (${topic}).`,
        });
      }
    } else {
      const prompt = `Based on your ${topic} study material, which statement accurately captures the core idea: "${sent.slice(0, 95)}..."?`;
      const correct = sent.slice(0, 140);
      if (!usedPrompts.has(prompt)) {
        usedPrompts.add(prompt);
        generated.push({
          id: qId,
          type: 'mcq',
          prompt,
          options: [
            correct,
            `None of the rules in ${topic} apply to this case.`,
            `This statement only holds when ${subject} ignores constraints.`,
            `It requires O(2^N) brute force in every scenario.`,
          ],
          correctAnswer: correct,
          explanation: `Extracted from your study source under ${subject} (${topic}).`,
        });
      }
    }
  }

  // 2. Fill remaining up to safeCount from curated CS blueprints + topic-parameterized variations
  const matchingSeeds = LOCAL_CS_QUESTION_BANK.filter((item) => formats.includes(item.type));
  const pool = matchingSeeds.length > 0 ? matchingSeeds : LOCAL_CS_QUESTION_BANK;

  const angles = [
    'Fundamentals',
    'Time & Space Complexity',
    'Edge Cases & Pitfalls',
    'Practical Tradeoffs',
    'Debugging & Verification',
    'System Behavior',
  ];

  let pass = 0;
  while (generated.length < safeCount && pass < safeCount * 3) {
    const idx = pass % pool.length;
    const cycle = Math.floor(pass / pool.length);
    const seed = pool[idx];
    const fmt = formats[generated.length % formats.length];
    const angle = angles[(generated.length + cycle) % angles.length];

    let prompt = seed.prompt;
    let type = seed.type;
    let options = [...seed.options];
    let correctAnswer = seed.correctAnswer;
    let explanation = seed.explanation;

    if (cycle > 0 || !formats.includes(seed.type)) {
      type = fmt;
      if (fmt === 'true_false') {
        prompt = `[${subject} · ${topic} · ${angle} #${generated.length + 1}] In ${topic}, ignoring boundary conditions and constraint checks causes silent logic errors or degraded worst-case complexity.`;
        options = ['True', 'False'];
        correctAnswer = 'True';
        explanation = `Boundary validation and complexity awareness are essential across ${topic} (${difficulty} level).`;
      } else if (fmt === 'mcq') {
        prompt = `[${subject} · ${topic} · ${angle} #${generated.length + 1}] When analyzing a ${difficulty.toLowerCase()} ${topic} problem, what is the strongest engineering practice first?`;
        options = [
          'Clarify input constraints, edge cases, and target complexity before coding',
          'Skip edge cases and optimize prematurely without measuring',
          'Hardcode sample test values to pass initial checks',
          'Avoid modularizing logic or checking data invariants',
        ];
        correctAnswer = options[0];
        explanation = `Clarifying constraints and invariants prevents off-by-one bugs and chooses the right algorithm for ${topic}.`;
      } else if (fmt === 'multiple_answer') {
        prompt = `[${subject} · ${topic} · #${generated.length + 1}] Which practices improve reliability when working on ${topic}?`;
        options = [
          'Testing empty, single-item, and boundary inputs',
          'Verifying time and space complexity against constraints',
          'Ignoring error handling to keep code shorter',
          'Tracing state transitions step-by-step on small inputs',
        ];
        correctAnswer = `${options[0]}, ${options[1]}, ${options[3]}`;
        explanation = 'Boundary tests, complexity checks, and dry runs all prevent subtle defects.';
      } else if (fmt === 'code_output') {
        prompt = `[${topic} Trace #${generated.length + 1}] Trace the output of:\nlet total = 0;\nfor (let i = 1; i <= ${3 + (cycle % 4)}; i++) total += i;\nconsole.log(total);`;
        const n = 3 + (cycle % 4);
        const sum = (n * (n + 1)) / 2;
        options = [String(sum), String(sum - n), String(sum + 1), String(n * n)];
        correctAnswer = String(sum);
        explanation = `Sum of integers 1..${n} equals ${n} * (${n} + 1) / 2 = ${sum}.`;
      } else if (fmt === 'debugging') {
        prompt = `[${subject} · ${topic} Debug #${generated.length + 1}] A loop iterates \`for (i = 0; i <= arr.length; i++)\` and crashes or reads \`undefined\`. Identify the exact defect and fix.`;
        options = [];
        correctAnswer = 'Off-by-one bound (`<=` instead of `<`); change loop condition to `i < arr.length`.';
        explanation = 'Valid 0-based array indices run from 0 through arr.length - 1.';
      } else if (fmt === 'scenario') {
        prompt = `[${subject} · ${topic} Scenario #${generated.length + 1}] Your ${topic} module works on 100 items locally but stalls on 500,000 items in production. Describe how you diagnose and improve it.`;
        options = [];
        correctAnswer = 'Profile the bottleneck, check for O(N^2) nested loops or missing database/hash indexes, and replace with O(N log N) or O(N) lookups.';
        explanation = 'Quadratic growth or unindexed scans dominate at scale.';
      } else {
        prompt = `[${subject} · ${topic} · ${angle} #${generated.length + 1}] Summarize the core invariant, one common mistake, and complexity consideration in ${topic}.`;
        options = [];
        correctAnswer = `Verify core invariants in ${topic}, guard boundary inputs (empty/null/max), and balance time vs auxiliary memory.`;
        explanation = `Self-explanation reinforces conceptual transfer in ${subject} (${topic}).`;
      }
    }

    if (!usedPrompts.has(prompt)) {
      usedPrompts.add(prompt);
      generated.push({
        id: `local_q_${Date.now().toString(36)}_${generated.length}`,
        type,
        prompt,
        options,
        correctAnswer,
        explanation,
      });
    }
    pass++;
  }

  return generated.slice(0, safeCount);
}
