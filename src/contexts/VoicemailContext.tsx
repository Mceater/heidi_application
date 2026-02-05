"use client"

import { createContext, useState, useEffect, useCallback, use } from "react"
import { useDebouncedPersist } from "@/hooks/use-debounced-persist"
import type { Voicemail, Status, ActionItem } from "@/types/voicemail"

type VoicemailPatch = Partial<
  Pick<Voicemail, "status" | "assignedDoctor" | "nurseNote" | "actionItems">
>

// Generic context interface: state, actions, meta
interface VoicemailState {
  voicemails: Voicemail[]
  selectedId: string | null
  isLoading: boolean
  error: string | null
  recentlyUploadedId: string | null
}

interface VoicemailActions {
  selectVoicemail: (id: string) => void
  updateStatus: (id: string, status: Status) => void
  assignDoctor: (id: string, doctor: string) => void
  updateNote: (id: string, note: string) => void
  toggleActionItem: (id: string, actionItems: ActionItem[]) => void
  addVoicemail: (voicemail: Voicemail) => void
}

interface VoicemailMeta {
  tabCounts: Record<string, number>
  irrelevantCount: number
}

interface VoicemailContextValue {
  state: VoicemailState
  actions: VoicemailActions
  meta: VoicemailMeta
}

export const VoicemailContext = createContext<VoicemailContextValue | null>(null)

export function VoicemailProvider({ children }: { children: React.ReactNode }) {
  const [voicemails, setVoicemails] = useState<Voicemail[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [recentlyUploadedId, setRecentlyUploadedId] = useState<string | null>(null)

  // Debounced persist for action items (rapid clicks)
  const { debouncedPersist, cleanup } = useDebouncedPersist(300)

  useEffect(() => {
    return cleanup
  }, [cleanup])

  // Load voicemails on mount
  useEffect(() => {
    let isActive = true
    const loadVoicemails = async () => {
      setIsLoading(true)
      setError(null)
      try {
        const response = await fetch("/api/voicemails")
        if (!response.ok) {
          throw new Error("Failed to fetch voicemails.")
        }
        const data = await response.json()
        if (!isActive) return
        setVoicemails(data.voicemails ?? [])
        setSelectedId((prev) => prev ?? data.voicemails?.[0]?.id ?? null)
      } catch (err) {
        if (isActive) {
          setError("Unable to load voicemails.")
        }
        console.error(err)
      } finally {
        if (isActive) {
          setIsLoading(false)
        }
      }
    }

    loadVoicemails()
    return () => {
      isActive = false
    }
  }, [])

  // Auto-select first voicemail if none selected
  useEffect(() => {
    if (!selectedId && voicemails.length > 0) {
      setSelectedId(voicemails[0].id)
    }
  }, [selectedId, voicemails])

  const persistPatch = useCallback(
    async (id: string, patch: VoicemailPatch) => {
      try {
        const response = await fetch(`/api/voicemails/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        })
        if (!response.ok) {
          throw new Error("Failed to update voicemail.")
        }
        const data = await response.json()
        setVoicemails((prev) =>
          prev.map((v) => (v.id === id ? data.voicemail : v))
        )
        setError(null)
      } catch (err) {
        setError("Failed to save voicemail changes.")
        console.error(err)
      }
    },
    []
  )

  const applyPatch = useCallback(
    (id: string, patch: VoicemailPatch) => {
      setVoicemails((prev) =>
        prev.map((v) => (v.id === id ? { ...v, ...patch } : v))
      )
      void persistPatch(id, patch)
    },
    [persistPatch]
  )

  // Actions
  const selectVoicemail = useCallback((id: string) => {
    setSelectedId(id)
  }, [])

  const updateStatus = useCallback(
    (id: string, status: Status) => {
      applyPatch(id, { status })
    },
    [applyPatch]
  )

  const assignDoctor = useCallback(
    (id: string, doctor: string) => {
      applyPatch(id, { assignedDoctor: doctor })
    },
    [applyPatch]
  )

  const updateNote = useCallback(
    (id: string, note: string) => {
      applyPatch(id, { nurseNote: note })
    },
    [applyPatch]
  )

  const toggleActionItem = useCallback(
    (id: string, actionItems: ActionItem[]) => {
      // Optimistic update immediately
      setVoicemails((prev) =>
        prev.map((v) => (v.id === id ? { ...v, actionItems } : v))
      )
      // Debounced persist to avoid rapid API calls
      debouncedPersist(
        id,
        { actionItems },
        (voicemail) => {
          setVoicemails((prev) =>
            prev.map((v) => (v.id === id ? (voicemail as Voicemail) : v))
          )
          setError(null)
        },
        (err) => {
          setError("Failed to save action item changes.")
          console.error(err)
        }
      )
    },
    [debouncedPersist]
  )

  const addVoicemail = useCallback((voicemail: Voicemail) => {
    const newId = voicemail.id
    setVoicemails((prev) => [voicemail, ...prev])
    setSelectedId(newId)
    setRecentlyUploadedId(newId)
    // Clear the "just uploaded" indicator after 30 seconds
    setTimeout(() => {
      setRecentlyUploadedId((current) => (current === newId ? null : current))
    }, 30000)
  }, [])

  // Derived meta values
  const tabCounts = voicemails.reduce(
    (acc, v) => {
      acc.all++
      acc[v.status as keyof typeof acc]++
      return acc
    },
    { all: 0, new: 0, in_progress: 0, follow_up: 0, resolved: 0 } as Record<string, number>
  )

  const irrelevantCount = voicemails.filter((v) => v.isRelevant === false).length

  const contextValue: VoicemailContextValue = {
    state: {
      voicemails,
      selectedId,
      isLoading,
      error,
      recentlyUploadedId,
    },
    actions: {
      selectVoicemail,
      updateStatus,
      assignDoctor,
      updateNote,
      toggleActionItem,
      addVoicemail,
    },
    meta: {
      tabCounts,
      irrelevantCount,
    },
  }

  return (
    <VoicemailContext value={contextValue}>
      {children}
    </VoicemailContext>
  )
}

// Custom hook for consuming voicemail context
export function useVoicemails() {
  const context = use(VoicemailContext)
  if (!context) {
    throw new Error("useVoicemails must be used within a VoicemailProvider")
  }
  return context
}

// Convenience hook to get the selected voicemail
export function useSelectedVoicemail() {
  const { state } = useVoicemails()
  return state.voicemails.find((v) => v.id === state.selectedId) ?? null
}
