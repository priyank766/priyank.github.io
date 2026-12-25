import type { FieldId } from './palettes';

export type ProjectId = Exclude<FieldId, 'opening' | 'work' | 'ending' | 'finale'>;
export type SceneId = ProjectId;
export type GroupId = 'projects' | 'open-source';

export interface Link { label: string; href: string }

export interface Project {
  id: ProjectId;
  /** Lines used when the title has to wrap. */
  title: string[];
  group: GroupId;
  short: string;
  line: string;
  text: string;
  /** At most two results, each a figure and what it means. */
  facts: { figure: string; means: string }[];
  built: string;
  links: Link[];
  /** What the visual shows, for people who can't see it. */
  scene: string;
}

export const projects: Project[] = [
  {
    id: 'anchor',
    title: ['Anchor'],
    group: 'projects',
    short: 'One memory for all your coding agents',
    line: 'One memory for all your coding agents.',
    text: 'Every new session used to ask me the same questions about my project. Anchor remembers the answers, so whichever agent I open next already knows them.',
    facts: [
      { figure: '44×', means: 'less to read than pasting old chats' },
      { figure: '43 of 43', means: 'key facts still there' },
    ],
    built: 'TypeScript, MCP, SQLite',
    links: [
      { label: 'Visit anchormem.me', href: 'https://anchormem.me/' },
      { label: 'Code', href: 'https://github.com/priyank766/anchor' },
    ],
    scene: 'Claude Code learns how to run the tests. Anchor keeps that one line, and Cursor and Codex already know it when they open.',
  },
  {
    id: 'software-factory',
    title: ['Software', 'Factory'],
    group: 'projects',
    short: 'Turns a starting point into working software',
    line: 'Give it whatever you have. Get back working software.',
    text: 'Requirements, test data, notes or a product that’s already live: 15 AI agents turn it into a tested, working product. Nothing moves on until it passes a check.',
    facts: [
      { figure: '10', means: 'working builds shown to clients' },
      { figure: '93 to 58 min', means: 'from brief to approved plan, on a test brief' },
    ],
    built: 'Claude Code, Python, Next.js, PostgreSQL',
    links: [],
    scene: 'An old system, a data file, requirements and an office message become one dispatch board for a repair company.',
  },
  {
    id: 'rlm',
    title: ['RLM'],
    group: 'projects',
    short: 'A small model for very long documents',
    line: 'A small model that handles documents too long for it.',
    text: 'It never reads the whole document. It writes code to search it, then opens only the parts that matter. I built it from a research paper and ran it on my laptop.',
    facts: [
      { figure: '67% vs 33%', means: 'right answers on very long documents, in a small test' },
      { figure: '1 min vs 15 s', means: 'slower, so only worth it when they’re long' },
    ],
    built: 'Python, Ollama, Qwen',
    links: [
      { label: 'Read the write-up', href: 'https://priyank766.github.io/RLM/' },
      { label: 'Code', href: 'https://github.com/priyank766/RLM' },
    ],
    scene: 'A very long document where only three lines are opened. Together they answer the question.',
  },
  {
    id: 'hermes-bio',
    title: ['Hermes-BIO'],
    group: 'projects',
    short: 'Finds existing drugs that might help',
    line: 'Ask about a disease. Get existing drugs that might help.',
    text: 'It finds the protein to aim at, gets its 3D shape, and looks for approved drugs that fit. You ask in plain words, and it runs the scientific tools for you.',
    facts: [
      { figure: '6 of 6', means: 'recognised proteins picked, in a small test' },
      { figure: '38 s', means: 'or so for each disease' },
    ],
    built: 'Python, Gemini, LangGraph, FastAPI',
    links: [{ label: 'Code', href: 'https://github.com/priyank766/Hermes-BIO' }],
    scene: 'A 3D ribbon model of a protein. The drug imatinib slides into the pocket it fits.',
  },
  {
    id: 'review-suite',
    title: ['Review', 'Suite'],
    group: 'projects',
    short: 'Code reviews without the noise',
    line: 'Code reviews that only say what matters.',
    text: 'Eight skills that teach a coding agent to review like a careful person. It reads the whole change, scores every problem, and drops the weak ones.',
    facts: [
      { figure: '5 at most', means: 'comments, however big the change' },
      { figure: '8 kinds', means: 'of review, from security to docs' },
    ],
    built: '',
    links: [
      { label: 'Visit the site', href: 'https://priyank766.github.io/OpenSource-SKILL/' },
      { label: 'Code', href: 'https://github.com/priyank766/OpenSource-SKILL' },
    ],
    scene: 'Twelve comments on a small code change. The weak ones drop away and the three that matter stay.',
  },
  {
    id: 'cadai',
    title: ['CADai'],
    group: 'projects',
    short: '3D design by typing what you want',
    line: 'Type what you want, and the 3D model changes.',
    text: 'Most AI tools answer with paragraphs. This one does the work: every command changes the model, and any step can be undone.',
    facts: [],
    built: 'Google ADK, Gemini, FastAPI, React, Three.js',
    links: [{ label: 'Code', href: 'https://github.com/priyank766/CADai' }],
    scene: 'Three typed commands build a small phone stand: two blocks, then a slot and a cable hole.',
  },
  {
    id: 'kubeflow',
    title: ['Kubeflow', 'MCP Server'],
    group: 'open-source',
    short: 'Code reviewer',
    line: 'I review the code that lets AI agents run machine learning jobs.',
    text: 'Kubeflow is an open source toolkit for training AI models. I check changes for security, reliability and missing tests, and I build features for it.',
    facts: [],
    built: '',
    links: [{ label: 'View the repository', href: 'https://github.com/kubeflow/mcp-server' }],
    scene: 'A request to stop a training job should pass five steps. In review I point out that one path skips two of them, and it gets fixed.',
  },
];

export const groups: { id: GroupId; title: string }[] = [
  { id: 'projects', title: 'Projects' },
  { id: 'open-source', title: 'Open source' },
];
