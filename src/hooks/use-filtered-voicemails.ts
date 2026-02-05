"use client"

import { useMemo } from "react"
import { useVoicemails } from "@/contexts/VoicemailContext"
import { useFilters } from "@/contexts/FilterContext"
import { urgencyOrder } from "@/components/VoicemailListItem"

export function useFilteredVoicemails() {
  const { state: { voicemails } } = useVoicemails()
  const { state: filterState } = useFilters()

  const { filter, doctorFilter, intentFilter, sort, showIrrelevant } = filterState

  return useMemo(() => {
    let list = voicemails

    // Filter irrelevant unless explicitly shown
    if (!showIrrelevant) {
      list = list.filter((v) => v.isRelevant !== false)
    }

    if (filter !== "all") {
      list = list.filter((v) => v.status === filter)
    }
    if (doctorFilter !== "all") {
      list = list.filter((v) => v.assignedDoctor === doctorFilter)
    }
    if (intentFilter !== "all") {
      list = list.filter((v) => v.intent === intentFilter)
    }

    // Use toSorted() for immutability (React 19 / ES2023)
    if (sort === "urgency") {
      return list.toSorted(
        (a, b) => urgencyOrder[a.urgency] - urgencyOrder[b.urgency]
      )
    }
    return list.toSorted(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
  }, [voicemails, filter, doctorFilter, intentFilter, sort, showIrrelevant])
}
