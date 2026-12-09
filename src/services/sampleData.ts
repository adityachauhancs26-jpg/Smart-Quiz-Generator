import type { GeneratedQuestionDraft } from '../shared/types.ts';

export const SAMPLE_NOTES_TOPIC = 'Cellular Respiration & ATP';

export const SAMPLE_NOTES_TEXT = `Cellular respiration is the metabolic pathway cells use to convert biochemical energy from glucose into adenosine triphosphate (ATP). The overall process includes three main stages: glycolysis, the citric acid cycle (Krebs cycle), and oxidative phosphorylation.

Glycolysis occurs in the cytoplasm and does not require oxygen (anaerobic). During glycolysis, one six-carbon glucose molecule is split into two three-carbon pyruvate molecules, producing a net gain of 2 ATP and 2 NADH.

When oxygen is available, pyruvate enters the mitochondrial matrix and is converted into acetyl-CoA, releasing carbon dioxide. The citric acid cycle then oxidizes acetyl-CoA, generating 2 ATP, 6 NADH, and 2 FADH2 per glucose molecule while releasing additional CO2 as waste.

Finally, oxidative phosphorylation takes place across the inner mitochondrial membrane. High-energy electrons carried by NADH and FADH2 pass down the electron transport chain, pumping protons into the intermembrane space to build an electrochemical gradient. Oxygen serves as the final electron acceptor, combining with protons to form water. Protons then flow back through ATP synthase by chemiosmosis, yielding roughly 28 to 34 ATP per glucose.`;

export interface SeedQuizTemplate {
  topic: string;
  source_text: string;
  questions: GeneratedQuestionDraft[];
}

