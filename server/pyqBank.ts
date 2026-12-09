import {
  getCorrectIndices,
  type DifficultyLevel,
  type GeneratedQuestionDraft,
  type QuestionStyle,
} from '../src/shared/types.ts';
import { shuffleQuestionOptions } from '../src/shared/validation.ts';

export interface PyqEntry extends GeneratedQuestionDraft {
  exam: string;
  subject: string;
  difficulty: Exclude<DifficultyLevel, 'Mixed'>;
  yearTag: string;
  topicTag: string;
}

const PYQ_BANK: PyqEntry[] = [
  // ===================== JEE =====================
  {
    exam: 'JEE',
    subject: 'Physics',
    difficulty: 'Easy',
    yearTag: 'JEE Main 2023',
    topicTag: 'Kinematics',
    stem: '[JEE Main 2023] A particle starts from rest with uniform acceleration a. The ratio of distances covered in the 3rd second to that in the 1st second is:',
    options: ['5 : 1', '3 : 1', '9 : 1', '4 : 1'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · JEE Main 2023] Distance in nth second sₙ = u + (a/2)(2n − 1). With u = 0, s₃ : s₁ = (2×3 − 1) : (2×1 − 1) = 5 : 1.',
  },
  {
    exam: 'JEE',
    subject: 'Physics',
    difficulty: 'Medium',
    yearTag: 'JEE Main 2022',
    topicTag: 'Electrostatics',
    stem: '[JEE Main 2022] Two point charges +4q and +q are separated by distance d. Where should a third charge be placed on the line joining them so that it remains in equilibrium?',
    options: [
      '2d/3 from +4q',
      'd/3 from +4q',
      'd/2 from +4q',
      '3d/4 from +4q',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · JEE Main 2022] Equating field magnitudes: 4q / x² = q / (d − x)² gives 2/x = 1/(d − x), so x = 2d/3 from +4q.',
  },
  {
    exam: 'JEE',
    subject: 'Physics',
    difficulty: 'Hard',
    yearTag: 'JEE Advanced 2021',
    topicTag: 'Rotational Dynamics',
    stem: '[JEE Advanced Pattern] A uniform solid sphere and a uniform solid cylinder of equal mass M and radius R roll without slipping down an incline of height h. Which reaches the bottom with greater translational speed?',
    options: [
      'Solid sphere, because its factor I/(MR²) = 2/5 is smaller than 1/2',
      'Solid cylinder, because its moment of inertia is larger',
      'Both reach with the exact same translational speed √(2gh)',
      'Depends on the mass M of the rolling bodies',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · JEE Advanced 2021] Translational speed v = √(2gh / (1 + k²/R²)). Since 2/5 < 1/2, the solid sphere achieves higher speed.',
  },
  {
    exam: 'JEE',
    subject: 'Chemistry',
    difficulty: 'Easy',
    yearTag: 'JEE Main 2023',
    topicTag: 'Chemical Bonding',
    stem: '[JEE Main 2023] According to VSEPR theory, the molecular geometry and hybridization of XeF₄ are:',
    options: [
      'Square planar, sp³d²',
      'Tetrahedral, sp³',
      'See-saw, sp³d',
      'Octahedral, sp³d²',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · JEE Main 2023] XeF₄ has 4 bond pairs and 2 lone pairs on Xe (steric number 6 → sp³d²), giving a square planar shape.',
  },
  {
    exam: 'JEE',
    subject: 'Chemistry',
    difficulty: 'Medium',
    yearTag: 'JEE Main 2022',
    topicTag: 'Thermodynamics',
    stem: '[JEE Main 2022] For a spontaneous isothermal process at constant temperature and pressure, which thermodynamic relation holds true?',
    options: ['ΔG < 0', 'ΔG > 0', 'ΔH > 0 always', 'ΔS_universe < 0'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · JEE Main 2022] At constant T and P, ΔG = ΔH − TΔS must be negative (ΔG < 0) for spontaneity.',
  },
  {
    exam: 'JEE',
    subject: 'Chemistry',
    difficulty: 'Hard',
    yearTag: 'JEE Main 2021',
    topicTag: 'Electrochemistry',
    stem: '[JEE Main 2021] At 298 K, if the concentration of M²⁺ ion is decreased by a factor of 100 in the half-cell M²⁺/M, its reduction potential shifts by:',
    options: ['-0.059 V', '+0.059 V', '-0.0295 V', '+0.118 V'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · JEE Main 2021] By Nernst equation for n = 2: ΔE = (0.059/2) log(1/100) = (0.0295)(−2) = −0.059 V.',
  },
  {
    exam: 'JEE',
    subject: 'Mathematics',
    difficulty: 'Easy',
    yearTag: 'JEE Main 2023',
    topicTag: 'Quadratic Equations',
    stem: '[JEE Main 2023] If α and β are the roots of x² − 5x + 6 = 0, then the value of α² + β² is:',
    options: ['13', '25', '19', '11'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · JEE Main 2023] α + β = 5 and αβ = 6. Thus α² + β² = (α + β)² − 2αβ = 25 − 12 = 13.',
  },
  {
    exam: 'JEE',
    subject: 'Mathematics',
    difficulty: 'Medium',
    yearTag: 'JEE Main 2022',
    topicTag: 'Definite Integration',
    stem: '[JEE Main 2022] The value of the definite integral ∫₀^(π/2) [sin x / (sin x + cos x)] dx is:',
    options: ['π / 4', 'π / 2', 'π / 8', '1'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · JEE Main 2022] Using King’s property f(a − x), 2I = ∫₀^(π/2) 1 dx = π/2, hence I = π/4.',
  },
  {
    exam: 'JEE',
    subject: 'Mathematics',
    difficulty: 'Hard',
    yearTag: 'JEE Advanced 2020',
    topicTag: 'Matrices & Determinants',
    stem: '[JEE Advanced Pattern] If A is a 3×3 skew-symmetric matrix with real entries, which statement is always true for det(A)?',
    options: [
      'det(A) = 0',
      'det(A) = 1',
      'det(A) = −1',
      'det(A) > 0 for every non-zero A',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · JEE Advanced 2020] Since Aᵀ = −A, det(A) = det(Aᵀ) = (−1)³ det(A) = −det(A), forcing det(A) = 0 for any odd-order skew-symmetric matrix.',
  },

  // ===================== NEET =====================
  {
    exam: 'NEET',
    subject: 'Biology (Botany & Zoology)',
    difficulty: 'Easy',
    yearTag: 'NEET 2023',
    topicTag: 'Cell Biology',
    stem: '[NEET 2023] Which cellular organelle is directly responsible for packaging and modification of glycoproteins and glycolipids?',
    options: [
      'Golgi apparatus',
      'Peroxisome',
      'Lysosome',
      'Smooth endoplasmic reticulum only',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · NEET 2023] The Golgi apparatus is the primary site for formation, modification, and packaging of glycoproteins and glycolipids.',
  },
  {
    exam: 'NEET',
    subject: 'Biology (Botany & Zoology)',
    difficulty: 'Medium',
    yearTag: 'NEET 2022',
    topicTag: 'Molecular Genetics',
    stem: '[NEET 2022] During DNA replication in prokaryotes, which enzyme catalyzes polymerization in the 5′ → 3′ direction and joins Okazaki fragments?',
    options: [
      'DNA polymerase III synthesizes strands; DNA ligase seals nicks',
      'RNA primase joins Okazaki fragments directly',
      'Helicase catalyzes phosphodiester bond formation',
      'Topoisomerase synthesizes the leading strand',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · NEET 2022] DNA polymerase III adds dNTPs 5′ → 3′, while DNA ligase forms phosphodiester bonds between Okazaki fragments.',
  },
  {
    exam: 'NEET',
    subject: 'Biology (Botany & Zoology)',
    difficulty: 'Hard',
    yearTag: 'NEET 2021',
    topicTag: 'Human Physiology',
    stem: '[NEET 2021] Which shift in the oxygen-hemoglobin dissociation curve occurs in metabolically active tissues with high pCO₂ and low pH?',
    options: [
      'Rightward shift (Bohr effect), promoting O₂ unloading',
      'Leftward shift, increasing hemoglobin affinity for O₂',
      'No shift; saturation remains locked at 97%',
      'Conversion of HbA to methemoglobin permanently',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · NEET 2021] Elevated pCO₂, H⁺ (lower pH), and temperature shift the curve right (Bohr effect), enhancing oxygen release to tissues.',
  },
  {
    exam: 'NEET',
    subject: 'Physics',
    difficulty: 'Easy',
    yearTag: 'NEET 2023',
    topicTag: 'Units & Dimensions',
    stem: '[NEET 2023] The dimensional formula of gravitational potential energy is:',
    options: ['[M L² T⁻²]', '[M L T⁻²]', '[M L² T⁻¹]', '[M⁰ L² T⁻²]'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · NEET 2023] Energy (mgh) has the dimensions of work: [M][L T⁻²][L] = [M L² T⁻²].',
  },
  {
    exam: 'NEET',
    subject: 'Physics',
    difficulty: 'Medium',
    yearTag: 'NEET 2022',
    topicTag: 'Current Electricity',
    stem: '[NEET 2022] Three resistors of 6 Ω each are connected in parallel across a 12 V ideal battery. Total current drawn from the battery is:',
    options: ['6 A', '2 A', '1.5 A', '18 A'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · NEET 2022] Equivalent resistance R_eq = 6/3 = 2 Ω. Current I = V/R_eq = 12 / 2 = 6 A.',
  },
  {
    exam: 'NEET',
    subject: 'Chemistry',
    difficulty: 'Medium',
    yearTag: 'NEET 2023',
    topicTag: 'Organic Chemistry',
    stem: '[NEET 2023] Which reagent cleanly distinguishes primary alcohols from tertiary alcohols at room temperature via immediate turbidity?',
    options: [
      'Lucas reagent (conc. HCl + anhydrous ZnCl₂)',
      'Tollen’s reagent',
      'Fehling’s solution',
      'Baeyer’s cold KMnO₄',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · NEET 2023] Tertiary alcohols form an immediate carbocation and give instant turbidity with Lucas reagent; primary alcohols do not react at room temperature.',
  },

  // ===================== GATE =====================
  {
    exam: 'GATE',
    subject: 'Algorithms & Data Structures',
    difficulty: 'Easy',
    yearTag: 'GATE CS 2022',
    topicTag: 'Binary Trees',
    stem: '[GATE CS 2022] Which traversal of a Binary Search Tree (BST) always produces the keys in strictly non-decreasing sorted order?',
    options: [
      'Inorder traversal',
      'Preorder traversal',
      'Postorder traversal',
      'Level-order breadth-first traversal',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · GATE CS 2022] Visiting Left → Root → Right (inorder) outputs keys of a valid BST in ascending order.',
  },
  {
    exam: 'GATE',
    subject: 'Algorithms & Data Structures',
    difficulty: 'Medium',
    yearTag: 'GATE CS 2023',
    topicTag: 'Asymptotic Complexity',
    stem: '[GATE CS 2023] What is the tight worst-case time complexity of building a binary max-heap from an unsorted array of n elements using bottom-up heapify?',
    options: ['Θ(n)', 'Θ(n log n)', 'Θ(log n)', 'Θ(n²)'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · GATE CS 2023] Summing work over levels h = 0..log n yields O(n ∑ h/2ʰ) = Θ(n) linear time.',
  },
  {
    exam: 'GATE',
    subject: 'Algorithms & Data Structures',
    difficulty: 'Hard',
    yearTag: 'GATE CS 2021',
    topicTag: 'Shortest Paths',
    stem: '[GATE CS 2021] Dijkstra’s single-source shortest path algorithm using a binary min-heap on a graph with V vertices and E edges runs in:',
    options: [
      'O((V + E) log V)',
      'O(V · E)',
      'O(V³)',
      'O(V + E) without decrease-key',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · GATE CS 2021] Each extract-min and decrease-key takes O(log V), totaling O((V + E) log V).',
  },
  {
    exam: 'GATE',
    subject: 'Operating Systems',
    difficulty: 'Medium',
    yearTag: 'GATE CS 2022',
    topicTag: 'Deadlocks & Scheduling',
    stem: '[GATE CS 2022] Which of the following is NOT one of the four Coffman necessary conditions for a deadlock to occur?',
    options: [
      'Preemptive resource scheduling',
      'Mutual exclusion',
      'Hold and wait',
      'Circular wait',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · GATE CS 2022] Deadlock requires Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait.',
  },
  {
    exam: 'GATE',
    subject: 'DBMS & SQL',
    difficulty: 'Medium',
    yearTag: 'GATE CS 2023',
    topicTag: 'Normalization',
    stem: '[GATE CS 2023] A relation schema R is in Boyce-Codd Normal Form (BCNF) if for every non-trivial functional dependency X → Y:',
    options: [
      'X is a superkey of R',
      'Y is a prime attribute only',
      'X is a proper subset of a candidate key',
      'R contains no multivalued attributes only',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · GATE CS 2023] BCNF strictly requires the left-hand side X of every non-trivial FD X → Y to be a superkey.',
  },
  {
    exam: 'GATE',
    subject: 'Computer Networks',
    difficulty: 'Hard',
    yearTag: 'GATE CS 2021',
    topicTag: 'TCP Congestion Control',
    stem: '[GATE CS 2021] In standard TCP Reno congestion control, upon receiving 3 duplicate ACKs (fast retransmit), the congestion window cwnd is typically set to:',
    options: [
      'Half of its current value (ssthresh = cwnd/2)',
      '1 MSS immediately in all cases',
      'Double its current value',
      'Zero until FIN packet arrives',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · GATE CS 2021] On 3 duplicate ACKs, TCP Reno halves the window (multiplicative decrease) rather than dropping to 1 MSS like a timeout.',
  },

  // ===================== UPSC =====================
  {
    exam: 'UPSC',
    subject: 'Indian Polity & Constitution',
    difficulty: 'Easy',
    yearTag: 'UPSC Prelims 2022',
    topicTag: 'Fundamental Rights',
    stem: '[UPSC Prelims 2022] Which writ is issued by the Supreme Court or a High Court to compel a public official to perform a mandatory public duty they have refused to perform?',
    options: ['Mandamus', 'Quo Warranto', 'Certiorari', 'Prohibition'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · UPSC Prelims 2022] Mandamus ("we command") directs a public authority to execute a legal duty.',
  },
  {
    exam: 'UPSC',
    subject: 'Indian Polity & Constitution',
    difficulty: 'Medium',
    yearTag: 'UPSC Prelims 2023',
    topicTag: 'Parliamentary Procedures',
    stem: '[UPSC Prelims 2023] Under the Constitution of India, Money Bills can be introduced ONLY in:',
    options: [
      'The Lok Sabha with prior recommendation of the President',
      'The Rajya Sabha by any private member',
      'A Joint Sitting of both Houses',
      'The Finance Commission directly',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · UPSC Prelims 2023] Article 109 & 110 specify Money Bills originate only in Lok Sabha with Presidential recommendation.',
  },
  {
    exam: 'UPSC',
    subject: 'History & Culture',
    difficulty: 'Medium',
    yearTag: 'UPSC Prelims 2021',
    topicTag: 'Modern Indian History',
    stem: '[UPSC Prelims 2021] Who among the following drafted the "Quit India" resolution passed at the Bombay session of the AICC in August 1942?',
    options: [
      'Mahatma Gandhi',
      'Subhas Chandra Bose',
      'B. R. Ambedkar',
      'C. Rajagopalachari',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · UPSC Prelims 2021] Mahatma Gandhi drafted the Quit India resolution calling for an immediate end to British rule.',
  },
  {
    exam: 'UPSC',
    subject: 'Geography & Environment',
    difficulty: 'Hard',
    yearTag: 'UPSC Prelims 2023',
    topicTag: 'Climatology & Oceans',
    stem: '[UPSC Prelims 2023] Why are tropical cyclones rarely formed directly along the geographic Equator (0° latitude)?',
    options: [
      'Coriolis force approaches zero at the Equator, preventing cyclonic spin',
      'Sea surface temperatures are always below 20°C at the Equator',
      'High atmospheric pressure persists continuously over oceans',
      'Vertical wind shear is absent above 10° latitude',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · UPSC Prelims 2023] Because Coriolis force f = 2Ω sin φ vanishes at φ = 0°, air rushes straight inward rather than rotating.',
  },
  {
    exam: 'UPSC',
    subject: 'Economy & Science',
    difficulty: 'Medium',
    yearTag: 'UPSC Prelims 2022',
    topicTag: 'Monetary Policy',
    stem: '[UPSC Prelims 2022] When the Reserve Bank of India raises the Repo Rate to curb inflation, the immediate intended effect is:',
    options: [
      'Commercial banks face higher borrowing costs, tightening liquidity',
      'Money supply expands sharply in commercial markets',
      'Statutory Liquidity Ratio automatically drops to zero',
      'Government fiscal deficit converts into surplus overnight',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · UPSC Prelims 2022] Higher Repo Rate increases banks’ overnight borrowing cost from RBI, moderating credit growth and inflation.',
  },

  // ===================== SSC / Banking =====================
  {
    exam: 'SSC / Banking',
    subject: 'Quantitative Aptitude',
    difficulty: 'Easy',
    yearTag: 'SSC CGL 2023',
    topicTag: 'Profit & Percentage',
    stem: '[SSC CGL 2023] If a shopkeeper marks an item 25% above cost price and allows a 20% discount on the marked price, his net profit or loss percentage is:',
    options: ['0% (No profit, no loss)', '5% profit', '5% loss', '2.5% profit'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · SSC CGL 2023] Let CP = 100 → MP = 125 → SP = 125 × 0.80 = 100, resulting in 0% profit/loss.',
  },
  {
    exam: 'SSC / Banking',
    subject: 'Quantitative Aptitude',
    difficulty: 'Medium',
    yearTag: 'IBPS PO 2022',
    topicTag: 'Time & Work',
    stem: '[IBPS PO 2022] A can complete a task in 12 days and B in 18 days. Working together, how many days will they take to finish the task?',
    options: ['7.2 days', '15 days', '6 days', '8.5 days'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · IBPS PO 2022] Combined rate = 1/12 + 1/18 = 5/36 per day, so time = 36/5 = 7.2 days.',
  },
  {
    exam: 'SSC / Banking',
    subject: 'Reasoning Ability',
    difficulty: 'Easy',
    yearTag: 'SSC CHSL 2023',
    topicTag: 'Number Series',
    stem: '[SSC CHSL 2023] Find the missing term in the series: 3, 8, 15, 24, 35, ?',
    options: ['48', '46', '50', '44'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · SSC CHSL 2023] Differences increase by +2 each step (+5, +7, +9, +11, +13), or n² − 1: 7² − 1 = 48.',
  },
  {
    exam: 'SSC / Banking',
    subject: 'English Comprehension',
    difficulty: 'Medium',
    yearTag: 'SSC CGL 2022',
    topicTag: 'Idioms & Vocabulary',
    stem: '[SSC CGL 2022] Choose the most appropriate meaning of the idiom "to bite the bullet":',
    options: [
      'To face a difficult situation with courage and determination',
      'To argue aggressively over trivial matters',
      'To postpone an urgent decision indefinitely',
      'To reveal a confidential secret accidentally',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · SSC CGL 2022] "Bite the bullet" means to endure an unavoidable hardship or difficult task bravely.',
  },
  {
    exam: 'SSC / Banking',
    subject: 'General Awareness',
    difficulty: 'Easy',
    yearTag: 'SSC CGL 2023',
    topicTag: 'Static GK & Science',
    stem: '[SSC CGL 2023] Which vitamin deficiency is the primary cause of scurvy (bleeding gums)?',
    options: [
      'Vitamin C (Ascorbic acid)',
      'Vitamin D (Calciferol)',
      'Vitamin A (Retinol)',
      'Vitamin K (Phylloquinone)',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · SSC CGL 2023] Deficiency of Vitamin C impairs collagen synthesis, leading to scurvy.',
  },

  // ===================== Class 10 Board Exam =====================
  {
    exam: 'Class 10 Board Exam',
    subject: 'Mathematics',
    difficulty: 'Easy',
    yearTag: 'CBSE Class 10 (2023)',
    topicTag: 'Quadratic Equations',
    stem: '[CBSE Class 10 · 2023] For what value(s) of k does the quadratic equation 2x² + kx + 2 = 0 have two equal real roots?',
    options: ['±4', '±2', '4 only', '0'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · CBSE Class 10] For equal roots, discriminant b² − 4ac = 0 ⇒ k² − 16 = 0 ⇒ k = ±4.',
  },
  {
    exam: 'Class 10 Board Exam',
    subject: 'Mathematics',
    difficulty: 'Medium',
    yearTag: 'CBSE Class 10 (2022)',
    topicTag: 'Trigonometry',
    stem: '[CBSE Class 10 · 2022] If sin θ = cos θ for an acute angle θ (0° < θ < 90°), then the value of 2 tan² θ + sin² θ − 1 is:',
    options: ['3 / 2', '1 / 2', '2', '1'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · CBSE Class 10] sin θ = cos θ gives θ = 45°. Thus 2(1)² + (1/√2)² − 1 = 2 + 1/2 − 1 = 3/2.',
  },
  {
    exam: 'Class 10 Board Exam',
    subject: 'Science (Physics, Chemistry, Biology)',
    difficulty: 'Easy',
    yearTag: 'CBSE Class 10 (2023)',
    topicTag: 'Chemical Reactions & Acids',
    stem: '[CBSE Class 10 · 2023] What is the chemical formula of Plaster of Paris obtained by heating gypsum at 373 K?',
    options: [
      'CaSO₄ · ½H₂O',
      'CaSO₄ · 2H₂O',
      'CaCO₃ · H₂O',
      'Na₂CO₃ · 10H₂O',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · CBSE Class 10] Heating gypsum (CaSO₄·2H₂O) at 373 K forms calcium sulphate hemihydrate (CaSO₄·½H₂O), Plaster of Paris.',
  },
  {
    exam: 'Class 10 Board Exam',
    subject: 'Science (Physics, Chemistry, Biology)',
    difficulty: 'Medium',
    yearTag: 'CBSE Class 10 (2022)',
    topicTag: 'Electricity & Optics',
    stem: '[CBSE Class 10 · 2022] A convex lens forms a real, inverted image of the exact same size as the object. Where must the object be placed?',
    options: [
      'At 2F₁ (twice the focal length)',
      'Between F₁ and the optical centre O',
      'At the principal focus F₁',
      'At infinity',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · CBSE Class 10] Placing an object at 2F₁ in front of a convex lens produces a real, inverted image of identical size at 2F₂.',
  },
  {
    exam: 'Class 10 Board Exam',
    subject: 'Social Science',
    difficulty: 'Easy',
    yearTag: 'CBSE Class 10 (2023)',
    topicTag: 'Nationalism & Civics',
    stem: '[CBSE Class 10 · 2023] Who presided over the Lahore Session of the Indian National Congress in December 1929 that formalized the demand for Purna Swaraj?',
    options: [
      'Jawaharlal Nehru',
      'Motilal Nehru',
      'C. R. Das',
      'Lala Lajpat Rai',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · CBSE Class 10] Under Jawaharlal Nehru’s presidency in December 1929, Congress adopted the Purna Swaraj (complete independence) resolution.',
  },

  // ===================== Class 12 Board Exam =====================
  {
    exam: 'Class 12 Board Exam',
    subject: 'Mathematics',
    difficulty: 'Easy',
    yearTag: 'CBSE Class 12 (2023)',
    topicTag: 'Differential Calculus',
    stem: '[CBSE Class 12 · 2023] The derivative of sin(x²) with respect to x is:',
    options: ['2x cos(x²)', 'cos(x²)', '2 cos(x²)', '−2x cos(x²)'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · CBSE Class 12] By the chain rule, d/dx[sin(x²)] = cos(x²) · d/dx(x²) = 2x cos(x²).',
  },
  {
    exam: 'Class 12 Board Exam',
    subject: 'Physics',
    difficulty: 'Medium',
    yearTag: 'CBSE Class 12 (2022)',
    topicTag: 'Optics',
    stem: '[CBSE Class 12 · 2022] In Young’s double-slit experiment, if the separation between the two slits is halved and screen distance is doubled, the fringe width becomes:',
    options: ['4 times', '2 times', 'Unchanged', '1/4 times'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · CBSE Class 12] Fringe width β = λD/d. Doubling D and halving d gives β′ = λ(2D)/(d/2) = 4β.',
  },
  {
    exam: 'Class 12 Board Exam',
    subject: 'Chemistry',
    difficulty: 'Easy',
    yearTag: 'CBSE Class 12 (2023)',
    topicTag: 'Solutions',
    stem: '[CBSE Class 12 · 2023] Which colligative property is preferred for determining the molar mass of large macromolecules like proteins?',
    options: [
      'Osmotic pressure',
      'Elevation in boiling point',
      'Depression in freezing point',
      'Relative lowering of vapor pressure',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · CBSE Class 12] Osmotic pressure is measurable at room temperature and yields appreciable magnitude even for dilute polymer solutions.',
  },
  {
    exam: 'Class 12 Board Exam',
    subject: 'Biology',
    difficulty: 'Medium',
    yearTag: 'CBSE Class 12 (2022)',
    topicTag: 'Biotechnology',
    stem: '[CBSE Class 12 · 2022] During PCR amplification, why is Taq DNA polymerase isolated from Thermus aquaticus essential?',
    options: [
      'It remains thermostable during the 94°C DNA denaturation step',
      'It eliminates the need for primers during amplification',
      'It digests double-stranded DNA into single nucleotides',
      'It operates only at freezing temperatures',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · CBSE Class 12] Taq polymerase withstands high denaturation temperatures without losing enzymatic activity across PCR cycles.',
  },
  {
    exam: 'Class 12 Board Exam',
    subject: 'Computer Science',
    difficulty: 'Easy',
    yearTag: 'CBSE Class 12 CS (2023)',
    topicTag: 'Python & Data Structures',
    stem: '[CBSE Class 12 CS · 2023] Which linear data structure follows the LIFO (Last-In, First-Out) principle for insertion and deletion?',
    options: ['Stack', 'Queue', 'Binary Heap', 'Circular Queue'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · CBSE Class 12 CS] A Stack pushes and pops elements from the same top end, following Last-In, First-Out order.',
  },

  // ===================== Coding / CS =====================
  {
    exam: 'Coding / CS',
    subject: 'Data Structures & Algorithms',
    difficulty: 'Easy',
    yearTag: 'CS Placement PYQ 2023',
    topicTag: 'Hashing & Arrays',
    stem: '[CS Interview PYQ] What is the average-case lookup time complexity of an open-addressed hash table with a good uniform hash function and constant load factor < 0.7?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · CS Technical] With bounded load factor and uniform hashing, expected probes per lookup remain O(1).',
  },
  {
    exam: 'Coding / CS',
    subject: 'Object-Oriented Programming',
    difficulty: 'Medium',
    yearTag: 'CS Placement PYQ 2022',
    topicTag: 'Polymorphism',
    stem: '[CS Technical PYQ] Runtime polymorphism in object-oriented languages like Java or C++ is achieved primarily through:',
    options: [
      'Method overriding / virtual function dispatch',
      'Function overloading at compile time',
      'Preprocessor macro expansion',
      'Making all constructors private',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · CS Technical] Dynamic dispatch resolves overridden methods at runtime based on the actual object instance.',
  },
  {
    exam: 'Coding / CS',
    subject: 'Databases & System Design',
    difficulty: 'Medium',
    yearTag: 'CS Systems PYQ 2023',
    topicTag: 'ACID & Indexing',
    stem: '[CS Systems PYQ] In relational database transactions, which ACID property guarantees that a transaction leaves the database moving only from one valid state to another?',
    options: ['Consistency', 'Atomicity', 'Isolation', 'Durability'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · CS Systems] Consistency ensures every committed transaction preserves all schema invariants and constraints.',
  },
  {
    exam: 'Coding / CS',
    subject: 'Web & Networking',
    difficulty: 'Hard',
    yearTag: 'CS Web PYQ 2023',
    topicTag: 'HTTP & Security',
    stem: '[CS Web PYQ] Which HTTP status code specifically indicates that a request succeeded and resulted in a new resource being created on the server?',
    options: ['201 Created', '200 OK', '204 No Content', '304 Not Modified'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · CS Web] 201 Created explicitly signals successful resource creation (often accompanied by a Location header).',
  },

  // ===================== General =====================
  {
    exam: 'General',
    subject: 'Science & Technology',
    difficulty: 'Easy',
    yearTag: 'General Aptitude PYQ',
    topicTag: 'Physics & SI Units',
    stem: '[Exam PYQ] Which SI unit is used to measure electric charge?',
    options: ['Coulomb', 'Ampere', 'Volt', 'Ohm'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · Science] Electric charge is measured in Coulombs (1 C = 1 A · s).',
  },
  {
    exam: 'General',
    subject: 'Logical Reasoning',
    difficulty: 'Medium',
    yearTag: 'Aptitude PYQ 2023',
    topicTag: 'Syllogism & Logic',
    stem: '[Aptitude PYQ] If all Engineers are Problem Solvers, and some Problem Solvers are Teachers, which conclusion MUST follow?',
    options: [
      'Every Engineer is a Problem Solver',
      'All Teachers are Engineers',
      'No Engineer can be a Teacher',
      'All Problem Solvers are Engineers',
    ],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · Aptitude] The direct premise guarantees all Engineers are Problem Solvers, while the converse or Engineer–Teacher overlap is not forced.',
  },
  {
    exam: 'General',
    subject: 'Quantitative Skills',
    difficulty: 'Medium',
    yearTag: 'Aptitude PYQ 2022',
    topicTag: 'Averages & Ratios',
    stem: '[Aptitude PYQ] The average of 5 numbers is 24. If one number is excluded, the average of the remaining 4 numbers becomes 21. What is the excluded number?',
    options: ['36', '27', '30', '24'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · Aptitude] Sum of 5 numbers = 5 × 24 = 120; sum of 4 numbers = 4 × 21 = 84; excluded = 120 − 84 = 36.',
  },
  {
    exam: 'General',
    subject: 'General Knowledge',
    difficulty: 'Easy',
    yearTag: 'Exam GK PYQ',
    topicTag: 'Space & Astronomy',
    stem: '[Exam GK PYQ] Which planet in our solar system has the shortest orbital period around the Sun?',
    options: ['Mercury', 'Venus', 'Mars', 'Earth'],
    correct_index: 0,
    correct_indices: [0],
    explanation: '[PYQ · GK] Being closest to the Sun, Mercury completes an orbit in approximately 88 Earth days.',
  },

  // ===================== MULTI-CORRECT PYQs (MSQ) =====================
  {
    exam: 'JEE',
    subject: 'Physics',
    difficulty: 'Hard',
    yearTag: 'JEE Advanced 2022 MSQ',
    topicTag: 'Electrostatics & Gauss Law',
    stem: '[JEE Advanced MSQ] For a uniformly charged thin spherical shell of radius R and total charge +Q, which statements are ALWAYS true? (Select all that apply)',
    options: [
      'Electric field inside the hollow shell (r < R) is zero',
      'Electric potential inside the shell (r < R) is constant and equals kQ/R',
      'Electric potential inside the shell is zero everywhere',
      'Electric field outside (r > R) decreases as 1/r³',
    ],
    correct_index: 0,
    correct_indices: [0, 1],
    explanation: '[PYQ · JEE Advanced MSQ] By Gauss’s Law, E = 0 inside a uniformly charged shell, so potential V remains uniform at kQ/R throughout the interior.',
  },
  {
    exam: 'JEE',
    subject: 'Chemistry',
    difficulty: 'Medium',
    yearTag: 'JEE Advanced 2021 MSQ',
    topicTag: 'Ideal Gas & Thermodynamics',
    stem: '[JEE Advanced MSQ] Which statements hold true for an ideal gas undergoing a reversible isothermal expansion at constant T > 0? (Select all that apply)',
    options: [
      'Change in internal energy ΔU = 0',
      'Change in enthalpy ΔH = 0',
      'Work done by the gas is zero',
      'Entropy of the gas decreases',
    ],
    correct_index: 0,
    correct_indices: [0, 1],
    explanation: '[PYQ · JEE Advanced MSQ] For an ideal gas, U and H depend solely on temperature T, so ΔU = 0 and ΔH = 0 during an isothermal process.',
  },
  {
    exam: 'JEE',
    subject: 'Mathematics',
    difficulty: 'Medium',
    yearTag: 'JEE Advanced MSQ',
    topicTag: 'Matrices & Calculus',
    stem: '[JEE Advanced MSQ] Which properties are true for every invertible square matrix A and B of the same order? (Select all that apply)',
    options: [
      '(AB)⁻¹ = B⁻¹A⁻¹',
      'det(A⁻¹) = 1 / det(A)',
      '(A + B)⁻¹ = A⁻¹ + B⁻¹ always',
      'det(A) = 0',
    ],
    correct_index: 0,
    correct_indices: [0, 1],
    explanation: '[PYQ · JEE Advanced MSQ] Matrix inverse reverses product order ((AB)⁻¹ = B⁻¹A⁻¹) and reciprocal determinant holds (det(A⁻¹) = 1/det(A)), while det(A) ≠ 0.',
  },
  {
    exam: 'NEET',
    subject: 'Biology (Botany & Zoology)',
    difficulty: 'Medium',
    yearTag: 'NEET Statement MSQ',
    topicTag: 'Cell Biology & Genetics',
    stem: '[NEET Multi-Statement PYQ] Which statements correctly apply to mitochondria and chloroplasts in eukaryotic cells? (Select all that apply)',
    options: [
      'Both are semi-autonomous organelles containing circular DNA and 70S ribosomes',
      'Both are enclosed by double membranes',
      'Both lack any ATP synthase complexes',
      'Both occur in mature prokaryotic bacteria',
    ],
    correct_index: 0,
    correct_indices: [0, 1],
    explanation: '[PYQ · NEET MSQ] Mitochondria and chloroplasts are double-membrane semi-autonomous organelles with circular DNA and 70S ribosomes (endosymbiotic theory).',
  },
  {
    exam: 'GATE',
    subject: 'Algorithms & Data Structures',
    difficulty: 'Medium',
    yearTag: 'GATE CS 2022 MSQ',
    topicTag: 'Graph Algorithms & Sorting',
    stem: '[GATE CS MSQ] Which sorting algorithms achieve O(n log n) worst-case time complexity? (Select all that apply)',
    options: [
      'Merge Sort',
      'Heap Sort',
      'Randomized Quicksort (worst case)',
      'Insertion Sort',
    ],
    correct_index: 0,
    correct_indices: [0, 1],
    explanation: '[PYQ · GATE CS MSQ] Both Merge Sort and Heap Sort guarantee O(n log n) even in the worst case, whereas Quicksort and Insertion Sort degrade to Θ(n²).',
  },
  {
    exam: 'GATE',
    subject: 'Operating Systems',
    difficulty: 'Hard',
    yearTag: 'GATE CS 2023 MSQ',
    topicTag: 'Virtual Memory & Deadlocks',
    stem: '[GATE CS MSQ] Which statements are true regarding virtual memory paging systems? (Select all that apply)',
    options: [
      'TLB hits bypass main-memory page table lookup to speed up address translation',
      'Increasing page frames can still increase page faults under FIFO replacement (Belady’s anomaly)',
      'LRU page replacement suffers from Belady’s anomaly',
      'Smaller page sizes always reduce internal page-table memory overhead',
    ],
    correct_index: 0,
    correct_indices: [0, 1],
    explanation: '[PYQ · GATE CS MSQ] TLB caches recent VPN→PFN mappings, and FIFO exhibits Belady’s anomaly while stack algorithms like LRU do not.',
  },
  {
    exam: 'UPSC',
    subject: 'Indian Polity & Constitution',
    difficulty: 'Medium',
    yearTag: 'UPSC Prelims Multi-Pair',
    topicTag: 'Parliament & Rights',
    stem: '[UPSC Prelims Pattern] Which Fundamental Rights under the Indian Constitution are available ONLY to Indian citizens (and NOT to foreigners)? (Select all that apply)',
    options: [
      'Article 15 (Prohibition of discrimination on grounds of religion, race, caste, sex, or place of birth)',
      'Article 19 (Protection of six freedoms including speech and expression)',
      'Article 21 (Protection of life and personal liberty)',
      'Article 14 (Equality before law)',
    ],
    correct_index: 0,
    correct_indices: [0, 1],
    explanation: '[PYQ · UPSC Prelims] Articles 15, 16, 19, 29, and 30 belong exclusively to citizens, whereas Articles 14 and 21 extend to all persons.',
  },
  {
    exam: 'Coding / CS',
    subject: 'Data Structures & Algorithms',
    difficulty: 'Medium',
    yearTag: 'CS Multi-Select PYQ',
    topicTag: 'Graphs & Trees',
    stem: '[CS Technical MSQ] Which properties ALWAYS hold for every valid undirected tree with n ≥ 1 vertices? (Select all that apply)',
    options: [
      'It is connected and acyclic',
      'It has exactly n − 1 edges',
      'Every edge is part of at least one simple cycle',
      'Removing any edge keeps the graph connected',
    ],
    correct_index: 0,
    correct_indices: [0, 1],
    explanation: '[PYQ · CS Technical MSQ] A tree is a minimally connected acyclic graph with exactly n − 1 edges; removing any edge disconnects it.',
  },
  {
    exam: 'Class 12 Board Exam',
    subject: 'Physics',
    difficulty: 'Easy',
    yearTag: 'CBSE Class 12 MSQ',
    topicTag: 'Optics & Waves',
    stem: '[Class 12 Board MSQ] Which phenomena confirm the wave nature of light? (Select all that apply)',
    options: [
      'Interference in Young’s double-slit experiment',
      'Diffraction around narrow apertures',
      'Photoelectric threshold frequency effect',
      'Compton scattering shift',
    ],
    correct_index: 0,
    correct_indices: [0, 1],
    explanation: '[PYQ · Class 12 Board MSQ] Interference and diffraction demonstrate wave superposition, whereas photoelectric effect and Compton scattering show particle (photon) behavior.',
  },
  {
    exam: 'Class 10 Board Exam',
    subject: 'Science (Physics, Chemistry, Biology)',
    difficulty: 'Easy',
    yearTag: 'CBSE Class 10 MSQ',
    topicTag: 'Electricity & Circuits',
    stem: '[Class 10 Board MSQ] Which statements hold true for resistors connected in PARALLEL across a fixed battery? (Select all that apply)',
    options: [
      'The potential difference (voltage) across every branch is identical',
      'The total equivalent resistance is smaller than the smallest individual resistor',
      'The exact same current always flows through resistors of different values',
      'Total resistance equals the simple sum R₁ + R₂',
    ],
    correct_index: 0,
    correct_indices: [0, 1],
    explanation: '[PYQ · Class 10 Board MSQ] Parallel branches share the same potential difference V and satisfy 1/R_eq = 1/R₁ + 1/R₂, so R_eq < min(Rᵢ).',
  },
  {
    exam: 'General',
    subject: 'Science & Technology',
    difficulty: 'Easy',
    yearTag: 'General Science MSQ',
    topicTag: 'Units & Forces',
    stem: '[General Science MSQ] Which of the following physical quantities are vector quantities (having both magnitude and direction)? (Select all that apply)',
    options: [
      'Velocity',
      'Force',
      'Electric charge',
      'Mass',
    ],
    correct_index: 0,
    correct_indices: [0, 1],
    explanation: '[PYQ · General Science MSQ] Velocity and force require both magnitude and direction; charge and mass are scalar quantities.',
  },
  {
    exam: 'SSC / Banking',
    subject: 'Quantitative Aptitude',
    difficulty: 'Medium',
    yearTag: 'SSC / Banking MSQ',
    topicTag: 'Data Sufficiency & Number Properties',
    stem: '[SSC / Banking MSQ] Which integers are divisible by BOTH 6 and 9? (Select all that apply)',
    options: [
      '18',
      '54',
      '24',
      '27',
    ],
    correct_index: 0,
    correct_indices: [0, 1],
    explanation: '[PYQ · Quantitative MSQ] Numbers divisible by both 6 and 9 must be multiples of LCM(6, 9) = 18 (e.g., 18 and 54).',
  },
];

