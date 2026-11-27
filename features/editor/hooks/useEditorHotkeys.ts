"use client";

import { useEffect } from "react";
import { useEditorStore } from "@/features/editor/stores/editorStore";

interface HotkeyOptions {
  onSave: () => void;
}

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

/** Global keyboard shortcuts for the editor. */
export function useEditorHotkeys({ onSave }: HotkeyOptions): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const state = useEditorStore.getState();
      if (!state.project) return;
      const typing = isTypingTarget(event.target);

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        onSave();
        return;
      }
      if (typing) return;

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && !event.shiftKey) {
        event.preventDefault();
        state.undo();
        return;
      }
      if (
        ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") ||
        ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "z")
      ) {
        event.preventDefault();
        state.redo();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "d") {
        event.preventDefault();
        if (state.selectedIds.length > 0) state.duplicateObjects(state.selectedIds);
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
        event.preventDefault();
        state.selectAll();
        return;
      }

      switch (event.key) {
        case "Delete":
          if (state.selectedIds.length > 0) {
            event.preventDefault();
            state.removeObjects(state.selectedIds);
          }
          break;
        case "Backspace":
          // While drawing: remove the last segment instead of deleting objects.
          if (state.drawingPoints.length > 0) {
            event.preventDefault();
            state.removeLastDrawingPoint();
          } else if (state.selectedIds.length > 0) {
            event.preventDefault();
            state.removeObjects(state.selectedIds);
          }
          break;
        case "Escape":
          if (state.drawingPoints.length > 0) {
            state.cancelDrawing();
            state.setStatus("دیوارکشی لغو شد");
          } else {
            state.clearSelection();
          }
          break;
        case "Enter":
          if (state.drawingPoints.length >= 2) {
            state.finishDrawing();
          }
          break;
        default:
          switch (event.key.toLowerCase()) {
            case "v":
              state.setTool("select");
              break;
            case "m":
              state.setTool("move");
              break;
            case "r":
              state.setTool("rotate");
              break;
            case "s":
              state.setTool("scale");
              break;
            case "w":
              state.setTool("wall");
              break;
            case "c":
              state.setTool("channel");
              break;
            default:
              break;
          }
          break;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onSave]);
}
