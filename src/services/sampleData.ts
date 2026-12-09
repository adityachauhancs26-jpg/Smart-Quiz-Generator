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
