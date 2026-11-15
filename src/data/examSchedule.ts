export interface ExamScheduleEvent {
  id: string;
  code: string;
  subject: string;
  fullName: string;
  date: string; // YYYY-MM-DD
  endDate?: string; // For multiday events like Lab week
  type: "midterm" | "lab" | "holiday" | "final";
  description: string;
  studyTips: string[];
  keyFormulaOrConcept?: string;
  highYieldTopics?: string[];
}

export const EXAM_SCHEDULE: ExamScheduleEvent[] = [
  // --- November Exams ---
  {
    id: "nov-cm",
    code: "CM",
    subject: "Computational Methods",
    fullName: "Computational Methods (CM)",
    date: "2026-11-16",
    type: "midterm",
    description: "Numerical analysis, root-finding algorithms, linear systems, interpolation & numerical integration.",
    studyTips: [
      "Revise Newton-Raphson & Bisection methods",
      "Formulas for Simpson's 1/3 & Trapezoidal rule",
      "Error propagation & Gauss-Seidel convergence"
    ],
    keyFormulaOrConcept: "Newton-Raphson: x₁ = x₀ - f(x₀)/f'(x₀) • Simpson's 1/3: (h/3)[y₀ + 4∑y_odd + 2∑y_even + y_n]",
    highYieldTopics: ["Newton-Raphson", "Bisection", "Simpson's 1/3", "Trapezoidal Rule", "Gauss-Seidel"]
  },
  {
    id: "nov-dm",
    code: "DM",
    subject: "Discrete Mathematics",
    fullName: "Discrete Mathematics (DM)",
    date: "2026-11-17",
    type: "midterm",
    description: "Logic & proofs, set theory, relations, combinatorics, graph theory & trees.",
    studyTips: [
      "Practice truth tables & predicate logic proofs",
      "Review relations (equivalence, partial order, Hasse diagrams)",
      "Graph traversals (Eulerian & Hamiltonian paths)"
    ],
    keyFormulaOrConcept: "Equivalence: Reflexive + Symmetric + Transitive • Handshaking: ∑deg(v) = 2|E| • Euler: V - E + F = 2",
    highYieldTopics: ["Truth Tables", "Equivalence Relations", "Euler/Hamiltonian", "Hasse Diagrams", "Pigeonhole Principle"]
  },
  {
    id: "nov-oops",
    code: "OOPs",
    subject: "Object-Oriented Programming",
    fullName: "Object-Oriented Programming (OOPs)",
    date: "2026-11-18",
    type: "midterm",
    description: "Core OOP concepts: encapsulation, inheritance, polymorphism, abstraction, exception handling & design patterns.",
    studyTips: [
      "Virtual functions, vtables & runtime polymorphism",
      "Constructors & destructors execution order in inheritance",
      "Key design patterns (Singleton, Factory, Strategy)"
    ],
    keyFormulaOrConcept: "Pure Virtual: virtual void fn() = 0; (Abstract) • Constructors: Base → Derived, Destructors: Derived → Base",
    highYieldTopics: ["Virtual Functions", "Multiple Inheritance", "Diamond Problem", "Singleton Pattern", "Factory Pattern"]
  },
  {
    id: "nov-ds",
    code: "DS",
    subject: "Data Structures",
    fullName: "Data Structures (DS)",
    date: "2026-11-19",
    type: "midterm",
    description: "Arrays, linked lists, stacks, queues, binary trees, BSTs, heaps, hashing and sorting algorithms.",
    studyTips: [
      "Tree traversals (Inorder, Preorder, Postorder)",
      "Binary Search Tree insertions & node deletions",
      "Stack applications (Infix to Postfix conversion & evaluation)"
    ],
    keyFormulaOrConcept: "Inorder(BST) = Sorted Order • Binary Heap: Left = 2i+1, Right = 2i+2 • Stack: LIFO, Queue: FIFO",
    highYieldTopics: ["BST Insertion/Deletion", "Infix to Postfix", "Binary Heaps", "Circular Queues", "Quick/Merge Sort"]
  },
  {
    id: "nov-dlcd",
    code: "DLCD",
    subject: "Digital Logic & Circuit Design",
    fullName: "Digital Logic & Circuit Design (DLCD)",
    date: "2026-11-20",
    type: "midterm",
    description: "Boolean algebra, Karnaugh maps (K-maps), multiplexers, decoders, flip-flops, registers & counters.",
    studyTips: [
      "Practice 4-variable K-maps simplification with don't care conditions",
      "Flip-flop conversions (JK to D, T)",
      "Design of synchronous & asynchronous Mod-N counters"
    ],
    keyFormulaOrConcept: "JK Flip-Flop: Q_next = JQ̄ + K̄Q • D Flip-Flop: Q_next = D • T Flip-Flop: Q_next = T ⊕ Q",
    highYieldTopics: ["4-Var K-Maps", "JK to D/T Conversions", "Mod-N Counters", "Multiplexers 8:1", "Decoders 3:8"]
  },

  // --- Lab Practical Week ---
  {
    id: "nov-labs",
    code: "LABS",
    subject: "Lab Practical Exams",
    fullName: "Semester Practical & Lab Exams",
    date: "2026-11-26",
    endDate: "2026-12-02",
    type: "lab",
    description: "Practical lab examinations running for the entire week covering programming & hardware lab sessions.",
    studyTips: [
      "Review lab manuals & previous code files",
      "Test viva questions for DS and OOPs labs",
      "Circuit verification & IC pinouts for DLCD lab"
    ],
    keyFormulaOrConcept: "Check pointer bounds in DS • Verify virtual function overrides in OOPs • IC pinouts: 7408, 7432, 7404, 7476",
    highYieldTopics: ["DS Pointer Code", "OOPs Classes & Methods", "DLCD IC Wiring", "Viva Questions", "Lab Record Submission"]
  },

  // --- College Holidays ---
  {
    id: "dec-holidays",
    code: "HOLIDAYS",
    subject: "College Holidays / Study Leave",
    fullName: "College Holidays & Preparation Leave",
    date: "2026-12-05",
    type: "holiday",
    description: "College holidays commence. Dedicated prep period for final semester examinations.",
    studyTips: [
      "Stick to 6-hour sitting blocks every day",
      "Complete full syllabus revisions for all subjects",
      "Solve previous 5 years question papers under timed conditions"
    ],
    keyFormulaOrConcept: "6 Hours Deep Sitting Daily • 2 Parallel Subjects Revisions • 5 Years PYQ Solving",
    highYieldTopics: ["6h Sitting Goal", "PYQ Solving", "Formula Revisions", "Full Mock Tests"]
  },

  // --- December Final Semester Exams ---
  {
    id: "dec-cm",
    code: "CM",
    subject: "Computational Methods",
    fullName: "CM - Final Semester Exam",
    date: "2026-12-16",
    type: "final",
    description: "Comprehensive Final Semester Examination on Computational Methods.",
    studyTips: [
      "Full syllabus revision across all units",
      "Numerical solutions of ODEs (Euler, Modified Euler, Runge-Kutta 4th order)",
      "Matrix eigenvalues and Power method for dominant eigenvalue"
    ],
    keyFormulaOrConcept: "Runge-Kutta 4th Order: k₁..k₄ weighted formula • Euler's: y_{n+1} = y_n + h·f(x_n, y_n)",
    highYieldTopics: ["Runge-Kutta 4th Order", "Power Method", "Euler's Method", "Lagrange Interpolation", "Gauss Elimination"]
  },
  {
    id: "dec-dm",
    code: "DM",
    subject: "Discrete Mathematics",
    fullName: "DM - Final Semester Exam",
    date: "2026-12-18",
    type: "final",
    description: "Comprehensive Final Semester Examination on Discrete Mathematics.",
    studyTips: [
      "Linear recurrence relations & generating functions",
      "Planar graphs, Euler's formula & graph coloring chromatic number",
      "Group theory, subgroups, cosets & Lagrange's theorem"
    ],
    keyFormulaOrConcept: "Recurrence: characteristic root method • Chromatic number χ(G) • Lagrange's Theorem: |H| divides |G|",
    highYieldTopics: ["Recurrence Relations", "Generating Functions", "Graph Coloring", "Planar Graphs", "Lagrange's Theorem"]
  },
  {
    id: "dec-dlcd",
    code: "DLCD",
    subject: "Digital Logic & Circuit Design",
    fullName: "DLCD - Final Semester Exam",
    date: "2026-12-21",
    type: "final",
    description: "Comprehensive Final Semester Examination on Digital Logic & Circuit Design.",
    studyTips: [
      "State reduction & state assignment methods",
      "Finite state machines: Mealy vs Moore state diagrams & design",
      "Semiconductor memories & Programmable Logic (PLA vs PAL)"
    ],
    keyFormulaOrConcept: "Mealy Machine: Output depends on state AND input • Moore Machine: Output depends on state only • PLA: AND & OR programmable",
    highYieldTopics: ["Mealy & Moore FSM", "State Reduction", "PLA vs PAL", "Synchronous Counters", "Shift Registers"]
  },
  {
    id: "dec-ds",
    code: "DS",
    subject: "Data Structures",
    fullName: "DS - Final Semester Exam",
    date: "2026-12-23",
    type: "final",
    description: "Comprehensive Final Semester Examination on Data Structures.",
    studyTips: [
      "Graph algorithms: Dijkstra's shortest path, Kruskal's & Prim's MST",
      "Height-balanced trees: AVL tree rotations (LL, RR, LR, RL) & B-Trees",
      "Asymptotic time and space complexity formal proofs"
    ],
    keyFormulaOrConcept: "Dijkstra: O((V+E) log V) • Prim/Kruskal MST • AVL Balance Factor: {-1, 0, +1} • B-Tree Order m",
    highYieldTopics: ["Dijkstra Shortest Path", "Kruskal & Prim MST", "AVL Rotations", "B-Trees", "Hash Collision Resolution"]
  },
  {
    id: "dec-oops",
    code: "OOPs",
    subject: "Object-Oriented Programming",
    fullName: "OOPs - Final Semester Exam",
    date: "2026-12-26",
    type: "final",
    description: "Comprehensive Final Semester Examination on Object-Oriented Programming.",
    studyTips: [
      "C++ Templates & Generic Programming (function & class templates)",
      "Standard Template Library (STL): vector, map, set, iterators & time complexity",
      "SOLID design principles & design patterns (Observer, Factory, Singleton)"
    ],
    keyFormulaOrConcept: "template<typename T> • STL: std::vector O(1) amortized, std::map O(log n) • SOLID: Single Resp, Open/Closed, Liskov, Interface Seg, Dep Inversion",
    highYieldTopics: ["C++ Templates", "STL Containers", "SOLID Principles", "Observer Pattern", "Exception Handling"]
  }
];

