import { create } from 'zustand';
import type { HexCoord } from '@ball/engine';

interface DragState {
  unitId: string;
  startHex: HexCoord | null;
}

interface BoardStore {
  selectedUnitId: string | null;
  hoveredTile: HexCoord | null;
  dragState: DragState | null;
  actionMode: 'none' | 'place' | 'move' | 'sell';
  selectUnit: (id: string | null) => void;
  setHoveredTile: (hex: HexCoord | null) => void;
  setDragState: (ds: DragState | null) => void;
  setActionMode: (mode: 'none' | 'place' | 'move' | 'sell') => void;
}

export const useBoardStore = create<BoardStore>((set) => ({
  selectedUnitId: null,
  hoveredTile: null,
  dragState: null,
  actionMode: 'none',
  selectUnit: (id) => set({ selectedUnitId: id }),
  setHoveredTile: (hex) => set({ hoveredTile: hex }),
  setDragState: (ds) => set({ dragState: ds }),
  setActionMode: (mode) => set({ actionMode: mode }),
}));
