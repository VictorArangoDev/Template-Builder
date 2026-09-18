// src/stores/useDesignStore.ts

import { create } from 'zustand';
import type { TNode } from '../types';

interface DesignState {
  nodes: any[];
  pages: any[];

  activePage: string | null;
  currentPageId: string | null;

  setCurrentPageId: (pageId: string | null) => void;

  setPages: (pages: any[]) => void;
  setActivePage: (pageId: string) => void;
  addPage: (page: any) => void;
  removePage: (pageId: string) => void;
  selectPage: (pageId: string) => void;
  renamePage: (pageId: string, title: string) => void;

  updateNodePosition: (
    nodeId: string,
    x: number,
    y: number
  ) => void;

  updateNode: (
    nodeId: string,
    updates: Partial<TNode>
  ) => void;

  updateCurrentPageNodes: (
    nodes: TNode[]
  ) => void;

  renameNode:(nodeId: string, name: string) => void;  


}

export const useDesignStore = create<DesignState>((set) => ({
  nodes: [],

  pages: [],

  activePage: null,

  currentPageId: null,

  setCurrentPageId: (pageId) =>
    set({
      currentPageId: pageId,
    }),

  setPages: (pages) =>
    set({
      pages,
    }),

  setActivePage: (pageId) =>
    set({
      activePage: pageId,
    }),

  addPage: (page) =>
    set((state) => ({
      pages: [
        ...state.pages,
        page,
      ],
    })),

  removePage: (pageId) =>
    set((state) => ({
      pages: state.pages.filter(
        (p) => p.id !== pageId
      ),

      activePage:
        state.activePage === pageId
          ? null
          : state.activePage,

      currentPageId:
        state.currentPageId === pageId
          ? null
          : state.currentPageId,
    })),

  selectPage: (pageId) =>
    set({
      currentPageId: pageId,
    }),

  renamePage: (pageId, title) => {
    set((state) => ({
      pages: state.pages.map((page) =>
        page.id === pageId
          ? {
            ...page,
            title,
          }
          : page
      ),
    }));
  },

  updateNodePosition: (nodeId, x, y) => {
    set((state) => ({
      pages: state.pages.map((page) =>
        page.id === state.currentPageId
          ? {
            ...page,

            nodes: page.nodes.map(
              (node: TNode) =>
                node.id === nodeId
                  ? {
                    ...node,
                    x,
                    y,
                  }
                  : node
            ),
          }
          : page
      ),
    }));
  },

  updateNode: (nodeId, updates) => {
    set((state) => {
      const pageId = state.currentPageId;

      if (!pageId) {
        return state;
      }

      return {
        pages: state.pages.map((page) =>
          page.id === pageId
            ? {
                ...page,

                nodes: page.nodes.map((node: TNode) =>
                  node.id === nodeId
                    ? {
                        ...node,
                        ...updates,
                      }
                    : node
                ),
              }
            : page
        ),
      };
    });
  },

  updateCurrentPageNodes: (nodes) => {
    set((state) => {
      const pageId = state.currentPageId;

      if (!pageId) {
        return {
          pages: state.pages,
        };
      }

      return {
        pages: state.pages.map((page) =>
          page.id === pageId
            ? {
              ...page,
              nodes,
            }
            : page
        ),
      };
    });
  },

  renameNode: (nodeId, name) => {
  set((state) => {
    const pageId = state.currentPageId;

    if (!pageId) {
      return state;
    }

    const trimmedName = name.trim();

    if (!trimmedName) {
      return state;
    }

    return {
      pages: state.pages.map((page) =>
        page.id === pageId
          ? {
              ...page,
              nodes: page.nodes.map((node: TNode) =>
                node.id === nodeId
                  ? {
                      ...node,
                      name: trimmedName,
                    }
                  : node
              ),
            }
          : page
      ),
    };
  });
},

}));