export const SEED_QUIZZES: SeedQuizTemplate[] = [
  {
    topic: 'Photosynthesis',
    source_text: `Photosynthesis is the biochemical process by which plants, algae, and cyanobacteria convert light energy into chemical energy stored in glucose. It takes place inside chloroplasts and consists of two linked stages: the light-dependent reactions and the Calvin cycle.

The light-dependent reactions occur across the thylakoid membranes. Chlorophyll pigments absorb photons, exciting electrons and splitting water molecules (photolysis) into oxygen gas, protons, and electrons. Energy from electron transport generates ATP and NADPH.

The Calvin cycle takes place in the chloroplast stroma and does not directly require light. Using ATP and NADPH from the light reactions, the enzyme RuBisCO fixes atmospheric carbon dioxide into three-carbon sugar precursors (G3P), which cells combine to synthesize glucose and other carbohydrates.`,
    questions: [
      {
        stem: 'Where inside the chloroplast do the light-dependent reactions take place?',
        options: [
          'Across the thylakoid membranes',
          'Inside the chloroplast stroma',
          'In the outer nuclear envelope',
          'Within the central vacuole',
        ],
        correct_index: 0,
        explanation:
          'The notes explicitly state that light-dependent reactions occur across the thylakoid membranes, while the Calvin cycle occurs in the stroma.',
      },
      {
        stem: 'What molecule is split during photolysis to release oxygen gas?',
        options: ['Water (H2O)', 'Glucose', 'Carbon dioxide', 'ATP'],
        correct_index: 0,
        explanation:
          'Photolysis splits water molecules into oxygen gas, protons, and electrons during the light-dependent reactions.',
      },
      {
        stem: 'Which two energy carriers produced by the light-dependent reactions power the Calvin cycle?',
        options: [
          'ATP and NADPH',
          'NADH and FADH2',
          'Glucose and oxygen',
          'Pyruvate and acetyl-CoA',
        ],
        correct_index: 0,
        explanation:
          'Electron transport during the light reactions generates ATP and NADPH, which are then consumed by the Calvin cycle.',
      },
      {
        stem: 'What is the primary role of the enzyme RuBisCO in the Calvin cycle?',
        options: [
          'Fixing atmospheric carbon dioxide into three-carbon sugar precursors',
          'Splitting water molecules using absorbed photons',
          'Transporting glucose out of the leaf veins',
          'Pumping protons out of the stroma into the cytoplasm',
        ],
        correct_index: 0,
        explanation:
          'In the stroma, RuBisCO fixes atmospheric CO2 into three-carbon G3P precursors used to build glucose.',
      },
      {
        stem: 'Which statement accurately describes the Calvin cycle?',
        options: [
          'It occurs in the stroma and uses ATP and NADPH to build sugars without directly requiring light.',
          'It occurs in the thylakoid lumen and releases oxygen gas directly from CO2.',
          'It converts glucose back into carbon dioxide during nighttime respiration.',
          'It takes place inside animal mitochondria rather than plant chloroplasts.',
        ],
        correct_index: 0,
        explanation:
          'The Calvin cycle operates in the chloroplast stroma and relies on ATP and NADPH rather than direct photon absorption.',
      },
    ],
  },
  {
    topic: 'TCP/IP Basics',
    source_text: `The TCP/IP protocol suite organizes internet communication into four conceptual layers: Link, Internet, Transport, and Application. Each layer adds specific control information (encapsulation) as data travels from sender to receiver.

At the Internet layer, the Internet Protocol (IP) assigns logical addresses and routes packets across interconnected networks on a best-effort basis without guaranteeing delivery.

At the Transport layer, TCP (Transmission Control Protocol) provides reliable, ordered, byte-stream delivery. TCP establishes connections via a three-way handshake (SYN, SYN-ACK, ACK), numbers segments so lost packets can be retransmitted, and adjusts sending rates using congestion control. In contrast, UDP (User Datagram Protocol) is connectionless and skips acknowledgments, trading reliability for lower latency in real-time video or gaming.`,
    questions: [
      {
        stem: 'Which TCP/IP layer is responsible for logical IP addressing and routing packets across networks?',
        options: ['Internet layer', 'Link layer', 'Application layer', 'Physical layer'],
        correct_index: 0,
        explanation:
          'The Internet Protocol (IP) operates at the Internet layer to assign logical addresses and route packets across networks.',
      },
      {
        stem: 'What is the correct sequence of control flags in a TCP three-way handshake?',
        options: [
          'SYN, SYN-ACK, ACK',
          'ACK, SYN, FIN',
          'GET, OK, CLOSE',
          'UDP, TCP, IP',
        ],
        correct_index: 0,
        explanation:
          'TCP establishes a reliable connection using the three-way handshake sequence: SYN, followed by SYN-ACK, and finally ACK.',
      },
      {
        stem: 'How does TCP ensure reliable and ordered delivery of data?',
        options: [
          'By numbering segments, retransmitting lost packets, and applying congestion control',
          'By broadcasting every packet to all devices on the local cable simultaneously',
          'By skipping acknowledgments to minimize header overhead',
          'By encrypting application payloads at the physical Link layer',
        ],
        correct_index: 0,
        explanation:
          'TCP numbers segments for ordering, retransmits missing packets, and regulates flow with congestion control.',
      },
      {
        stem: 'Why might a real-time video streaming or gaming app choose UDP over TCP?',
        options: [
          'UDP is connectionless and avoids acknowledgment delays for lower latency.',
          'UDP guarantees zero packet loss even across congested routers.',
          'UDP automatically performs a four-way handshake before every frame.',
          'UDP replaces IP routing with physical MAC addresses globally.',
        ],
        correct_index: 0,
        explanation:
          'UDP trades delivery guarantees for lower latency by remaining connectionless and skipping acknowledgments.',
      },
      {
        stem: 'What does encapsulation refer to in the TCP/IP model?',
        options: [
          'Each layer adding its own control headers as data moves down the stack from sender to receiver',
          'Compressing all four TCP/IP layers into a single unlayered protocol',
          'Deleting IP addresses before packets leave the local network',
          'Converting binary packets into analog voice frequencies',
        ],
        correct_index: 0,
        explanation:
          'Encapsulation is the process where each TCP/IP layer wraps data with its own control header as it travels from sender to receiver.',
      },
    ],
  },
];

export interface CompetitionMockTemplate {
  topic: string;
  exam_category: string;
  time_limit_minutes: number;
  marks_per_question: number;
  negative_marks: number;
  source_text: string;
  questions: GeneratedQuestionDraft[];
}

