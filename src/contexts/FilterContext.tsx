"use client"

import { createContext, useState, use } from "react"

export type FilterTab = "all" | "new" | "in_progress" | "follow_up" | "resolved"
export type SortMode = "urgency" | "time"

// Generic context interface: state, actions
interface FilterState {
  filter: FilterTab
  sort: SortMode
  doctorFilter: string
  intentFilter: string
  showIrrelevant: boolean
}

interface FilterActions {
  setFilter: (v: FilterTab) => void
  setSort: (v: SortMode) => void
  setDoctorFilter: (v: string) => void
  setIntentFilter: (v: string) => void
  setShowIrrelevant: (v: boolean) => void
}

interface FilterContextValue {
  state: FilterState
  actions: FilterActions
}

export const FilterContext = createContext<FilterContextValue | null>(null)

export function FilterProvider({ children }: { children: React.ReactNode }) {
  const [filter, setFilter] = useState<FilterTab>("all")
  const [sort, setSort] = useState<SortMode>("urgency")
  const [doctorFilter, setDoctorFilter] = useState("all")
  const [intentFilter, setIntentFilter] = useState("all")
  const [showIrrelevant, setShowIrrelevant] = useState(false)

  const contextValue: FilterContextValue = {
    state: {
      filter,
      sort,
      doctorFilter,
      intentFilter,
      showIrrelevant,
    },
    actions: {
      setFilter,
      setSort,
      setDoctorFilter,
      setIntentFilter,
      setShowIrrelevant,
    },
  }

  return (
    <FilterContext value={contextValue}>
      {children}
    </FilterContext>
  )
}

// Custom hook for consuming filter context
export function useFilters() {
  const context = use(FilterContext)
  if (!context) {
    throw new Error("useFilters must be used within a FilterProvider")
  }
  return context
}