function buildPatternVariation(
  exam: string,
  subject: string,
  difficulty: Exclude<DifficultyLevel, 'Mixed'>,
  topicFocus: string,
  slotIndex: number,
  forceMultiple = false
): GeneratedQuestionDraft {
  const focusLabel = topicFocus ? `${subject} (${topicFocus})` : subject;
  if (forceMultiple) {
    const multiTemplates: GeneratedQuestionDraft[] = [
      {
        stem: `[${exam} · ${difficulty} Multi-Select #${slotIndex + 1}] Which TWO practices improve accuracy on multiple-correct ${focusLabel} questions? (Select all that apply)`,
        options: [
          `Verifying each option independently against governing ${subject} laws and boundary cases`,
          `Checking units, sign conventions, and domain constraints before selecting an option`,
          `Picking only one option whenever two statements are equally valid`,
          `Ignoring edge conditions when partial marks are not awarded`,
        ],
        correct_index: 0,
        correct_indices: [0, 1],
        explanation: `[Mock PYQ-MSQ · ${exam} · ${difficulty}] Multiple-correct ${focusLabel} questions require evaluating every statement independently and checking domain constraints.`,
      },
      {
        stem: `[${exam} · ${difficulty} Multi-Select #${slotIndex + 1}] Which statements describe valid reasoning in ${focusLabel} exam problems? (Select all that apply)`,
        options: [
          `Breaking multi-concept stems into fundamental principles of ${subject}`,
          `Testing counter-examples or limiting cases to rule out invalid choices`,
          `Assuming an equation applies outside its stated hypotheses`,
          `Skipping verification of derived units or dimensions`,
        ],
        correct_index: 0,
        correct_indices: [0, 1],
        explanation: `[Mock PYQ-MSQ · ${exam} · ${difficulty}] Decomposing problems into core principles and testing limiting cases catches subtle distractors in ${focusLabel}.`,
      },
      {
        stem: `[${exam} · ${difficulty} Multi-Select #${slotIndex + 1}] In ${exam} ${focusLabel}, why must students avoid partial selection errors on multi-correct questions? (Select all that apply)`,
        options: [
          `Full credit requires matching the exact set of correct options`,
          `Including even one incorrect distractor can trigger negative marking`,
          `All four options are always simultaneously correct`,
          `Correct options never depend on conditions stated in the stem`,
        ],
        correct_index: 0,
        correct_indices: [0, 1],
        explanation: `[Mock PYQ-MSQ · ${exam} · ${difficulty}] Exact-set scoring in ${focusLabel} demands identifying every valid option while excluding false distractors.`,
      },
    ];
    return shuffleQuestionOptions(multiTemplates[slotIndex % multiTemplates.length]);
  }
  const templates: GeneratedQuestionDraft[] = [
    {
      stem: `[${exam} · ${difficulty} Practice #${slotIndex + 1}] In ${focusLabel}, which principle is directly applied when eliminating dimensional or boundary-case errors in previous-year problems?`,
      options: [
        `Checking conservation laws, limiting cases, and boundary conditions in ${subject}`,
        `Ignoring units and substituting arbitrary numerical coefficients`,
        `Assuming linear scaling holds regardless of domain constraints`,
        `Discarding standard sign conventions mid-derivation`,
      ],
      correct_index: 0,
      correct_indices: [0],
      explanation: `[Mock PYQ-Pattern · ${exam} · ${difficulty}] Verifying limiting cases and conservation or definitional invariants catches common exam traps in ${focusLabel}.`,
    },
    {
      stem: `[${exam} · ${difficulty} Practice #${slotIndex + 1}] Why do previous-year ${exam} questions in ${focusLabel} frequently include negative-marking distractors?`,
      options: [
        `To test conceptual precision—such as distinguishing sign conventions, edge cases, or exact formulas—beyond rote recall`,
        `Because all four options are mathematically identical`,
        `To ensure conceptual laws never apply under standard exam conditions`,
        `Because ${subject} answers can be determined without reading conditions`,
      ],
      correct_index: 0,
      correct_indices: [0],
      explanation: `[Mock PYQ-Pattern · ${exam} · ${difficulty}] Competitive papers in ${focusLabel} reward precise formula conditions and conceptual clarity over guessing.`,
    },
    {
      stem: `[${exam} · ${difficulty} Practice #${slotIndex + 1}] When solving a ${difficulty.toLowerCase()}-level ${exam} question in ${focusLabel} under a strict countdown timer, which approach minimizes negative marks?`,
      options: [
        `Verify key hypotheses and eliminate contradictory options before locking in an answer`,
        `Mark answers blindly whenever time falls below half`,
        `Skip checking whether units or constraints match the question stem`,
        `Assume extreme values are always incorrect without testing`,
      ],
      correct_index: 0,
      correct_indices: [0],
      explanation: `[Mock PYQ-Pattern · ${exam} · ${difficulty}] Structured option elimination and hypothesis checking maximize net score under negative marking.`,
    },
    {
      stem: `[${exam} · ${difficulty} Practice #${slotIndex + 1}] Which problem-solving strategy best reflects multi-concept questions asked in ${exam} ${focusLabel}?`,
      options: [
        `Breaking the stem into governing equations/rules first, then linking intermediate variables cleanly`,
        `Memorizing isolated numbers from past solutions without understanding the steps`,
        `Applying formulas outside their stated assumptions`,
        `Treating every independent variable as constant`,
      ],
      correct_index: 0,
      correct_indices: [0],
      explanation: `[Mock PYQ-Pattern · ${exam} · ${difficulty}] Multi-concept ${exam} problems combine foundational rules from ${focusLabel} step by step.`,
    },
  ];
  return shuffleQuestionOptions(templates[slotIndex % templates.length]);
}

