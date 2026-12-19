import { ArrowLeft } from 'lucide-react';
import { useEffect } from 'react';
import { MiniBoard, type Diagram } from './MiniBoard';

const small = { cells: 5, target: { row: 4, col: 4 } };

const SECTIONS: { title: string; points: string[]; diagram?: Diagram }[] = [
  {
    title: 'Objective and board',
    points: [
      'Two to four players share an 11 by 11 board. Empty seats simply have no pawn.',
      'The first pawn to reach the golden centre square wins immediately.',
      'Player 1 (green circle) starts top, 2 (red triangle) right, 3 (blue square) bottom, 4 (yellow diamond) left.',
    ],
    diagram: {
      cells: 11, target: { row: 5, col: 5 },
      pawns: [[0, 0, 5], [1, 5, 10], [2, 10, 5], [3, 5, 0]],
      label: 'Starting positions at the middle of each side',
    },
  },
  {
    title: 'Your turn',
    points: [
      'Do exactly one thing: move your pawn, or place a wall.',
      'Turns go clockwise: 1, 2, 3, 4, then 1 again.',
      'You are skipped only if you have no legal move and no legal wall.',
    ],
  },
  {
    title: 'Moving',
    points: ['Step one square up, down, left or right.', 'No diagonal steps, no passing through walls, no sharing a square.'],
    diagram: { ...small, pawns: [[0, 2, 2]], dots: [[1, 2], [2, 1], [2, 3], [3, 2]], label: 'Four possible steps' },
  },
  {
    title: 'Jumping',
    points: ['Next to another pawn? Jump straight over it.', 'You can never jump two pawns in a row.'],
    diagram: { ...small, pawns: [[0, 1, 2], [1, 2, 2]], dots: [[0, 2], [1, 1], [1, 3], [3, 2]], label: 'Straight jump over a pawn' },
  },
  {
    title: 'Diagonal jump',
    points: ['If a wall or the board edge stops the straight jump, step diagonally to either side of that pawn instead.'],
    diagram: {
      ...small, pawns: [[0, 1, 2], [1, 2, 2]], walls: [{ row: 2, col: 2, orientation: 'horizontal' }],
      dots: [[0, 2], [1, 1], [1, 3], [2, 1], [2, 3]], label: 'Wall behind a pawn allows diagonal jumps',
    },
  },
  {
    title: 'Walls',
    points: [
      'You have 10 walls. Each is two squares long, horizontal or vertical.',
      'Drag a wall from the tray onto the board, then press Place wall. You can also tap the wall, then tap the board.',
      'Walls block everyone, including you.',
      'They cannot overlap, cross or stick out of the board.',
      'Path rule: a wall is refused if it would leave any player with no route to the centre.',
    ],
    diagram: {
      ...small, pawns: [[0, 0, 1]],
      walls: [{ row: 0, col: 0, orientation: 'horizontal' }, { row: 2, col: 2, orientation: 'vertical' }],
      label: 'One horizontal and one vertical wall',
    },
  },
];

export function HowToPlay({ onBack }: { onBack: () => void }) {
  useEffect(() => {
    scrollTo(0, 0);
  }, []);

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <button type="button" className="btn-secondary" onClick={onBack}>
        <ArrowLeft size={18} /> Back
      </button>
      <h1 className="my-5 font-display text-4xl font-extrabold">How to play</h1>
      <div className="grid gap-4">
        {SECTIONS.map((section) => (
          <section key={section.title} className={`panel grid items-center gap-4 p-5 ${section.diagram ? 'sm:grid-cols-[1fr_16rem]' : ''}`}>
            <div>
              <h2 className="mb-2 font-display text-2xl font-bold text-gold">{section.title}</h2>
              <ul className="list-disc space-y-1 pl-5 text-mist">
                {section.points.map((point) => <li key={point}>{point}</li>)}
              </ul>
            </div>
            {section.diagram && <MiniBoard {...section.diagram} />}
          </section>
        ))}
      </div>
    </main>
  );
}
