"use client"

import { VoicemailProvider, useVoicemails, useSelectedVoicemail } from "@/contexts/VoicemailContext"
import { FilterProvider } from "@/contexts/FilterContext"
import { StatsBar } from "@/components/StatsBar"
import { VoicemailDetail } from "@/components/VoicemailDetail"
import { AppSidebar } from "@/components/app-sidebar"
import { AudioUploadDialog } from "@/components/AudioUploadDialog"
import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import type { Voicemail } from "@/types/voicemail"

// Inner component that consumes contexts
function DashboardContent() {
  const { state, actions } = useVoicemails()
  const selected = useSelectedVoicemail()

  const handleUploadComplete = (result: { voicemail?: Voicemail }) => {
    if (result.voicemail) {
      actions.addVoicemail(result.voicemail)
    }
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "420px",
        } as React.CSSProperties
      }
    >
      <AppSidebar />
      <SidebarInset>
        <header className="bg-background sticky top-0 flex shrink-0 items-center gap-2 border-b px-4 py-3">
          <SidebarTrigger className="-ml-1" />
          <Separator
            orientation="vertical"
            className="mr-2 data-[orientation=vertical]:h-4"
          />
          <StatsBar voicemails={state.voicemails} />
          <div className="ml-auto">
            <AudioUploadDialog onUploadComplete={handleUploadComplete} />
          </div>
        </header>
        <div className="flex-1 overflow-y-auto">
          {selected ? (
            <VoicemailDetail
              key={selected.id}
              voicemail={selected}
              onStatusChange={actions.updateStatus}
              onAssignDoctor={actions.assignDoctor}
              onNoteChange={actions.updateNote}
              onActionItemToggle={actions.toggleActionItem}
            />
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              Select a voicemail to view details
            </div>
          )}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

// Main component wraps everything in providers
export function VoicemailDashboard() {
  return (
    <VoicemailProvider>
      <FilterProvider>
        <DashboardContent />
      </FilterProvider>
    </VoicemailProvider>
  )
}
