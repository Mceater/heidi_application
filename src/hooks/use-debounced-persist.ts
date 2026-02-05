"use client";

import { useRef, useCallback } from "react";
import type { ActionItem } from "@/types/voicemail";

type VoicemailPatch = {
  status?: string;
  assignedDoctor?: string | null;
  nurseNote?: string | null;
  actionItems?: ActionItem[];
};

export function useDebouncedPersist(delay: number = 300) {
  const pendingPatches = useRef<Map<string, VoicemailPatch>>(new Map());
  const timeoutRefs = useRef<Map<string, NodeJS.Timeout>>(new Map());
  const abortControllers = useRef<Map<string, AbortController>>(new Map());

  const persist = useCallback(
    async (
      id: string,
      patch: VoicemailPatch,
      onSuccess: (voicemail: unknown) => void,
      onError: (error: Error) => void
    ) => {
      // Cancel any in-flight request for this ID
      const existingController = abortControllers.current.get(id);
      if (existingController) {
        existingController.abort();
      }

      // Create new abort controller
      const controller = new AbortController();
      abortControllers.current.set(id, controller);

      try {
        const response = await fetch(`/api/voicemails/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Failed to update voicemail.");
        }

        const data = await response.json();
        onSuccess(data.voicemail);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          onError(err as Error);
        }
      } finally {
        abortControllers.current.delete(id);
      }
    },
    []
  );

  const debouncedPersist = useCallback(
    (
      id: string,
      patch: VoicemailPatch,
      onSuccess: (voicemail: unknown) => void,
      onError: (error: Error) => void
    ) => {
      // Merge with any pending patch for this ID
      const existingPatch = pendingPatches.current.get(id) || {};
      const mergedPatch = { ...existingPatch, ...patch };
      pendingPatches.current.set(id, mergedPatch);

      // Clear existing timeout
      const existingTimeout = timeoutRefs.current.get(id);
      if (existingTimeout) {
        clearTimeout(existingTimeout);
      }

      // Set new debounced timeout
      const timeout = setTimeout(() => {
        const finalPatch = pendingPatches.current.get(id);
        pendingPatches.current.delete(id);
        timeoutRefs.current.delete(id);

        if (finalPatch) {
          persist(id, finalPatch, onSuccess, onError);
        }
      }, delay);

      timeoutRefs.current.set(id, timeout);
    },
    [delay, persist]
  );

  // Cleanup function for unmount
  const cleanup = useCallback(() => {
    timeoutRefs.current.forEach((timeout) => clearTimeout(timeout));
    abortControllers.current.forEach((controller) => controller.abort());
    timeoutRefs.current.clear();
    abortControllers.current.clear();
    pendingPatches.current.clear();
  }, []);

  return { debouncedPersist, cleanup };
}
