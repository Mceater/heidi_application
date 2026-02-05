"use client"

import * as React from "react"
import {
  Inbox,
  Zap,
  Clock,
  Flag,
  CheckCircle,
  Phone,
  ArrowUpDown,
  Stethoscope,
  Tag,
  EyeOff,
} from "lucide-react"

import type { Intent } from "@/types/voicemail"
import { DOCTORS, INTENT_LABELS } from "@/types/voicemail"
import { useVoicemails } from "@/contexts/VoicemailContext"
import { useFilters, type FilterTab, type SortMode } from "@/contexts/FilterContext"
import { useFilteredVoicemails } from "@/hooks/use-filtered-voicemails"
import { VoicemailListItem } from "@/components/VoicemailListItem"
import { FilterSelect } from "@/components/FilterSelect"
import { Switch } from "@/components/ui/switch"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"

const NAV_ITEMS: {
  title: string
  value: FilterTab
  icon: React.ElementType
}[] = [
  { title: "All", value: "all", icon: Inbox },
  { title: "New", value: "new", icon: Zap },
  { title: "Active", value: "in_progress", icon: Clock },
  { title: "Follow Up", value: "follow_up", icon: Flag },
  { title: "Resolved", value: "resolved", icon: CheckCircle },
]

// Sort options for FilterSelect
const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: "urgency", label: "Priority" },
  { value: "time", label: "Date — Newest" },
]

// Doctor options for FilterSelect
const DOCTOR_OPTIONS = [
  { value: "all", label: "All Doctors" },
  ...DOCTORS.map((doc) => ({ value: doc, label: doc })),
]

// Intent options for FilterSelect
const INTENT_OPTIONS = [
  { value: "all", label: "All Categories" },
  ...(Object.entries(INTENT_LABELS) as [Intent, string][]).map(([key, label]) => ({
    value: key,
    label,
  })),
]

export function AppSidebar(props: React.ComponentProps<typeof Sidebar>) {
  const { setOpen } = useSidebar()

  // Consume contexts instead of receiving props
  const { state: voicemailState, actions: voicemailActions, meta } = useVoicemails()
  const { state: filterState, actions: filterActions } = useFilters()
  const filtered = useFilteredVoicemails()

  const { selectedId, isLoading, error, recentlyUploadedId } = voicemailState
  const { selectVoicemail } = voicemailActions
  const { tabCounts, irrelevantCount } = meta

  const { filter, sort, doctorFilter, intentFilter, showIrrelevant } = filterState
  const { setFilter, setSort, setDoctorFilter, setIntentFilter, setShowIrrelevant } = filterActions

  return (
    <Sidebar
      collapsible="icon"
      className="overflow-hidden *:data-[sidebar=sidebar]:flex-row"
      {...props}
    >
      {/* Icon rail sidebar */}
      <Sidebar
        collapsible="none"
        className="w-[calc(var(--sidebar-width-icon)+1px)]! border-r"
      >
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" asChild className="md:h-8 md:p-0">
                <a href="#">
                  <div className="bg-sidebar-primary text-sidebar-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg">
                    <Phone className="size-4" />
                  </div>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">Harbour to Sunset</span>
                    <span className="truncate text-xs">GP Practice</span>
                  </div>
                </a>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent className="px-1.5 md:px-0">
              <SidebarMenu>
                {NAV_ITEMS.map((item) => (
                  <SidebarMenuItem key={item.value}>
                    <SidebarMenuButton
                      tooltip={{
                        children: `${item.title} (${tabCounts[item.value] ?? 0})`,
                        hidden: false,
                      }}
                      onClick={() => {
                        setFilter(item.value)
                        setOpen(true)
                      }}
                      isActive={filter === item.value}
                      className="px-2.5 md:px-2"
                    >
                      <item.icon className="!size-4" />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>

      {/* Content sidebar — voicemail list */}
      <Sidebar collapsible="none" className="hidden flex-1 md:flex">
        <SidebarHeader className="gap-3 border-b p-4">
          <div className="text-foreground text-base font-medium">
            {NAV_ITEMS.find((n) => n.value === filter)?.title} Voicemails
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              value={sort}
              onValueChange={setSort}
              icon={ArrowUpDown}
              options={SORT_OPTIONS}
              className="h-7 text-xs flex-1 min-w-[120px]"
            />
            <FilterSelect
              value={doctorFilter}
              onValueChange={setDoctorFilter}
              icon={Stethoscope}
              options={DOCTOR_OPTIONS}
            />
            <FilterSelect
              value={intentFilter}
              onValueChange={setIntentFilter}
              icon={Tag}
              options={INTENT_OPTIONS}
            />
          </div>
          {/* Relevance filter toggle - only show if there are irrelevant items */}
          {irrelevantCount > 0 && (
            <div className="flex items-center justify-between pt-2 border-t">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <EyeOff className="h-3 w-3" />
                <span>Hidden calls ({irrelevantCount})</span>
              </div>
              <Switch
                checked={showIrrelevant}
                onCheckedChange={setShowIrrelevant}
                className="scale-75"
              />
            </div>
          )}
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup className="px-0">
            <SidebarGroupContent>
              {error && (
                <div className="px-4 py-2 text-xs text-red-700 bg-red-50 border-b border-red-200">
                  {error}
                </div>
              )}
              {isLoading ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  Loading voicemails...
                </div>
              ) : (
                <>
                  {filtered.map((v) => (
                    <VoicemailListItem
                      key={v.id}
                      voicemail={v}
                      selected={v.id === selectedId}
                      onClick={() => selectVoicemail(v.id)}
                      isJustUploaded={v.id === recentlyUploadedId}
                    />
                  ))}
                  {filtered.length === 0 && (
                    <div className="p-8 text-center text-sm text-muted-foreground">
                      No voicemails in this category.
                    </div>
                  )}
                </>
              )}
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
    </Sidebar>
  )
}
