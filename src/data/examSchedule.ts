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
    studyTips: ["Revise Newton-Raphson & Bisection methods", "Formulas for Simpson's & Trapezoidal rule", "Error propagation"]
  },
  {
    id: "nov-dm",
    code: "DM",
    subject: "Discrete Mathematics",
    fullName: "Discrete Mathematics (DM)",
    date: "2026-11-17",
    type: "midterm",
    description: "Logic & proofs, set theory, relations, combinatorics, graph theory & trees.",
    studyTips: ["Practice truth tables & predicate logic", "Review relations (equivalence, partial order)", "Graph traversals and Euler/Hamiltonian paths"]
  },
  {
    id: "nov-oops",
    code: "OOPs",
    subject: "Object-Oriented Programming",
    fullName: "Object-Oriented Programming (OOPs)",
    date: "2026-11-18",
    type: "midterm",
    description: "Core OOP concepts: encapsulation, inheritance, polymorphism, abstraction, exception handling & design patterns.",
    studyTips: ["Virtual functions & runtime polymorphism", "Constructors/destructors order", "Key design patterns (Factory, Singleton)"]
  },
  {
    id: "nov-ds",
    code: "DS",
    subject: "Data Structures",
    fullName: "Data Structures (DS)",
    date: "2026-11-19",
    type: "midterm",
    description: "Arrays, linked lists, stacks, queues, binary trees, BSTs, heaps, hashing and sorting algorithms.",
    studyTips: ["Tree traversals (Inorder, Preorder, Postorder)", "Binary Search Tree insertions & deletions", "Stack applications (Infix to Postfix)"]
  },
  {
    id: "nov-dlcd",
    code: "DLCD",
    subject: "Digital Logic & Circuit Design",
    fullName: "Digital Logic & Circuit Design (DLCD)",
    date: "2026-11-20",
    type: "midterm",
    description: "Boolean algebra, Karnaugh maps (K-maps), multiplexers, decoders, flip-flops, registers & counters.",
    studyTips: ["Practice 4-variable K-maps simplification", "Flip-flop conversions (JK to D, T)", "Design of synchronous/asynchronous counters"]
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
    studyTips: ["Review lab manuals & previous code files", "Test viva questions for DS and OOPs labs", "Circuit verification for DLCD lab"]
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
    studyTips: ["Stick to 6-hour sitting blocks", "Complete full syllabus revisions", "Solve previous 5 years question papers"]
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
    studyTips: ["Full syllabus revision", "Numerical solutions of ODEs (Euler, Runge-Kutta)", "Matrix eigenvalues and power method"]
  },
  {
    id: "dec-dm",
    code: "DM",
    subject: "Discrete Mathematics",
    fullName: "DM - Final Semester Exam",
    date: "2026-12-18",
    type: "final",
    description: "Comprehensive Final Semester Examination on Discrete Mathematics.",
    studyTips: ["Recurrence relations & generating functions", "Planar graphs & graph coloring", "Group theory & algebraic structures"]
  },
  {
    id: "dec-dlcd",
    code: "DLCD",
    subject: "Digital Logic & Circuit Design",
    fullName: "DLCD - Final Semester Exam",
    date: "2026-12-21",
    type: "final",
    description: "Comprehensive Final Semester Examination on Digital Logic & Circuit Design.",
    studyTips: ["State reduction & state assignment", "Finite state machines (Mealy & Moore)", "Semiconductor memories & PLA/PAL"]
  },
  {
    id: "dec-ds",
    code: "DS",
    subject: "Data Structures",
    fullName: "DS - Final Semester Exam",
    date: "2026-12-23",
    type: "final",
    description: "Comprehensive Final Semester Examination on Data Structures.",
    studyTips: ["Graph algorithms (Dijkstra, Kruskal, Prim)", "AVL trees and B-Trees", "Time and space complexity proofs"]
  },
  {
    id: "dec-oops",
    code: "OOPs",
    subject: "Object-Oriented Programming",
    fullName: "OOPs - Final Semester Exam",
    date: "2026-12-26",
    type: "final",
    description: "Comprehensive Final Semester Examination on Object-Oriented Programming.",
    studyTips: ["Templates and Generic Programming", "STL containers & algorithms", "SOLID design principles & design patterns"]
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