/**
 * Returns event occurring on a specific date (if any)
 */
export function getExamEventOnDate(dateStr: string): ExamScheduleEvent | undefined {
  return EXAM_SCHEDULE.find(event => {
    if (event.endDate) {
      return dateStr >= event.date && dateStr <= event.endDate;
    }
    return event.date === dateStr;
  });
}

/**
 * Returns the next upcoming exam relative to the provided date
 */
export function getNextUpcomingExam(dateStr: string): {
  event: ExamScheduleEvent | null;
  daysRemaining: number;
  isToday: boolean;
} {
  // 1. Check if there is an exam today
  const todayEvent = EXAM_SCHEDULE.find(event => event.date === dateStr);
  if (todayEvent) {
    return {
      event: todayEvent,
      daysRemaining: 0,
      isToday: true
    };
  }

  // 2. Check upcoming future events
  const futureEvents = EXAM_SCHEDULE.filter(event => event.date > dateStr).sort(
    (a, b) => a.date.localeCompare(b.date)
  );

  if (futureEvents.length === 0) {
    return { event: null, daysRemaining: 0, isToday: false };
  }

  const next = futureEvents[0];
  const currentDate = new Date(dateStr + "T00:00:00");
  const targetDate = new Date(next.date + "T00:00:00");
  const diffTime = targetDate.getTime() - currentDate.getTime();
  const daysRemaining = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

  return {
    event: next,
    daysRemaining,
    isToday: false
  };
}

