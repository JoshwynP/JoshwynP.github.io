// Stop name -> scene. A stop that isn't listed here shows its cover picture on a slab instead.
import type { Lettering } from '../../lib/lettering';
import type { Assets, Piece } from '../kit';
import type { Shot } from '../stage';
import * as awards from './awards';
import * as bert from './bert';
import * as chrysalis from './chrysalis';
import * as classes from './classes';
import * as clearcourse from './clearcourse';
import * as contents from './contents';
import * as cooperators from './cooperators';
import * as dematic from './dematic';
import * as fork from './fork';
import * as geotab from './geotab';
import * as graduation from './graduation';
import * as hero from './hero';
import * as kernel from './kernel';
import * as liftwerx from './liftwerx';
import * as magnet from './magnet';
import * as next from './next';
import * as screen from './screen';
import * as sw1ft from './sw1ft';
import * as tellme from './tellme';
import * as tennis from './tennis';
import * as waterloo from './waterloo';
import * as waturbine from './waturbine';

export interface PieceModule { shot: Shot; build(assets: Assets, letters: Record<string, Lettering>): Piece }
const pieces: Record<string, PieceModule> = {
  // Home
  hero, fork,
  // Jobs
  jobs: contents, dematic, cooperators, 'liftwerx-vr': liftwerx, geotab, 'magnet-forensics': magnet, next,
  // Projects
  projects: contents, 'sw1ft-shot': sw1ft, kernel, bert, tellme, clearcourse, chrysalis,
  // School
  school: contents, waterloo, classes, tennis, waturbine, awards, graduation,
};
export const pieceFor = (id: string): PieceModule => pieces[id] ?? screen;
