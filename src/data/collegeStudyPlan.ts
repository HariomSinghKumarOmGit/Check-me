/**
 * Daily 1-Hour College Study Plan for November & December 2026.
 * Tailored for passing exams from ground zero (book unopened).
 * Each subject has 4 units, covered repeatedly with 1 unit per day.
 * Subjects:
 * 1. NCMAF / CM: Numerical & Computational Methods / Applied Math
 * 2. DM: Discrete Mathematics
 * 3. OOPs: Object-Oriented Programming (C++)
 * 4. DS: Data Structures
 * 5. DLCD: Digital Logic & Circuit Design
 */

export interface CollegeDailyUnitPlan {
  date: string; // YYYY-MM-DD
  subjectCode: "NCMAF" | "DM" | "OOPS" | "DS" | "DLCD";
  subjectName: string;
  unitNumber: 1 | 2 | 3 | 4;
  unitTitle: string;
  coreFocus: string;
  passStrategyTips: string[];
  keyFormulaOrDiagram: string;
  cycleNumber: number; // 1st pass, 2nd pass, or Final Sprint
}

export const COLLEGE_SUBJECTS = {
  NCMAF: {
    name: "Numerical & Computational Methods (NCMAF)",
    units: [
      {
        unit: 1,
        title: "Roots of Equations & Error Analysis",
        topics: "Bisection Method, Regula-Falsi (False Position), Newton-Raphson & Error Propagation",
        formula: "Newton-Raphson: x₁ = x₀ - f(x₀)/f'(x₀) (Quadratic convergence)",
        mustPassQuestions: ["2 problems on Newton-Raphson", "1 problem on Bisection (3 iterations)"]
      },
      {
        unit: 2,
        title: "Linear Systems & Matrix Inversion",
        topics: "Gauss Elimination, Gauss-Jordan, LU Decomposition (Crout/Doolittle) & Gauss-Seidel Iteration",
        formula: "Gauss-Seidel: Diagonal dominance condition |a_ii| > ∑|a_ij|",
        mustPassQuestions: ["Solve 3x3 system via Gauss-Seidel", "LU Decomposition steps"]
      },
      {
        unit: 3,
        title: "Interpolation & Curve Fitting",
        topics: "Newton's Forward & Backward Interpolation, Lagrange's Interpolation & Least Squares Line Fitting",
        formula: "Lagrange: P(x) = ∑ y_i · ∏(x - x_j)/(x_i - x_j) (unequal intervals)",
        mustPassQuestions: ["Lagrange interpolation for 4 points", "Newton forward difference table"]
      },
      {
        unit: 4,
        title: "Numerical Integration & ODEs",
        topics: "Trapezoidal Rule, Simpson's 1/3 & 3/8 Rules, Euler's Method & Runge-Kutta 4th Order (RK4)",
        formula: "Simpson's 1/3: (h/3)[(y₀ + y_n) + 4∑y_odd + 2∑y_even] • RK4 weighted average",
        mustPassQuestions: ["Simpson's 1/3 calculation with 6 intervals", "RK4 single step evaluation"]
      }
    ]
  },
  DM: {
    name: "Discrete Mathematics (DM)",
    units: [
      {
        unit: 1,
        title: "Sets, Relations & Functions",
        topics: "Equivalence Relations, Partial Order Relations, Hasse Diagrams, Lattices & Pigeonhole Principle",
        formula: "Equivalence = Reflexive + Symmetric + Transitive • Pigeonhole: ⌈n/k⌉",
        mustPassQuestions: ["Verify equivalence relation", "Draw Hasse diagram & find GLB/LUB", "2 Pigeonhole word problems"]
      },
      {
        unit: 2,
        title: "Mathematical Logic & Proofs",
        topics: "Propositional Logic, Truth Tables, Tautologies, Predicate Logic, Universal/Existential Quantifiers & Proof by Induction",
        formula: "P → Q ≡ ¬P ∨ Q • De Morgan: ¬(P ∧ Q) ≡ ¬P ∨ ¬Q",
        mustPassQuestions: ["Prove tautology via truth table & equivalence laws", "Mathematical induction on summation"]
      },
      {
        unit: 3,
        title: "Combinatorics & Recurrence Relations",
        topics: "Permutations & Combinations, Generating Functions, Solving Homogeneous & Non-Homogeneous Linear Recurrence Relations",
        formula: "Characteristic equation: ar² + br + c = 0 → Roots r₁, r₂ → a_n = C₁(r₁)ⁿ + C₂(r₂)ⁿ",
        mustPassQuestions: ["Solve recurrence relation a_n - 5a_{n-1} + 6a_{n-2} = 0", "Inclusion-Exclusion problem"]
      },
      {
        unit: 4,
        title: "Graph Theory & Trees",
        topics: "Eulerian & Hamiltonian Graphs, Planar Graphs (Euler's Formula), Graph Coloring (Chromatic Number) & Spanning Trees",
        formula: "Handshaking Theorem: ∑deg(v) = 2|E| • Euler Planar: V - E + F = 2",
        mustPassQuestions: ["Prove Handshaking theorem", "Euler vs Hamiltonian criteria", "Find Chromatic number of given graph"]
      }
    ]
  },
  OOPS: {
    name: "Object-Oriented Programming (OOPs / C++)",
    units: [
      {
        unit: 1,
        title: "OOP Foundations & Classes",
        topics: "Encapsulation, Data Hiding, Constructors (Default, Parameterized, Copy), Destructors, this Pointer & Friend Functions",
        formula: "ClassName(const ClassName &obj); // Copy Constructor • friend void helper();",
        mustPassQuestions: ["Write class with copy constructor & deep copy pointer", "Difference between struct and class"]
      },
      {
        unit: 2,
        title: "Inheritance & Access Control",
        topics: "Single, Multiple, Multilevel, Hierarchical & Hybrid Inheritance; Constructor order of execution; Diamond Problem resolution",
        formula: "class Derived : virtual public Base // Resolves diamond ambiguity",
        mustPassQuestions: ["Write code demonstrating virtual base class for diamond problem", "Constructor calling order"]
      },
      {
        unit: 3,
        title: "Polymorphism & Virtual Functions",
        topics: "Function Overloading, Operator Overloading (+, <<, =), Virtual Functions, Pure Virtual Functions & Abstract Classes",
        formula: "virtual void display() = 0; // Pure Virtual Function • vptr & vtable runtime dispatch",
        mustPassQuestions: ["Operator overloading code for Complex numbers", "Abstract class vs Interface pattern"]
      },
      {
        unit: 4,
        title: "Templates, STL & Exception Handling",
        topics: "Function & Class Templates, Standard Template Library (std::vector, std::map), try-catch-throw blocks & custom exceptions",
        formula: "template <typename T> class Stack { T arr[100]; }; • try { throw err; } catch(...) {}",
        mustPassQuestions: ["Write generic template function for swapping/sorting", "Exception handling syntax and code"]
      }
    ]
  },
  DS: {
    name: "Data Structures (DS)",
    units: [
      {
        unit: 1,
        title: "Arrays, Complexity & Linked Lists",
        topics: "Time & Space Complexity Big-O, Singly Linked List, Doubly Linked List & Circular Linked List (Insert, Delete, Reverse)",
        formula: "Singly node: struct Node { int data; Node* next; }; • Reverse linked list algorithm",
        mustPassQuestions: ["Write function to reverse a singly linked list", "Insert and delete node in doubly linked list"]
      },
      {
        unit: 2,
        title: "Stacks & Queues",
        topics: "Stack using Array/List, Infix to Postfix Conversion, Postfix Evaluation, Circular Queue & Double Ended Queue (Deque)",
        formula: "Infix to Postfix: Operator precedence and stack table • Circular Queue: (rear + 1) % SIZE",
        mustPassQuestions: ["Convert expression (A + B) * (C - D) / E using stack", "Circular queue enqueue/dequeue code"]
      },
      {
        unit: 3,
        title: "Trees & Binary Search Trees",
        topics: "Binary Tree Traversals (Inorder, Preorder, Postorder - Recursive & Iterative), BST Insert/Delete, Binary Heap & AVL Rotations",
        formula: "Inorder: Left-Root-Right (Sorted in BST) • AVL Balance Factor: Height(L) - Height(R) ∈ {-1,0,1}",
        mustPassQuestions: ["Construct tree from Inorder & Preorder", "BST deletion with 2 children", "LL/RR/LR/RL AVL rotations"]
      },
      {
        unit: 4,
        title: "Graphs & Sorting/Hashing",
        topics: "BFS, DFS, Dijkstra's Algorithm, Kruskal's & Prim's MST, Quick Sort, Merge Sort & Hash Collision Resolution",
        formula: "Quick Sort: O(n log n) avg, Partition • Dijkstra: Greedy relaxation d[v] = min(d[v], d[u] + w)",
        mustPassQuestions: ["Step-by-step Dijkstra shortest path on graph", "Kruskal MST using edge sorting", "QuickSort partition step"]
      }
    ]
  },
  DLCD: {
    name: "Digital Logic & Circuit Design (DLCD)",
    units: [
      {
        unit: 1,
        title: "Number Systems, Boolean Algebra & K-Maps",
        topics: "Base Conversions, 2's Complement Arithmetic, Boolean Laws, De Morgan's, Canonical SOP/POS & 4-Variable K-Map Minimization",
        formula: "K-Map Gray Code: 00, 01, 11, 10 • Don't care 'd' grouping rules",
        mustPassQuestions: ["Simplify 4-variable function f(A,B,C,D) with don't cares using K-map", "2's complement subtraction"]
      },
      {
        unit: 2,
        title: "Combinational Logic Circuits",
        topics: "Half/Full Adder & Subtractor, Carry Lookahead Adder, Multiplexers (8:1), Demultiplexers, Decoders (3:8) & Encoders",
        formula: "Full Adder: Sum = A ⊕ B ⊕ Cin, Carry = AB + Cin(A ⊕ B)",
        mustPassQuestions: ["Design Full Adder using two half adders", "Implement Boolean function using 8:1 MUX", "3:8 Decoder design"]
      },
      {
        unit: 3,
        title: "Sequential Circuits & Flip-Flops",
        topics: "SR, JK, D & T Flip-Flops, Race-around condition in JK, Master-Slave JK Flip-Flop & Flip-Flop Characteristic/Excitation Tables",
        formula: "JK Characteristic: Q(next) = J·Q̄ + K̄·Q • D Flip-Flop: Q(next) = D",
        mustPassQuestions: ["Explain Master-Slave JK flip-flop with circuit", "Convert JK Flip-Flop to D and T Flip-Flops"]
      },
      {
        unit: 4,
        title: "Registers, Counters & Programmable Logic",
        topics: "Shift Registers (SISO, SIPO, PISO, PIPO), Synchronous & Asynchronous Mod-N Up/Down Counters, Mealy vs Moore FSM & PLA vs PAL",
        formula: "Mod-N requires ⌈log₂ N⌉ flip-flops • PLA: Programmable AND + Programmable OR",
        mustPassQuestions: ["Design Synchronous Mod-6 counter using JK flip-flops", "Difference between Mealy and Moore models", "PLA vs PAL"]
      }
    ]
  }
};