/**
 * Generate iCalendar (.ics) format string for Google Calendar, Apple Calendar, Outlook
 */
export function generateICSContent(): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Check-me//Study Tracker Exam Datesheet//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Semester Exam Datesheet & Schedule",
    "X-WR-TIMEZONE:Asia/Kolkata"
  ];

  for (const event of EXAM_SCHEDULE) {
    const cleanDate = event.date.replace(/-/g, "");
    const uid = `${event.id}-2026@checkme.study`;
    const summary = event.type === "holiday"
      ? `College Holidays Start`
      : event.type === "lab"
      ? `Lab Practical Exams Week`
      : `EXAM: ${event.code} (${event.subject})`;

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${uid}`);
    lines.push(`DTSTAMP:20261116T000000Z`);

    if (event.endDate) {
      const endD = new Date(event.endDate + "T00:00:00");
      endD.setDate(endD.getDate() + 1);
      const cleanEnd = endD.toISOString().slice(0, 10).replace(/-/g, "");
      lines.push(`DTSTART;VALUE=DATE:${cleanDate}`);
      lines.push(`DTEND;VALUE=DATE:${cleanEnd}`);
    } else {
      // 09:30 AM to 12:30 PM
      lines.push(`DTSTART:${cleanDate}T093000`);
      lines.push(`DTEND:${cleanDate}T123000`);
    }

    lines.push(`SUMMARY:${summary}`);
    lines.push(`DESCRIPTION:${event.description} Study tips: ${event.studyTips.join(", ")}`);
    lines.push(`STATUS:CONFIRMED`);

    // Add reminder alarms (1 day before + 4 hours before)
    lines.push("BEGIN:VALARM");
    lines.push("TRIGGER:-P1D");
    lines.push("ACTION:DISPLAY");
    lines.push(`DESCRIPTION:Reminder: Tomorrow is ${summary}! Revise key topics.`);
    lines.push("END:VALARM");

    lines.push("BEGIN:VALARM");
    lines.push("TRIGGER:-PT4H");
    lines.push("ACTION:DISPLAY");
    lines.push(`DESCRIPTION:Final 4-hour check for ${summary}!`);
    lines.push("END:VALARM");

    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