export const SAMPLE_COMPETITION_MOCKS: CompetitionMockTemplate[] = [
  {
    topic: 'JEE Physics: Kinematics & Laws of Motion Mock #1',
    exam_category: 'JEE',
    time_limit_minutes: 15,
    marks_per_question: 4,
    negative_marks: 1,
    source_text:
      'Competitive mock test covering uniform acceleration, projectile motion, Newton laws of motion, and work-energy conservation for JEE Main & Advanced preparation.',
    questions: [
      {
        stem: 'A projectile is launched with initial speed u at an angle theta above horizontal (neglecting air resistance). Which statements are always true at the highest point? (Select all that apply)',
        options: [
          'The vertical component of velocity is zero.',
          'The horizontal component of velocity equals u cos(theta).',
          'The net acceleration is zero.',
          'The total kinetic energy is zero.',
        ],
        correct_index: 0,
        correct_indices: [0, 1],
        explanation:
          'At the peak of flight, vy = 0 while vx = u cos(theta) remains constant; gravitational acceleration g still acts downward.',
      },
      {
        stem: 'According to Newton’s second law for a particle of constant mass m, net force F equals:',
        options: [
          'm * a (mass times acceleration)',
          'm * v (mass times velocity)',
          'm * v^2 / 2',
          'F * t (impulse)',
        ],
        correct_index: 0,
        correct_indices: [0],
        explanation:
          'For constant mass, net force equals rate of change of momentum: F = dp/dt = m * a.',
      },
      {
        stem: 'If the net work done by all external forces on a rigid particle is positive, then its:',
        options: [
          'Kinetic energy increases.',
          'Speed increases.',
          'Mass decreases.',
          'Potential energy must become zero.',
        ],
        correct_index: 0,
        correct_indices: [0, 1],
        explanation:
          'By the work-energy theorem, W_net = delta KE > 0, so both kinetic energy and speed increase.',
      },
    ],
  },
  {
    topic: 'Aptitude & Reasoning: Quantitative Mock Test #1',
    exam_category: 'SSC / Banking',
    time_limit_minutes: 10,
    marks_per_question: 2,
    negative_marks: 0.5,
    source_text:
      'Timed competitive aptitude mock covering percentages, ratios, speed-time-distance, and logical number series.',
    questions: [
      {
        stem: 'A train travels 180 km at 60 km/h and returns the same distance at 90 km/h. What is its average speed for the whole round trip?',
        options: ['72 km/h', '75 km/h', '70 km/h', '80 km/h'],
        correct_index: 0,
        correct_indices: [0],
        explanation:
          'Average speed for equal distances is harmonic mean: 2*60*90 / (60 + 90) = 10800 / 150 = 72 km/h.',
      },
      {
        stem: 'If an item’s price increases by 25% and then decreases by 20%, what happens to the final price compared to the original?',
        options: [
          'It equals 100% of the original price (0% net change).',
          'It is 5% higher than the original price.',
          'It is 5% lower than the original price.',
          '1.25 * 0.80 = 1.00 times the original price.',
        ],
        correct_index: 0,
        correct_indices: [0, 3],
        explanation:
          'Multiplying by 1.25 then 0.80 gives 1.00, so the final price returns exactly to the original price.',
      },
      {
        stem: 'Find the next term in the series: 3, 7, 15, 31, 63, ___',
        options: ['127', '125', '126', '129'],
        correct_index: 0,
        correct_indices: [0],
        explanation:
          'Each term follows 2n + 1: 63 * 2 + 1 = 127.',
      },
    ],
  },
  {
    topic: 'NEET Biology: Cell Cycle & Molecular Inheritance Mock #1',
    exam_category: 'NEET',
    time_limit_minutes: 15,
    marks_per_question: 4,
    negative_marks: 1,
    source_text:
      'High-yield NEET mock covering mitosis, meiosis checkpoints, DNA replication enzymes, and lac operon regulation.',
    questions: [
      {
        stem: 'During which phase of the cell cycle does DNA replication take place in eukaryotic cells?',
        options: ['S phase (Synthesis)', 'G1 phase', 'M phase', 'G0 quiescent phase'],
        correct_index: 0,
        correct_indices: [0],
        explanation:
          'DNA content doubles from 2C to 4C during the S (Synthesis) phase of interphase without increasing chromosome number.',
      },
      {
        stem: 'Which enzyme relieves torsional supercoiling ahead of the replication fork during DNA replication?',
        options: ['DNA topoisomerase (DNA gyrase)', 'DNA ligase', 'Primase', 'RNA polymerase I'],
        correct_index: 0,
        correct_indices: [0],
        explanation:
          'Topoisomerase cuts and rejoins DNA strands to relieve supercoiling tension created as helicase unwinds the double helix.',
      },
      {
        stem: 'Which statements accurately describe meiosis I? (Select all that apply)',
        options: [
          'Homologous chromosomes separate during Anaphase I.',
          'Crossing over occurs between non-sister chromatids in Pachytene.',
          'Sister chromatids separate during Anaphase I.',
          'Chromosome number doubles from 2n to 4n in daughter cells.',
        ],
        correct_index: 0,
        correct_indices: [0, 1],
        explanation:
          'Meiosis I is reductional: homologous chromosomes separate in Anaphase I and crossing over happens during Pachytene of Prophase I.',
      },
    ],
  },
  {
    topic: 'GATE CS: Operating Systems & DBMS Core Mock #1',
    exam_category: 'GATE',
    time_limit_minutes: 20,
    marks_per_question: 2,
    negative_marks: 0.67,
    source_text:
      'GATE Computer Science practice test covering deadlock conditions, CPU scheduling, B+ trees, and ACID transaction properties.',
    questions: [
      {
        stem: 'Which of the following are necessary Coffman conditions for a deadlock to occur? (Select all that apply)',
        options: [
          'Mutual exclusion',
          'Circular wait',
          'Preemption allowed on all resources',
          'Infinite memory capacity',
        ],
        correct_index: 0,
        correct_indices: [0, 1],
        explanation:
          'Deadlock requires all four Coffman conditions: mutual exclusion, hold and wait, no preemption, and circular wait.',
      },
      {
        stem: 'In relational databases, which ACID property guarantees that partial effects of a failed transaction are completely rolled back?',
        options: ['Atomicity', 'Isolation', 'Durability', 'Consistency'],
        correct_index: 0,
        correct_indices: [0],
        explanation:
          'Atomicity enforces all-or-nothing execution so an aborted transaction leaves no partial updates in the database.',
      },
      {
        stem: 'Which CPU scheduling algorithm minimizes average waiting time for a fixed set of processes with known burst times arriving at t = 0?',
        options: [
          'Shortest Job First (SJF)',
          'First-Come, First-Served (FCFS)',
          'Round Robin with quantum = 1 ms',
          'Highest Response Ratio Next with random tie-break',
        ],
        correct_index: 0,
        correct_indices: [0],
        explanation:
          'SJF is provably optimal for minimizing average waiting time when all jobs are available simultaneously and burst times are known.',
      },
    ],
  },
  {
    topic: 'Class 10 Board: Science & Mathematics Revision Mock #1',
    exam_category: 'Class 10 Board Exam',
    time_limit_minutes: 15,
    marks_per_question: 1,
    negative_marks: 0,
    source_text:
      'Class 10 Board Exam practice mock covering quadratic equations, trigonometry, chemical reactions, and convex lens optics.',
    questions: [
      {
        stem: 'If sin A = cos A for an acute angle A (0° < A < 90°), what is the value of angle A?',
        options: ['45°', '30°', '60°', '90°'],
        correct_index: 0,
        correct_indices: [0],
        explanation: 'At A = 45°, sin 45° = cos 45° = 1/√2.',
      },
      {
        stem: 'Which gas is evolved when dilute hydrochloric acid reacts with zinc granules?',
        options: ['Hydrogen gas (H₂)', 'Oxygen gas (O₂)', 'Carbon dioxide (CO₂)', 'Nitrogen gas (N₂)'],
        correct_index: 0,
        correct_indices: [0],
        explanation: 'Zn + 2HCl → ZnCl₂ + H₂↑, releasing hydrogen gas.',
      },
    ],
  },
  {
    topic: 'Class 12 Board: Physics & Calculus Mock Paper #1',
    exam_category: 'Class 12 Board Exam',
    time_limit_minutes: 20,
    marks_per_question: 1,
    negative_marks: 0,
    source_text:
      'Class 12 Board Exam practice mock covering differential calculus, wave optics, and electrostatics with no negative marking.',
    questions: [
      {
        stem: 'What is the derivative of sin(x²) with respect to x?',
        options: ['2x cos(x²)', 'cos(x²)', '2 cos(x²)', '-2x cos(x²)'],
        correct_index: 0,
        correct_indices: [0],
        explanation: 'By chain rule, d/dx[sin(x²)] = cos(x²) * 2x.',
      },
      {
        stem: 'Which phenomena confirm the wave nature of light? (Select all that apply)',
        options: [
          'Interference in Young’s double-slit experiment',
          'Diffraction around narrow apertures',
          'Photoelectric threshold frequency',
          'Compton scattering shift',
        ],
        correct_index: 0,
        correct_indices: [0, 1],
        explanation: 'Interference and diffraction are wave superposition phenomena.',
      },
    ],
  },
];

export interface SampleAnnouncementTemplate {
  title: string;
  message: string;
  category: 'Mock Test' | 'Exam Info' | 'Schedule' | 'General';
}

export const SAMPLE_ANNOUNCEMENTS: SampleAnnouncementTemplate[] = [
  {
    title: 'Competitive Exam Mock Series Live (Timed + Negative Marking)',
    message:
      'New timed practice papers for JEE, NEET, GATE, and SSC / Banking are live in Mock Tests. Review each paper’s positive/negative marking scheme before you start—unattempted questions carry 0 penalty.',
    category: 'Exam Info',
  },
  {
    title: 'Exam Day Reminder: Pacing & Timer Auto-Submit',
    message:
      'Keep an eye on the countdown clock during full mock attempts. When time reaches 00:00, answered questions submit automatically so you can practice realistic exam time management.',
    category: 'Schedule',
  },
];