/**
 * 46-Day Tailored College Study Schedule: Nov 16 to Dec 31, 2026.
 * Guaranteed multiple repeated cycles across all 4 units of every subject.
 */
export const DAILY_COLLEGE_SCHEDULE: Record<string, CollegeDailyUnitPlan> = {
  // === PHASE 1: Midterms Week Rapid Survival (Nov 16 - Nov 20) ===
  "2026-11-16": {
    date: "2026-11-16",
    subjectCode: "NCMAF",
    subjectName: "Numerical & Computational Methods",
    unitNumber: 1,
    unitTitle: "Roots of Equations (Bisection & Newton-Raphson)",
    coreFocus: "Master Newton-Raphson formula & error tolerance iterations for midterm",
    passStrategyTips: ["Memorize x₁ = x₀ - f(x₀)/f'(x₀)", "Solve 2 problems with initial guess x₀ = 2"],
    keyFormulaOrDiagram: "x_{n+1} = x_n - f(x_n)/f'(x_n)",
    cycleNumber: 1
  },
  "2026-11-17": {
    date: "2026-11-17",
    subjectCode: "DM",
    subjectName: "Discrete Mathematics",
    unitNumber: 1,
    unitTitle: "Sets, Relations & Hasse Diagrams",
    coreFocus: "Equivalence proofs & drawing partial order Hasse diagrams",
    passStrategyTips: ["Check Reflexive (a,a), Symmetric (a,b)→(b,a), Transitive", "Find Maximal/Minimal elements in Hasse diagram"],
    keyFormulaOrDiagram: "Equivalence Relation: R, S, T properties verified",
    cycleNumber: 1
  },
  "2026-11-18": {
    date: "2026-11-18",
    subjectCode: "OOPS",
    subjectName: "Object-Oriented Programming",
    unitNumber: 2,
    unitTitle: "Inheritance & Diamond Problem",
    coreFocus: "Virtual base classes, ambiguity resolution & constructor execution order",
    passStrategyTips: ["Write C++ code with class B: virtual public A", "Track Base vs Derived constructor order"],
    keyFormulaOrDiagram: "class B : virtual public A { ... };",
    cycleNumber: 1
  },
  "2026-11-19": {
    date: "2026-11-19",
    subjectCode: "DS",
    subjectName: "Data Structures",
    unitNumber: 2,
    unitTitle: "Stacks & Infix-to-Postfix",
    coreFocus: "Stack precedence rules, expression conversion table & circular queue",
    passStrategyTips: ["Practice converting (A + B) * C to Postfix on paper", "Memorize circular queue full/empty conditions"],
    keyFormulaOrDiagram: "Circular Queue: (rear + 1) % N == front (FULL)",
    cycleNumber: 1
  },
  "2026-11-20": {
    date: "2026-11-20",
    subjectCode: "DLCD",
    subjectName: "Digital Logic & Circuit Design",
    unitNumber: 1,
    unitTitle: "4-Variable K-Maps & Boolean Laws",
    coreFocus: "SOP/POS simplification with don't care conditions for midterm score",
    passStrategyTips: ["Draw 4x4 Gray code grid (00, 01, 11, 10)", "Group 8s, 4s, 2s with overlapping corners"],
    keyFormulaOrDiagram: "Gray Code Sequence: 00 → 01 → 11 → 10",
    cycleNumber: 1
  },

  // === PHASE 2: Ground-Zero Foundation Pass (Cycle 1: Units 1 to 4) (Nov 21 - Dec 2) ===
  "2026-11-21": {
    date: "2026-11-21",
    subjectCode: "NCMAF",
    subjectName: "Numerical & Computational Methods",
    unitNumber: 2,
    unitTitle: "Linear Systems (Gauss-Seidel & LU)",
    coreFocus: "Gauss Elimination steps & iterative Gauss-Seidel 3-variable solution",
    passStrategyTips: ["Rearrange system for strict diagonal dominance first", "Compute 3 iterations on calculator"],
    keyFormulaOrDiagram: "x^{(k+1)} = (b₁ - a₁₂y^{(k)} - a₁₃z^{(k)}) / a₁₁",
    cycleNumber: 1
  },
  "2026-11-22": {
    date: "2026-11-22",
    subjectCode: "DM",
    subjectName: "Discrete Mathematics",
    unitNumber: 2,
    unitTitle: "Logic, Truth Tables & Induction",
    coreFocus: "Truth table construction, modus ponens & proof by induction steps",
    passStrategyTips: ["Base case n=1, Induction hypothesis n=k, Prove for n=k+1", "Condition P → Q is False ONLY when T → F"],
    keyFormulaOrDiagram: "P → Q ≡ ¬P ∨ Q (Essential simplification law)",
    cycleNumber: 1
  },
  "2026-11-23": {
    date: "2026-11-23",
    subjectCode: "OOPS",
    subjectName: "Object-Oriented Programming",
    unitNumber: 1,
    unitTitle: "Classes, Constructors & Destructors",
    coreFocus: "Writing clean C++ classes, copy constructors & friend functions",
    passStrategyTips: ["Write a 20-line class with dynamic memory (new/delete)", "Show friend function accessing private members"],
    keyFormulaOrDiagram: "Student(const Student &s) { name = new char[...]; }",
    cycleNumber: 1
  },
  "2026-11-24": {
    date: "2026-11-24",
    subjectCode: "DS",
    subjectName: "Data Structures",
    unitNumber: 1,
    unitTitle: "Linked Lists & Array Complexity",
    coreFocus: "Singly & Doubly Linked List reversal and pointer manipulation",
    passStrategyTips: ["Memorize 4-pointer while loop for list reversal", "O(1) vs O(n) array insertion trade-offs"],
    keyFormulaOrDiagram: "next = curr->next; curr->next = prev; prev = curr; curr = next;",
    cycleNumber: 1
  },
  "2026-11-25": {
    date: "2026-11-25",
    subjectCode: "DLCD",
    subjectName: "Digital Logic & Circuit Design",
    unitNumber: 2,
    unitTitle: "Adders, Multiplexers (8:1) & Decoders",
    coreFocus: "Full adder circuit logic & implementing logic equations with 8:1 MUX",
    passStrategyTips: ["Draw Full Adder truth table and XOR gate circuit", "Connect select lines S₂, S₁, S₀ to MUX inputs"],
    keyFormulaOrDiagram: "Sum = A ⊕ B ⊕ Cin • Carry = AB + Cin(A ⊕ B)",
    cycleNumber: 1
  },

  // Lab week & Unit 3
  "2026-11-26": {
    date: "2026-11-26",
    subjectCode: "NCMAF",
    subjectName: "Numerical & Computational Methods",
    unitNumber: 3,
    unitTitle: "ES 251 CM Lab Practical & Interpolation",
    coreFocus: "ES 251 CM Lab Practical Exam (2nd Shift: 1:30–4:30 PM) with Dr. Jaya Bhadauria • Numerical Algorithms & Viva Prep",
    passStrategyTips: [
      "Dr. Jaya Bhadauria: Complete lab file submission & review Newton-Raphson / Simpson's 1/3 C++ code",
      "Write formula template first: L₀(x)·y₀ + L₁(x)·y₁ + ... to avoid algebraic sign errors"
    ],
    keyFormulaOrDiagram: "ES 251 CM Lab • Shift 2: 1:30–4:30 PM • P(x) = ∑ y_i ∏_{j≠i} (x - x_j)/(x_i - x_j)",
    cycleNumber: 1
  },
  "2026-11-27": {
    date: "2026-11-27",
    subjectCode: "DM",
    subjectName: "Discrete Mathematics",
    unitNumber: 3,
    unitTitle: "Recurrence Relations & Combinatorics",
    coreFocus: "Characteristic roots method for homogeneous linear recurrences",
    passStrategyTips: ["Write r² - c₁r - c₂ = 0", "Find roots: distinct real vs equal roots formulas"],
    keyFormulaOrDiagram: "Equal roots: a_n = (C₁ + C₂·n)·rⁿ",
    cycleNumber: 1
  },
  "2026-11-28": {
    date: "2026-11-28",
    subjectCode: "OOPS",
    subjectName: "Object-Oriented Programming",
    unitNumber: 3,
    unitTitle: "Virtual Functions & Operator Overloading",
    coreFocus: "Runtime polymorphism, vtables & overloading operators (+, <<)",
    passStrategyTips: ["Write code for Complex c3 = c1 + c2", "Understand virtual destructor importance"],
    keyFormulaOrDiagram: "Complex operator+(const Complex &c) { return Complex(r+c.r, i+c.i); }",
    cycleNumber: 1
  },
  "2026-11-29": {
    date: "2026-11-29",
    subjectCode: "DM",
    subjectName: "Discrete Mathematics",
    unitNumber: 4,
    unitTitle: "Graph Theory (Euler, Hamiltonian & Planar)",
    coreFocus: "Handshaking theorem proof, Euler paths & Euler's formula V - E + F = 2",
    passStrategyTips: ["State Handshaking Theorem clearly: sum of degrees is 2|E|", "Check Euler condition: all vertices even degree"],
    keyFormulaOrDiagram: "∑ deg(v) = 2|E| • Planar Graph: V - E + F = 2",
    cycleNumber: 1
  },
  "2026-11-30": {
    date: "2026-11-30",
    subjectCode: "DS",
    subjectName: "Data Structures",
    unitNumber: 3,
    unitTitle: "CIC 255 DS Lab Practical & BST Trees",
    coreFocus: "CIC 255 DS Lab Practical Exam (2nd Shift: 1:30–4:30 PM) with Ms. Gunjan Sethi • Linked Lists, Infix-Postfix & BSTs",
    passStrategyTips: [
      "Ms. Gunjan Sethi: Be ready for viva on Linked List pointer reversal, stack applications & BST Inorder traversal",
      "Replace deleted node with Inorder Successor (min of right subtree); memorize circular queue modulo formula"
    ],
    keyFormulaOrDiagram: "CIC 255 DS Lab • Shift 2: 1:30–4:30 PM • BST Inorder is sorted",
    cycleNumber: 1
  },
  "2026-12-01": {
    date: "2026-12-01",
    subjectCode: "NCMAF",
    subjectName: "Numerical & Computational Methods",
    unitNumber: 4,
    unitTitle: "Numerical Integration (Simpson's 1/3) & RK4",
    coreFocus: "Simpson's 1/3 rule tabular calculations & Runge-Kutta 4th order steps",
    passStrategyTips: ["Tabulate x and y values clearly with step size h", "Apply Simpson's 1/3 formula (n must be even)"],
    keyFormulaOrDiagram: "Integral ≈ (h/3)[(y₀ + y_n) + 4∑y_odd + 2∑y_even]",
    cycleNumber: 1
  },
  "2026-12-02": {
    date: "2026-12-02",
    subjectCode: "OOPS",
    subjectName: "Object-Oriented Programming",
    unitNumber: 3,
    unitTitle: "CIC 257 OOPS Lab Practical & Polymorphism",
    coreFocus: "CIC 257 OOPS Lab Practical Exam (2nd Shift: 1:30–4:30 PM) with Ms. Pooja Dahiya • C++ Polymorphism, Overloading & Templates",
    passStrategyTips: [
      "Ms. Pooja Dahiya: Complete lab file submission & practice Complex operator+ and copy constructor code",
      "Understand vtable/vptr runtime dispatch, abstract base classes & virtual destructors"
    ],
    keyFormulaOrDiagram: "CIC 257 OOPS Lab • Shift 2: 1:30–4:30 PM • virtual void fn() = 0;",
    cycleNumber: 1
  },

  // === PHASE 3: Deep Mastery Cycle 2 (Units 4 to 1) (Dec 3 - Dec 14) ===
  "2026-12-03": {
    date: "2026-12-03",
    subjectCode: "DS",
    subjectName: "Data Structures",
    unitNumber: 4,
    unitTitle: "Graphs (Dijkstra & Kruskal) & QuickSort",
    coreFocus: "Step-by-step Dijkstra shortest path matrix & QuickSort partition code",
    passStrategyTips: ["Draw distance table for Dijkstra step-by-step", "List edges in ascending weight for Kruskal MST"],
    keyFormulaOrDiagram: "Dijkstra: dist[v] = min(dist[v], dist[u] + cost(u,v))",
    cycleNumber: 2
  },
  "2026-12-04": {
    date: "2026-12-04",
    subjectCode: "DLCD",
    subjectName: "Digital Logic & Circuit Design",
    unitNumber: 3,
    unitTitle: "ECC 253 DLCD Lab Practical & JK Flip-Flops",
    coreFocus: "ECC 253 DLCD Lab Practical Exam (2nd Shift: 1:30–4:30 PM) with Dr. Purnima Bhardwaj • IC Wiring & Synchronous Counters",
    passStrategyTips: [
      "Dr. Purnima Bhardwaj: Verify IC 7476 Dual JK FF pinout, 7408 AND, 7432 OR & 8:1 MUX wiring",
      "Draw Master-Slave JK circuit diagram & explain race-around condition elimination in viva"
    ],
    keyFormulaOrDiagram: "ECC 253 DLCD Lab • Shift 2: 1:30–4:30 PM • Q_next = J·Q̄ + K̄·Q",
    cycleNumber: 1
  },
  "2026-12-05": {
    date: "2026-12-05",
    subjectCode: "DLCD",
    subjectName: "Digital Logic & Circuit Design",
    unitNumber: 4,
    unitTitle: "Counters (Mod-N) & PLA vs PAL",
    coreFocus: "Designing synchronous Mod-6 counter using JK flip-flops",
    passStrategyTips: ["State transition diagram → Excitation table → K-maps for J & K inputs", "Differentiate PLA vs PAL architecture"],
    keyFormulaOrDiagram: "Mod-6: 3 Flip-Flops needed (2³ = 8 > 6)",
    cycleNumber: 2
  },
  "2026-12-06": {
    date: "2026-12-06",
    subjectCode: "NCMAF",
    subjectName: "Numerical & Computational Methods",
    unitNumber: 1,
    unitTitle: "Roots: Newton-Raphson & Error Propagation",
    coreFocus: "High-accuracy Newton-Raphson on transcendental equations (sin, e^x)",
    passStrategyTips: ["Derivative f'(x) must not be zero", "Check relative error condition |x_{n+1} - x_n| / |x_{n+1}| < ε"],
    keyFormulaOrDiagram: "f(x) = x·sin(x) + cos(x) → f'(x) = x·cos(x)",
    cycleNumber: 2
  },
  "2026-12-07": {
    date: "2026-12-07",
    subjectCode: "DM",
    subjectName: "Discrete Mathematics",
    unitNumber: 1,
    unitTitle: "Equivalence, Posets & Pigeonhole Mastery",
    coreFocus: "Rigorous proofs on relations and Pigeonhole problem solving",
    passStrategyTips: ["Solve 3 classic Pigeonhole problems (socks, birthdays, integers)", "Check partial order: Reflexive, Anti-symmetric, Transitive"],
    keyFormulaOrDiagram: "Pigeonhole: At least one box contains ⌈(n - 1)/k⌉ + 1 items",
    cycleNumber: 2
  },
  "2026-12-08": {
    date: "2026-12-08",
    subjectCode: "OOPS",
    subjectName: "Object-Oriented Programming",
    unitNumber: 1,
    unitTitle: "Deep Copy, Destructors & Static Members",
    coreFocus: "Avoiding dangling pointers in C++ & static member function rules",
    passStrategyTips: ["Write copy constructor allocating separate memory", "Show static member counting active object instances"],
    keyFormulaOrDiagram: "static int count; // Shared across all instances",
    cycleNumber: 2
  },
  "2026-12-09": {
    date: "2026-12-09",
    subjectCode: "DS",
    subjectName: "Data Structures",
    unitNumber: 1,
    unitTitle: "Linked List Reversal & Circular Queue",
    coreFocus: "Complete C++ code for singly linked list operations without looking",
    passStrategyTips: ["Write insert_front, delete_node, and reverse_list on blank paper", "Analyze O(1) vs O(n) complexities"],
    keyFormulaOrDiagram: "Head pointer management and null-termination",
    cycleNumber: 2
  },
  "2026-12-10": {
    date: "2026-12-10",
    subjectCode: "DLCD",
    subjectName: "Digital Logic & Circuit Design",
    unitNumber: 1,
    unitTitle: "K-Map Don't Care & POS Simplification",
    coreFocus: "Product of Sums (POS) 4-variable K-maps (grouping 0s)",
    passStrategyTips: ["Group 0s for POS and write inverted terms (A+B)", "Verify with De Morgan's laws"],
    keyFormulaOrDiagram: "POS: F = (A + B̄)(C + D̄) (Maxterms grouping)",
    cycleNumber: 2
  },
  "2026-12-11": {
    date: "2026-12-11",
    subjectCode: "NCMAF",
    subjectName: "Numerical & Computational Methods",
    unitNumber: 2,
    unitTitle: "LU Decomposition & Gauss-Jordan",
    coreFocus: "Crout's LU decomposition method step-by-step for matrix A = L·U",
    passStrategyTips: ["Set diagonal of U as 1 (or L as 1 for Doolittle)", "Solve L·y = b, then U·x = y"],
    keyFormulaOrDiagram: "A = L · U → L·Y = B → U·X = Y",
    cycleNumber: 2
  },
  "2026-12-12": {
    date: "2026-12-12",
    subjectCode: "DM",
    subjectName: "Discrete Mathematics",
    unitNumber: 2,
    unitTitle: "Predicate Calculus & Proof Techniques",
    coreFocus: "Quantifier negation rules (∀x P(x) ↔ ¬∃x ¬P(x)) & contradiction proofs",
    passStrategyTips: ["Negating 'For all x, there exists y' statements", "Prove √2 is irrational via contradiction"],
    keyFormulaOrDiagram: "¬(∀x P(x)) ≡ ∃x ¬P(x) • ¬(∃x P(x)) ≡ ∀x ¬P(x)",
    cycleNumber: 2
  },
  "2026-12-13": {
    date: "2026-12-13",
    subjectCode: "OOPS",
    subjectName: "Object-Oriented Programming",
    unitNumber: 2,
    unitTitle: "Inheritance Types & Virtual Destructor",
    coreFocus: "Virtual destructors to prevent memory leaks in derived objects",
    passStrategyTips: ["Write base class with virtual ~Base()", "Show that without virtual destructor, derived cleanup is skipped"],
    keyFormulaOrDiagram: "virtual ~Base() { cout << 'Base Destroyed'; }",
    cycleNumber: 2
  },
  "2026-12-14": {
    date: "2026-12-14",
    subjectCode: "DS",
    subjectName: "Data Structures",
    unitNumber: 2,
    unitTitle: "Stack Applications (Postfix Evaluation)",
    coreFocus: "Postfix evaluation algorithm and nested parenthesis balancing",
    passStrategyTips: ["Trace stack state for 2 3 1 * + 9 -", "Write balanced parenthesis checker code"],
    keyFormulaOrDiagram: "Operand → Push • Operator → Pop two, calculate, Push result",
    cycleNumber: 2
  },
  "2026-12-15": {
    date: "2026-12-15",
    subjectCode: "NCMAF",
    subjectName: "Numerical & Computational Methods",
    unitNumber: 4,
    unitTitle: "Final NCMAF Formula Cramming (All 4 Units)",
    coreFocus: "Pre-Exam Marathon: Newton-Raphson, Gauss-Seidel, Lagrange & Simpson's",
    passStrategyTips: ["Write all 6 essential NCMAF formulas on one cheat-sheet", "Solve 1 representative problem from each unit"],
    keyFormulaOrDiagram: "Formula Review: RK4, Simpson 1/3, Newton-Raphson, Gauss-Seidel",
    cycleNumber: 3
  },

  // === PHASE 4: Finals Week Targeted Sprints (Dec 16 - Dec 26) ===
  "2026-12-16": {
    date: "2026-12-16",
    subjectCode: "DM",
    subjectName: "Discrete Mathematics",
    unitNumber: 3,
    unitTitle: "DM Pre-Exam Sprint: Recurrences & Induction",
    coreFocus: "Preparation for DM Final on Dec 18: solve 4 previous years questions",
    passStrategyTips: ["Solve 2 non-homogeneous recurrence relations", "Practice mathematical induction proof"],
    keyFormulaOrDiagram: "a_n = a_n^{(h)} + a_n^{(p)} (Particular solution)",
    cycleNumber: 3
  },
  "2026-12-17": {
    date: "2026-12-17",
    subjectCode: "DM",
    subjectName: "Discrete Mathematics",
    unitNumber: 4,
    unitTitle: "DM Final Night: Graph Theory & Hasse Diagrams",
    coreFocus: "Euler graph proofs, Chromatic number & Hasse lattices for tomorrow's exam",
    passStrategyTips: ["Review Handshaking theorem and Planar Euler formula", "Revise Hasse diagram top/bottom elements"],
    keyFormulaOrDiagram: "Chromatic number: K_n has χ=n, Bipartite has χ=2",
    cycleNumber: 3
  },
  "2026-12-18": {
    date: "2026-12-18",
    subjectCode: "DLCD",
    subjectName: "Digital Logic & Circuit Design",
    unitNumber: 2,
    unitTitle: "DLCD Sprint: MUX, Decoders & Adders",
    coreFocus: "Preparation for DLCD Final on Dec 21: combinational design patterns",
    passStrategyTips: ["Draw 8:1 MUX implementation for arbitrary 4-variable function", "Review full adder gate diagram"],
    keyFormulaOrDiagram: "F(A,B,C,D) implemented with 8:1 MUX (A,B,C select lines)",
    cycleNumber: 3
  },
  "2026-12-19": {
    date: "2026-12-19",
    subjectCode: "DLCD",
    subjectName: "Digital Logic & Circuit Design",
    unitNumber: 3,
    unitTitle: "DLCD Sprint: Flip-Flops & Conversions",
    coreFocus: "Master-Slave JK flip-flop & conversion of JK to D and T flip-flops",
    passStrategyTips: ["Draw conversion table with target flip-flop excitation", "Simplify excitation K-maps"],
    keyFormulaOrDiagram: "Excitation Tables: JK (0→0: 0X, 0→1: 1X, 1→0: X1, 1→1: X0)",
    cycleNumber: 3
  },
  "2026-12-20": {
    date: "2026-12-20",
    subjectCode: "DLCD",
    subjectName: "Digital Logic & Circuit Design",
    unitNumber: 4,
    unitTitle: "DLCD Final Night: Counters & FSM Models",
    coreFocus: "Synchronous counter design & Mealy vs Moore state diagrams for tomorrow",
    passStrategyTips: ["Write step-by-step state design procedure", "Review PLA vs PAL structure diagram"],
    keyFormulaOrDiagram: "Synchronous Counter Design Procedure (State Table → K-Map → Gates)",
    cycleNumber: 3
  },
  "2026-12-21": {
    date: "2026-12-21",
    subjectCode: "DS",
    subjectName: "Data Structures",
    unitNumber: 3,
    unitTitle: "DS Sprint: BST Deletion, AVL Rotations & Heaps",
    coreFocus: "Preparation for DS Final on Dec 23: tree algorithms & rotation code",
    passStrategyTips: ["Practice LL, RR, LR, RL AVL tree balancing step-by-step", "Review min-heap and max-heap array representation"],
    keyFormulaOrDiagram: "Heap parent i: left child 2i+1, right child 2i+2",
    cycleNumber: 3
  },
  "2026-12-22": {
    date: "2026-12-22",
    subjectCode: "DS",
    subjectName: "Data Structures",
    unitNumber: 4,
    unitTitle: "DS Final Night: Dijkstra, MST & Sorting Code",
    coreFocus: "Dijkstra algorithm trace table, Kruskal MST & QuickSort code for tomorrow",
    passStrategyTips: ["Draw step-by-step table for Dijkstra on 5-node graph", "Write QuickSort partition algorithm on paper"],
    keyFormulaOrDiagram: "Dijkstra greedy relaxation & Kruskal disjoint set cycle check",
    cycleNumber: 3
  },
  "2026-12-23": {
    date: "2026-12-23",
    subjectCode: "OOPS",
    subjectName: "Object-Oriented Programming",
    unitNumber: 2,
    unitTitle: "OOPs Sprint: Inheritance & Virtual Base Class",
    coreFocus: "Preparation for OOPs Final on Dec 26: diamond problem & virtual tables",
    passStrategyTips: ["Write complete C++ program with virtual base class", "Explain vptr and vtable runtime dispatch mechanism"],
    keyFormulaOrDiagram: "Virtual Base Class prevents duplicate base class subobjects",
    cycleNumber: 3
  },
  "2026-12-24": {
    date: "2026-12-24",
    subjectCode: "OOPS",
    subjectName: "Object-Oriented Programming",
    unitNumber: 3,
    unitTitle: "OOPs Sprint: Operator Overloading & Abstract Classes",
    coreFocus: "Overloading +, <<, and pure virtual functions with concrete classes",
    passStrategyTips: ["Write overloaded stream insertion operator friend ostream& <<", "Write pure virtual function class hierarchy"],
    keyFormulaOrDiagram: "ostream& operator<<(ostream &out, const Complex &c);",
    cycleNumber: 3
  },
  "2026-12-25": {
    date: "2026-12-25",
    subjectCode: "OOPS",
    subjectName: "Object-Oriented Programming",
    unitNumber: 4,
    unitTitle: "OOPs Final Night: Templates, Exceptions & STL",
    coreFocus: "Class templates, custom exception class & STL vector/map operations for tomorrow",
    passStrategyTips: ["Write custom Exception : public exception class", "Revise template class syntax and rules"],
    keyFormulaOrDiagram: "class MyEx : public std::exception { const char* what() const noexcept ... };",
    cycleNumber: 3
  },
  "2026-12-26": {
    date: "2026-12-26",
    subjectCode: "OOPS",
    subjectName: "Object-Oriented Programming",
    unitNumber: 4,
    unitTitle: "Final Wrap-Up & Semester Completion",
    coreFocus: "Semester Exams Complete! Celebrate and review ML & Rust project pipelines.",
    passStrategyTips: ["Review semester achievements", "Shift focus to advanced software & ML portfolios"],
    keyFormulaOrDiagram: "All 5 Core Subjects Conquered 🏆",
    cycleNumber: 3
  },

  // Post-exam winter stretch
  "2026-12-27": {
    date: "2026-12-27",
    subjectCode: "NCMAF",
    subjectName: "Computational Methods",
    unitNumber: 1,
    unitTitle: "Winter Review: Numerical Algorithms in Code",
    coreFocus: "Implement Newton-Raphson in Python/Rust for software portfolio",
    passStrategyTips: ["Translate math to code"],
    keyFormulaOrDiagram: "Code implementation of numerical root finders",
    cycleNumber: 4
  },
  "2026-12-28": {
    date: "2026-12-28",
    subjectCode: "DS",
    subjectName: "Data Structures",
    unitNumber: 3,
    unitTitle: "Winter Review: Tree & Graph Algorithms in Rust",
    coreFocus: "Implement BST and Dijkstra in Rust systems language",
    passStrategyTips: ["Ownership in tree pointers"],
    keyFormulaOrDiagram: "Box<Node> and Option in Rust trees",
    cycleNumber: 4
  },
  "2026-12-29": {
    date: "2026-12-29",
    subjectCode: "OOPS",
    subjectName: "Object-Oriented Programming",
    unitNumber: 3,
    unitTitle: "Winter Review: System Design Patterns",
    coreFocus: "Factory, Observer, and Singleton design patterns in modern C++",
    passStrategyTips: ["Modern smart pointers (unique_ptr, shared_ptr)"],
    keyFormulaOrDiagram: "std::unique_ptr<Base> obj = std::make_unique<Derived>();",
    cycleNumber: 4
  },
  "2026-12-30": {
    date: "2026-12-30",
    subjectCode: "DM",
    subjectName: "Discrete Mathematics",
    unitNumber: 4,
    unitTitle: "Winter Review: Graph Theory in Network Routing",
    coreFocus: "Connecting planar graphs and shortest paths to network architecture",
    passStrategyTips: ["Graph algorithms in real-world systems"],
    keyFormulaOrDiagram: "Graph topologies and routing protocols",
    cycleNumber: 4
  },
  "2026-12-31": {
    date: "2026-12-31",
    subjectCode: "DLCD",
    subjectName: "Digital Logic & Circuit Design",
    unitNumber: 4,
    unitTitle: "Year-End Capstone: CPU Architecture & Logic Review",
    coreFocus: "Year-end review connecting digital logic to computer architecture",
    passStrategyTips: ["ALU design from full adders and multiplexers"],
    keyFormulaOrDiagram: "Full Year Conquered — Peak Academic & Engineering Discipline",
    cycleNumber: 4
  }
};

