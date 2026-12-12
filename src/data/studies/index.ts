import caroKann from './caro-kann-repertoire.pgn?raw';
import openingTraps from './opening-traps-guided.pgn?raw';
import slav from './slav-repertoire.pgn?raw';

export interface BundledStudy {
  readonly id: string;
  readonly title: string;
  readonly pgn: string;
}

export const bundledStudies: readonly BundledStudy[] = [
  { id: 'caro', title: 'Caro-Kann', pgn: caroKann },
  { id: 'slav', title: 'Slav', pgn: slav },
  { id: 'traps', title: 'Opening Traps', pgn: openingTraps },
];
