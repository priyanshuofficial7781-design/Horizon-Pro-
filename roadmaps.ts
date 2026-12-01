export interface LearningTopicTemplate {
  topicKey: string;
  category: string;
  title: string;
  totalLectures: number;
  summary: string;
  resources: { label: string; url: string }[];
}

export interface DsaTopicTemplate {
  topic: string;
  order: number;
  summary: string;
  keyPatterns: string[];
}

export interface CyberTopicTemplate {
  topicKey: string;
  title: string;
  summary: string;
  educationalLabIdea: string;
  resources: { label: string; url: string }[];
  quiz: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
}

export interface DataAnalyticsTopicTemplate {
  topicKey: string;
  title: string;
  tool: 'Excel' | 'SQL' | 'Python' | 'Statistics' | 'Data Visualization' | 'Power BI';
  summary: string;
  projectIdea: string;
}

export const LEARNING_CATEGORIES = [
  'BCA Subjects',
  'Data Structures and Algorithms',
  'C++',
  'Cybersecurity',
  'Data Analytics',
  'Artificial Intelligence',
  'Machine Learning',
  'Web Development',
] as const;

export const LEARNING_ROADMAP_TEMPLATES: LearningTopicTemplate[] = [
  // BCA Subjects
  {
    topicKey: 'bca-c-programming',
    category: 'BCA Subjects',
    title: 'C Programming & Memory Fundamentals',
    totalLectures: 12,
    summary: 'Variables, pointers, arrays, structures, file I/O, and modular compilation.',
    resources: [{ label: 'GNU C Reference', url: 'https://www.gnu.org/software/gnu-c-manual/' }],
  },
  {
    topicKey: 'bca-dbms',
    category: 'BCA Subjects',
    title: 'Database Management Systems (DBMS)',
    totalLectures: 14,
    summary: 'ER modeling, relational algebra, normalization (1NF–BCNF), ACID, and SQL.',
    resources: [{ label: 'PostgreSQL Tutorial', url: 'https://www.postgresql.org/docs/current/tutorial.html' }],
  },
  {
    topicKey: 'bca-os',
    category: 'BCA Subjects',
    title: 'Operating Systems Architecture',
    totalLectures: 12,
    summary: 'Process scheduling, deadlocks, virtual memory, paging, and file systems.',
    resources: [{ label: 'OSTEP Free Book', url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/' }],
  },
  {
    topicKey: 'bca-cn',
    category: 'BCA Subjects',
    title: 'Computer Networks & Protocols',
    totalLectures: 10,
    summary: 'OSI vs TCP/IP layers, subnetting, DNS, HTTP/TLS, and routing basics.',
    resources: [{ label: 'MDN HTTP Overview', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview' }],
  },
  // Data Structures and Algorithms
  {
    topicKey: 'dsa-complexity',
    category: 'Data Structures and Algorithms',
    title: 'Asymptotic Analysis & Big-O',
    totalLectures: 6,
    summary: 'Time/space tradeoffs, recurrence relations, and amortized analysis.',
    resources: [{ label: 'CP-Algorithms', url: 'https://cp-algorithms.com/' }],
  },
  {
    topicKey: 'dsa-linear',
    category: 'Data Structures and Algorithms',
    title: 'Linear Structures (Arrays, Linked Lists, Stacks, Queues)',
    totalLectures: 14,
    summary: 'Two pointers, sliding window, monotonic stack, and circular buffers.',
    resources: [{ label: 'VisuAlgo Visualizer', url: 'https://visualgo.net/en' }],
  },
  {
    topicKey: 'dsa-nonlinear',
    category: 'Data Structures and Algorithms',
    title: 'Trees, Heaps, Graphs & Dynamic Programming',
    totalLectures: 18,
    summary: 'Traversals, BST, BFS/DFS, shortest paths, memoization, and tabulation.',
    resources: [{ label: 'VisuAlgo Trees & Graphs', url: 'https://visualgo.net/en/graphds' }],
  },
  // C++
  {
    topicKey: 'cpp-modern-syntax',
    category: 'C++',
    title: 'Modern C++ Core & OOP',
    totalLectures: 12,
    summary: 'References, RAII, smart pointers, classes, inheritance, and polymorphism.',
    resources: [{ label: 'LearnCpp.com', url: 'https://www.learncpp.com/' }],
  },
  {
    topicKey: 'cpp-stl',
    category: 'C++',
    title: 'Standard Template Library (STL)',
    totalLectures: 10,
    summary: 'Vectors, maps, unordered sets, priority queues, iterators, and algorithms.',
    resources: [{ label: 'cppreference STL', url: 'https://en.cppreference.com/w/cpp/container' }],
  },
  // Cybersecurity
  {
    topicKey: 'cyber-net-linux',
    category: 'Cybersecurity',
    title: 'Networking & Linux Security Foundations',
    totalLectures: 12,
    summary: 'Packet inspection concepts, permissions, systemd, SSH hardening, and firewalls.',
    resources: [{ label: 'Linux Journey', url: 'https://linuxjourney.com/' }],
  },
  {
    topicKey: 'cyber-owasp',
    category: 'Cybersecurity',
    title: 'Web Security & OWASP Top 10 Concepts',
    totalLectures: 10,
    summary: 'Authentication hygiene, CSRF, XSS prevention, input validation, and TLS.',
    resources: [{ label: 'OWASP Top 10', url: 'https://owasp.org/www-project-top-ten/' }],
  },
  // Data Analytics
  {
    topicKey: 'da-sql-excel',
    category: 'Data Analytics',
    title: 'SQL Queries & Spreadsheet Modeling',
    totalLectures: 12,
    summary: 'Joins, window functions, CTEs, pivot tables, and data cleaning.',
    resources: [{ label: 'SQLBolt Interactive', url: 'https://sqlbolt.com/' }],
  },
  {
    topicKey: 'da-python-bi',
    category: 'Data Analytics',
    title: 'Python Pandas & BI Storytelling',
    totalLectures: 12,
    summary: 'DataFrames, exploratory data analysis, KPIs, and Power BI dashboards.',
    resources: [{ label: 'Pandas Getting Started', url: 'https://pandas.pydata.org/docs/getting_started/index.html' }],
  },
  // Artificial Intelligence
  {
    topicKey: 'ai-foundations',
    category: 'Artificial Intelligence',
    title: 'Search, Logic & Prompt Engineering',
    totalLectures: 10,
    summary: 'State-space search, heuristics, LLM capabilities, and structured prompting.',
    resources: [{ label: 'Google AI Docs', url: 'https://ai.google.dev/gemini-api/docs' }],
  },
  // Machine Learning
  {
    topicKey: 'ml-supervised',
    category: 'Machine Learning',
    title: 'Supervised Learning & Model Evaluation',
    totalLectures: 14,
    summary: 'Linear/logistic regression, decision trees, cross-validation, and overfitting.',
    resources: [{ label: 'Google ML Crash Course', url: 'https://developers.google.com/machine-learning/crash-course' }],
  },
  // Web Development
  {
    topicKey: 'web-ts-react',
    category: 'Web Development',
    title: 'TypeScript, React & Full-Stack APIs',
    totalLectures: 16,
    summary: 'Semantic HTML/CSS, React hooks, REST APIs, auth flows, and deployment.',
    resources: [{ label: 'React Official Docs', url: 'https://react.dev/learn' }],
  },
];

export const DSA_ROADMAP_TOPICS: DsaTopicTemplate[] = [
  { topic: 'Programming fundamentals', order: 1, summary: 'Loops, functions, complexity, bit manipulation', keyPatterns: ['Dry run tracing', 'Time/Space complexity'] },
  { topic: 'Arrays', order: 2, summary: 'Prefix sums, two pointers, Kadane’s algorithm', keyPatterns: ['Two Pointers', 'Sliding Window', 'Prefix Sum'] },
  { topic: 'Strings', order: 3, summary: 'Frequency maps, palindromes, pattern matching', keyPatterns: ['Sliding Window', 'Hashing'] },
  { topic: 'Searching', order: 4, summary: 'Binary search on arrays and answer spaces', keyPatterns: ['Binary Search', 'Lower/Upper Bound'] },
  { topic: 'Sorting', order: 5, summary: 'Merge sort, quicksort, counting sort, intervals', keyPatterns: ['Divide & Conquer', 'Interval Merge'] },
  { topic: 'Recursion', order: 6, summary: 'Call stack framing, subsets, permutations, backtracking', keyPatterns: ['Pick / Not-Pick', 'Backtracking'] },
  { topic: 'Linked lists', order: 7, summary: 'Fast/slow pointers, reversal, cycle detection', keyPatterns: ['Floyd Cycle', 'Dummy Head'] },
  { topic: 'Stacks', order: 8, summary: 'Valid parentheses, monotonic stack, expression eval', keyPatterns: ['Monotonic Stack', 'Next Greater'] },
  { topic: 'Queues', order: 9, summary: 'BFS queues, circular queues, deque sliding max', keyPatterns: ['Monotonic Deque', 'Level Order'] },
  { topic: 'Trees', order: 10, summary: 'DFS/BFS, BST invariants, LCA, height & diameter', keyPatterns: ['Pre/In/Postorder', 'Level Order'] },
  { topic: 'Graphs', order: 11, summary: 'Adjacency lists, BFS/DFS, topo sort, Dijkstra', keyPatterns: ['Topological Sort', 'Union-Find', 'Shortest Path'] },
  { topic: 'Dynamic programming', order: 12, summary: '1D/2D DP, knapsack, LCS, state transitions', keyPatterns: ['Memoization', 'Tabulation'] },
];

export const CYBERSECURITY_TOPICS: CyberTopicTemplate[] = [
  {
    topicKey: 'cyber-networking',
    title: 'Computer networking',
    summary: 'TCP/IP handshakes, ports, DNS resolution, subnetting, and defensive packet analysis.',
    educationalLabIdea: 'Inspect local loopback HTTP headers in browser DevTools or Wireshark on your own local test server.',
    resources: [{ label: 'Cloudflare Learning Center', url: 'https://www.cloudflare.com/learning/' }],
    quiz: [
      {
        question: 'Which transport protocol performs a three-way handshake (SYN, SYN-ACK, ACK)?',
        options: ['UDP', 'TCP', 'ICMP', 'ARP'],
        correctIndex: 1,
        explanation: 'TCP establishes a reliable connection using SYN, SYN-ACK, and ACK.',
      },
      {
        question: 'Which port is the standard default for HTTPS traffic?',
        options: ['22', '53', '80', '443'],
        correctIndex: 3,
        explanation: 'Port 443 is reserved for HTTP over TLS (HTTPS).',
      },
    ],
  },
  {
    topicKey: 'cyber-linux',
    title: 'Linux fundamentals',
    summary: 'Users, groups, chmod/chown permissions, shell piping, logs, and SSH key management.',
    educationalLabIdea: 'Practice file permission bitmasks (chmod 600 vs 755) inside a local Linux VM or WSL container.',
    resources: [{ label: 'Linux Command Library', url: 'https://linuxcommand.org/' }],
    quiz: [
      {
        question: 'What does permission mode 600 grant on a private SSH key file?',
        options: ['Read/write for everyone', 'Read/write for owner only', 'Execute only for group', 'Read-only for everyone'],
        correctIndex: 1,
        explanation: '6 (4+2) gives owner read and write, while 00 denies group and others.',
      },
      {
        question: 'Which directory typically stores system log files on standard Linux distributions?',
        options: ['/etc/logs', '/var/log', '/usr/bin', '/opt/sys'],
        correctIndex: 1,
        explanation: '/var/log holds rotating system, auth, and kernel logs.',
      },
    ],
  },
  {
    topicKey: 'cyber-os',
    title: 'Operating systems',
    summary: 'Process isolation, privilege rings, memory protection (ASLR/DEP), and patch hygiene.',
    educationalLabIdea: 'Review running processes and open listening ports on your own machine using `ss` or Resource Monitor.',
    resources: [{ label: 'CIS Benchmarks Overview', url: 'https://www.cisecurity.org/cis-benchmarks' }],
    quiz: [
      {
        question: 'What is the primary security purpose of ASLR (Address Space Layout Randomization)?',
        options: ['Compress disk files', 'Randomize memory offsets to hinder memory-corruption exploits', 'Encrypt network packets', 'Accelerate CPU clock speed'],
        correctIndex: 1,
        explanation: 'ASLR randomizes stack/heap/library addresses so hardcoded return addresses fail.',
      },
    ],
  },
  {
    topicKey: 'cyber-fundamentals',
    title: 'Cybersecurity fundamentals',
    summary: 'CIA Triad (Confidentiality, Integrity, Availability), threat modeling, and least privilege.',
    educationalLabIdea: 'Draft a mini threat model (STRIDE) for a student web app you are building in Project Studio.',
    resources: [{ label: 'NIST Cybersecurity Framework', url: 'https://www.nist.gov/cyberframework' }],
    quiz: [
      {
        question: 'Which pillar of the CIA triad is directly protected by cryptographic SHA-256 checksums?',
        options: ['Availability', 'Integrity', 'Redundancy', 'Latency'],
        correctIndex: 1,
        explanation: 'Checksums verify that data has not been altered in transit or at rest (Integrity).',
      },
    ],
  },
  {
    topicKey: 'cyber-web-security',
    title: 'Web security concepts',
    summary: 'Input validation, output encoding (XSS prevention), CSRF defenses, CORS, and parameterized queries.',
    educationalLabIdea: 'Audit your own React + Express project for safe URL checks and parameterized API input validation.',
    resources: [{ label: 'OWASP Cheat Sheet Series', url: 'https://cheatsheetseries.owasp.org/' }],
    quiz: [
      {
        question: 'Which technique is the primary defense against SQL injection?',
        options: ['Base64 encoding inputs', 'Parameterized queries / prepared statements', 'Hiding form fields', 'Disabling HTTPS'],
        correctIndex: 1,
        explanation: 'Parameterized queries separate SQL structure from untrusted data values.',
      },
    ],
  },
  {
    topicKey: 'cyber-cryptography',
    title: 'Cryptography fundamentals',
    summary: 'Symmetric vs asymmetric encryption, TLS certificates, hashing vs encryption, and salting passwords.',
    educationalLabIdea: 'Generate an Ed25519 keypair locally and inspect a public X.509 TLS certificate chain.',
    resources: [{ label: 'Cryptohack Intro', url: 'https://cryptohack.org/' }],
    quiz: [
      {
        question: 'Why should passwords be stored with a unique per-user salt and a slow KDF like Argon2 or bcrypt?',
        options: ['To make passwords shorter', 'To defeat rainbow tables and slow down brute-force cracking', 'To allow plain-text recovery', 'To speed up database backups'],
        correctIndex: 1,
        explanation: 'Salts ensure identical passwords produce different hashes and slow KDFs raise cracking cost.',
      },
    ],
  },
  {
    topicKey: 'cyber-awareness',
    title: 'Security awareness',
    summary: 'Phishing recognition, MFA/passkeys, credential managers, and social engineering resilience.',
    educationalLabIdea: 'Audit your personal accounts to enable phishing-resistant MFA and remove reused passwords.',
    resources: [{ label: 'CISA Secure Our World', url: 'https://www.cisa.gov/secure-our-world' }],
    quiz: [
      {
        question: 'Which MFA factor provides the strongest defense against real-time adversary-in-the-middle phishing?',
        options: ['SMS OTP', 'Email magic code', 'FIDO2 / WebAuthn passkey bound to origin', 'Security questions'],
        correctIndex: 2,
        explanation: 'WebAuthn binds cryptographic assertions to the exact browser origin domain.',
      },
    ],
  },
  {
    topicKey: 'cyber-ethics',
    title: 'Ethical security principles',
    summary: 'Written authorization boundaries, responsible disclosure, defensive mindset, and legal compliance.',
    educationalLabIdea: 'Read a public Vulnerability Disclosure Policy (VDP) to learn how scope and safe harbor work.',
    resources: [{ label: 'OWASP Testing Guide Ethics', url: 'https://owasp.org/www-project-web-security-testing-guide/' }],
    quiz: [
      {
        question: 'Before testing any external system for vulnerabilities, what is strictly mandatory?',
        options: ['Using a VPN', 'Explicit written authorization and defined scope from the system owner', 'Running automated scanners at night', 'Deleting browser cookies'],
        correctIndex: 1,
        explanation: 'Authorized scope in writing separates ethical security work from unauthorized access.',
      },
    ],
  },
];

export const DATA_ANALYTICS_TOPICS: DataAnalyticsTopicTemplate[] = [
  {
    topicKey: 'da-excel',
    title: 'Spreadsheet Modeling, Pivot Tables & XLOOKUP',
    tool: 'Excel',
    summary: 'Data cleaning, conditional aggregations, pivot summaries, and KPI templates.',
    projectIdea: 'Build an expense & study-time summary workbook from exported CSVs.',
  },
  {
    topicKey: 'da-sql',
    title: 'Relational SQL (Joins, Aggregations, CTEs & Window Functions)',
    tool: 'SQL',
    summary: 'Multi-table joins, GROUP BY/HAVING, ranking functions, and cohort queries.',
    projectIdea: 'Analyze an open retail orders dataset with top-N products per region.',
  },
  {
    topicKey: 'da-python',
    title: 'Python Data Wrangling (NumPy & Pandas)',
    tool: 'Python',
    summary: 'Handling missing values, vectorized transforms, groupby pipelines, and merging.',
    projectIdea: 'Clean and profile a messy public CSV dataset in a reproducible notebook.',
  },
  {
    topicKey: 'da-statistics',
    title: 'Applied Statistics & Hypothesis Testing',
    tool: 'Statistics',
    summary: 'Distributions, variance, correlation vs causation, confidence intervals, and A/B tests.',
    projectIdea: 'Evaluate whether two landing variants show statistically significant conversion differences.',
  },
  {
    topicKey: 'da-viz',
    title: 'Data Visualization & Exploratory Storytelling',
    tool: 'Data Visualization',
    summary: 'Chart selection, visual encoding, color-blind accessibility, and annotation clarity.',
    projectIdea: 'Create a 3-chart executive brief highlighting seasonality and outliers.',
  },
  {
    topicKey: 'da-powerbi',
    title: 'Power BI Data Modeling & DAX Measures',
    tool: 'Power BI',
    summary: 'Star schema relationships, Power Query transforms, CALCULATE, and interactive slicers.',
    projectIdea: 'Design a star-schema sales and retention dashboard with drill-through pages.',
  },
];

export const CAREER_CHECKLIST_TEMPLATES: {
  category: 'roadmap' | 'skill' | 'portfolio' | 'checklist';
  title: string;
  level: string;
}[] = [
  { category: 'roadmap', title: 'Complete core CS fundamentals (DSA, DBMS, OS, CN)', level: 'Foundation' },
  { category: 'roadmap', title: 'Solve 50+ curated DSA problems across Easy & Medium', level: 'Core' },
  { category: 'roadmap', title: 'Ship 2+ deployed full-stack or analytics portfolio projects', level: 'Build' },
  { category: 'roadmap', title: 'Complete 3 structured mock interviews and refine weak areas', level: 'Readiness' },
  { category: 'portfolio', title: 'GitHub profile README with pinned repositories & live links', level: 'Essential' },
  { category: 'portfolio', title: 'One-page ATS-friendly fresher resume reviewed for impact', level: 'Essential' },
  { category: 'portfolio', title: 'LinkedIn profile aligned with projects & target fresher role', level: 'Essential' },
  { category: 'checklist', title: 'Prepare 2-minute project walkthrough & architecture explanation', level: 'Interview' },
  { category: 'checklist', title: 'Practice behavioral STAR stories (ownership, debugging, teamwork)', level: 'Interview' },
];

export interface BcaSubjectTemplate {
  topicKey: string;
  semester: string;
  code: string;
  title: string;
  credits: number;
  totalLectures: number;
  summary: string;
}

export const BCA_SEMESTERS = [
  '1st Semester',
  '2nd Semester',
  '3rd Semester',
  '4th Semester',
  '5th Semester',
  '6th Semester',
] as const;

export const BCA_SEMESTER_SUBJECTS: BcaSubjectTemplate[] = [
  {
    topicKey: 'bca-sem1-c',
    semester: '1st Semester',
    code: 'BCA-101',
    title: 'Problem Solving & C Programming',
    credits: 4,
    totalLectures: 14,
    summary: 'Control flow, functions, pointers, arrays, structures, and file I/O.',
  },
  {
    topicKey: 'bca-sem1-digital',
    semester: '1st Semester',
    code: 'BCA-102',
    title: 'Digital Electronics & Logic Design',
    credits: 4,
    totalLectures: 12,
    summary: 'Number systems, Boolean algebra, Karnaugh maps, and combinational circuits.',
  },
  {
    topicKey: 'bca-sem1-math',
    semester: '1st Semester',
    code: 'BCA-103',
    title: 'Foundation Mathematics for Computing',
    credits: 4,
    totalLectures: 12,
    summary: 'Matrices, determinants, limits, differentiation, and set foundations.',
  },
  {
    topicKey: 'bca-sem2-ds',
    semester: '2nd Semester',
    code: 'BCA-201',
    title: 'Data Structures Using C',
    credits: 4,
    totalLectures: 16,
    summary: 'Linked lists, stacks, queues, trees, searching, and sorting algorithms.',
  },
  {
    topicKey: 'bca-sem2-discrete',
    semester: '2nd Semester',
    code: 'BCA-202',
    title: 'Discrete Mathematical Structures',
    credits: 4,
    totalLectures: 12,
    summary: 'Propositional logic, relations, recurrence relations, and graph theory.',
  },
  {
    topicKey: 'bca-sem2-coa',
    semester: '2nd Semester',
    code: 'BCA-203',
    title: 'Computer Organization & Architecture',
    credits: 4,
    totalLectures: 12,
    summary: 'CPU instruction cycles, pipelining, cache memory hierarchy, and I/O.',
  },
  {
    topicKey: 'bca-sem3-dbms',
    semester: '3rd Semester',
    code: 'BCA-301',
    title: 'Database Management Systems (DBMS)',
    credits: 4,
    totalLectures: 14,
    summary: 'ER diagrams, relational algebra, normalization, transactions, and SQL.',
  },
  {
    topicKey: 'bca-sem3-cpp',
    semester: '3rd Semester',
    code: 'BCA-302',
    title: 'Object-Oriented Programming in C++',
    credits: 4,
    totalLectures: 14,
    summary: 'Classes, constructors, inheritance, polymorphism, templates, and STL.',
  },
  {
    topicKey: 'bca-sem3-os',
    semester: '3rd Semester',
    code: 'BCA-303',
    title: 'Operating Systems',
    credits: 4,
    totalLectures: 12,
    summary: 'CPU scheduling, synchronization, deadlocks, paging, and disk scheduling.',
  },
  {
    topicKey: 'bca-sem4-cn',
    semester: '4th Semester',
    code: 'BCA-401',
    title: 'Computer Networks',
    credits: 4,
    totalLectures: 12,
    summary: 'OSI & TCP/IP models, IP addressing, routing protocols, DNS, and HTTP.',
  },
  {
    topicKey: 'bca-sem4-java',
    semester: '4th Semester',
    code: 'BCA-402',
    title: 'Core & Enterprise Java Programming',
    credits: 4,
    totalLectures: 14,
    summary: 'JVM internals, interfaces, collections, exceptions, multithreading, and JDBC.',
  },
  {
    topicKey: 'bca-sem4-se',
    semester: '4th Semester',
    code: 'BCA-403',
    title: 'Software Engineering & SDLC',
    credits: 4,
    totalLectures: 10,
    summary: 'Agile workflows, SRS documentation, UML design, testing, and maintenance.',
  },
  {
    topicKey: 'bca-sem5-web',
    semester: '5th Semester',
    code: 'BCA-501',
    title: 'Full-Stack Web Technologies',
    credits: 4,
    totalLectures: 16,
    summary: 'HTML5, CSS3, TypeScript, React, Node/Express APIs, and authentication.',
  },
  {
    topicKey: 'bca-sem5-python',
    semester: '5th Semester',
    code: 'BCA-502',
    title: 'Python Programming & Data Science',
    credits: 4,
    totalLectures: 14,
    summary: 'Pythonic constructs, NumPy, Pandas, data visualization, and automation.',
  },
  {
    topicKey: 'bca-sem5-infosec',
    semester: '5th Semester',
    code: 'BCA-503',
    title: 'Information & Network Security',
    credits: 4,
    totalLectures: 10,
    summary: 'Cryptography basics, authentication, OWASP vulnerabilities, and defensive hygiene.',
  },
  {
    topicKey: 'bca-sem6-cloud',
    semester: '6th Semester',
    code: 'BCA-601',
    title: 'Cloud Computing & Distributed Systems',
    credits: 4,
    totalLectures: 12,
    summary: 'Virtualization, IaaS/PaaS/SaaS, containers, serverless, and cloud security.',
  },
  {
    topicKey: 'bca-sem6-aiml',
    semester: '6th Semester',
    code: 'BCA-602',
    title: 'Artificial Intelligence & Machine Learning',
    credits: 4,
    totalLectures: 14,
    summary: 'Search heuristics, regression, classification, evaluation metrics, and LLMs.',
  },
  {
    topicKey: 'bca-sem6-capstone',
    semester: '6th Semester',
    code: 'BCA-603',
    title: 'Major Capstone Project & Viva Prep',
    credits: 6,
    totalLectures: 10,
    summary: 'System architecture, implementation, documentation, deployment, and defense.',
  },
];