export function getCollegePlanForDate(dateStr: string): CollegeDailyUnitPlan {
  if (DAILY_COLLEGE_SCHEDULE[dateStr]) {
    return DAILY_COLLEGE_SCHEDULE[dateStr];
  }
  // Fallback default
  return {
    date: dateStr,
    subjectCode: "NCMAF",
    subjectName: "Numerical & Computational Methods",
    unitNumber: 1,
    unitTitle: "Roots of Equations & Numerical Analysis",
    coreFocus: "1-hour focused unit revision to pass the semester nicely",
    passStrategyTips: ["Work through 2 standard problems", "Write out all definitions on paper"],
    keyFormulaOrDiagram: "1 Hour Deep Study Block",
    cycleNumber: 1
  };
}

export function getExamSubjectUnits(examCode?: string) {
  const code = (examCode || "").toUpperCase();
  if (code === "CM" || code === "NCMAF" || code === "ES 251") return COLLEGE_SUBJECTS.NCMAF;
  if (code === "DM") return COLLEGE_SUBJECTS.DM;
  if (code === "OOPS" || code === "CIC 257") return COLLEGE_SUBJECTS.OOPS;
  if (code === "DS" || code === "CIC 255") return COLLEGE_SUBJECTS.DS;
  if (code === "DLCD" || code === "ECC 253") return COLLEGE_SUBJECTS.DLCD;
  return COLLEGE_SUBJECTS.NCMAF;
}