function shuffledCopy<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function matchesQuestionStyle(entry: PyqEntry, questionStyle: QuestionStyle): boolean {
  const isMulti = getCorrectIndices(entry).length > 1;
  if (questionStyle === 'multiple') return isMulti;
  if (questionStyle === 'single') return !isMulti;
  return true;
}

export function selectPreviousYearQuestions(params: {
  exam: string;
  subject: string;
  difficulty: DifficultyLevel;
  topicFocus?: string;
  questionStyle?: QuestionStyle;
  maxCount: number;
}): GeneratedQuestionDraft[] {
  const {
    exam,
    subject,
    difficulty,
    topicFocus = '',
    questionStyle = 'mixed',
    maxCount,
  } = params;
  if (maxCount <= 0) return [];

  const isMixedSubject = subject.toLowerCase().includes('full syllabus');
  const focusLower = topicFocus.trim().toLowerCase();

  const matchesDifficulty = (entry: PyqEntry) =>
    difficulty === 'Mixed' || entry.difficulty === difficulty;

  const stylePool = PYQ_BANK.filter((q) => matchesQuestionStyle(q, questionStyle));

  // Tier 1: exact exam + exact subject (or mixed subject) + matching difficulty (+ focus match)
  const exactExam = stylePool.filter((q) =>
    exam === 'Board Exams'
      ? q.exam === 'Class 10 Board Exam' || q.exam === 'Class 12 Board Exam'
      : q.exam === exam
  );
  const exactSubject = isMixedSubject
    ? exactExam
    : exactExam.filter(
        (q) =>
          q.subject.toLowerCase() === subject.toLowerCase() ||
          q.subject.toLowerCase().includes(subject.toLowerCase()) ||
          subject.toLowerCase().includes(q.subject.toLowerCase())
      );

  const tier1 = exactSubject.filter(matchesDifficulty);
  const tier2 = exactSubject.filter((q) => !matchesDifficulty(q));
  const tier3 = exactExam.filter((q) => !exactSubject.includes(q) && matchesDifficulty(q));
  const tier4 = exactExam.filter((q) => !exactSubject.includes(q) && !matchesDifficulty(q));
  // For 'multiple' style, allow cross-exam MSQs if the chosen exam only has a few
  const tier5 =
    questionStyle === 'multiple'
      ? stylePool.filter((q) => q.exam !== exam && matchesDifficulty(q))
      : [];

  // If focus keyword matches anywhere in stem/topicTag/explanation, boost to front
  const rankByFocus = (list: PyqEntry[]) => {
    const shuffled = shuffledCopy(list);
    if (!focusLower) return shuffled;
    return shuffled.sort((a, b) => {
      const aHit =
        a.topicTag.toLowerCase().includes(focusLower) ||
        a.stem.toLowerCase().includes(focusLower)
          ? 1
          : 0;
      const bHit =
        b.topicTag.toLowerCase().includes(focusLower) ||
        b.stem.toLowerCase().includes(focusLower)
          ? 1
          : 0;
      return bHit - aHit;
    });
  };

  let orderedPool = [
    ...rankByFocus(tier1),
    ...rankByFocus(tier2),
    ...rankByFocus(tier3),
    ...rankByFocus(tier4),
    ...rankByFocus(tier5),
  ];

  // In mixed mode, guarantee multi-correct PYQs appear alongside single-correct PYQs when available
  if (questionStyle === 'mixed') {
    const multiItems = orderedPool.filter((q) => getCorrectIndices(q).length > 1);
    const singleItems = orderedPool.filter((q) => getCorrectIndices(q).length === 1);
    const interleaved: PyqEntry[] = [];
    // If no multi-correct PYQs match this slice, reserve at least 1/3 slots for multi-correct practice items
    const singleCap =
      multiItems.length === 0 && maxCount >= 2 ? Math.ceil(maxCount * 0.65) : singleItems.length;
    const cappedSingles = singleItems.slice(0, singleCap);
    const maxLen = Math.max(cappedSingles.length, multiItems.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < cappedSingles.length) interleaved.push(cappedSingles[i]);
      if (i < multiItems.length) interleaved.push(multiItems[i]);
    }
    orderedPool = interleaved;
  }

  // Deduplicate by stem and take up to maxCount
  const picked: GeneratedQuestionDraft[] = [];
  const seenStems = new Set<string>();
  for (const entry of orderedPool) {
    if (picked.length >= maxCount) break;
    if (seenStems.has(entry.stem)) continue;
    seenStems.add(entry.stem);
    picked.push(
      shuffleQuestionOptions({
        stem: entry.stem,
        options: [...entry.options] as [string, string, string, string],
        correct_index: entry.correct_index,
        correct_indices: [...(entry.correct_indices ?? [entry.correct_index])],
        explanation: entry.explanation,
      })
    );
  }

  return picked;
}

