// Project file name -> scene. A project that isn't listed here shows its cover picture on a slab instead.
import type { Assets, Piece } from '../kit';
import type { Shot } from '../stage';
import * as hero from './hero';
import * as chrysalis from './chrysalis';
import * as magnet from './magnet';
import * as tellme from './tellme';
import * as liftwerx from './liftwerx';
import * as sw1ft from './sw1ft';
import * as bert from './bert';
import * as kernel from './kernel';
import * as screen from './screen';

export interface PieceModule { shot: Shot; build(assets: Assets): Piece }
const pieces: Record<string, PieceModule> = {
  hero, chrysalis, tellme, bert, kernel,
  'magnet-forensics': magnet,
  'liftwerx-vr': liftwerx,
  'sw1ft-shot': sw1ft,
};
export const pieceFor = (id: string): PieceModule => pieces[id] ?? screen;