export function buildOfflineExamMockQuestions(params: {
  exam: string;
  subject: string;
  difficulty: DifficultyLevel;
  topicFocus?: string;
  questionStyle?: QuestionStyle;
  count: number;
  excludeStems?: string[];
  startSlotOffset?: number;
}): { questions: GeneratedQuestionDraft[]; pyqCount: number; aiCount: number } {
  const {
    exam,
    subject,
    difficulty,
    topicFocus = '',
    questionStyle = 'mixed',
    count,
    excludeStems = [],
    startSlotOffset = 0,
  } = params;
  const excludeSet = new Set(excludeStems.map((s) => s.trim()));
  const pyqs = selectPreviousYearQuestions({
    exam,
    subject,
    difficulty,
    topicFocus,
    questionStyle,
    maxCount: count,
  }).filter((q) => !excludeSet.has(q.stem.trim()));

  const questions: GeneratedQuestionDraft[] = [...pyqs];
  const seenStems = new Set<string>([
    ...excludeSet,
    ...questions.map((q) => q.stem.trim()),
  ]);
  const resolvedDiff: Exclude<DifficultyLevel, 'Mixed'> =
    difficulty === 'Mixed' ? 'Medium' : difficulty;

  let slot = startSlotOffset;
  while (questions.length < count) {
    const wantMulti =
      questionStyle === 'multiple' || (questionStyle === 'mixed' && questions.length % 2 === 1);
    const candidate = buildPatternVariation(
      exam,
      subject,
      resolvedDiff,
      topicFocus,
      slot,
      wantMulti
    );
    slot += 1;
    if (!seenStems.has(candidate.stem.trim())) {
      seenStems.add(candidate.stem.trim());
      questions.push(candidate);
    }
  }

  return {
    questions,
    pyqCount: pyqs.length,
    aiCount: Math.max(0, questions.length - pyqs.length),
  };
}
