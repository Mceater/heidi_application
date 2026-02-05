"use client"

import { useState } from "react";
import type { Voicemail } from "@/types/voicemail";
import { DOCTORS } from "@/types/voicemail";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

interface ForwardToDoctorProps {
  voicemail: Voicemail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onForward: (id: string, doctor: string) => void;
}

export function ForwardToDoctor({ voicemail, open, onOpenChange, onForward }: ForwardToDoctorProps) {
  const [selectedDoctor, setSelectedDoctor] = useState(voicemail.assignedDoctor ?? "");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Forward to Doctor</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {voicemail.assignedDoctor && (
            <p className="text-sm text-muted-foreground">
              Currently assigned to <span className="font-medium text-foreground">{voicemail.assignedDoctor}</span>
            </p>
          )}
          <div className="space-y-2">
            <Label htmlFor="doctor-select">Assign to</Label>
            <Select value={selectedDoctor} onValueChange={setSelectedDoctor}>
              <SelectTrigger id="doctor-select">
                <SelectValue placeholder="Select doctor..." />
              </SelectTrigger>
              <SelectContent>
                {DOCTORS.map((doc) => (
                  <SelectItem key={doc} value={doc}>{doc}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="forward-note">Note for doctor (optional)</Label>
            <Textarea
              id="forward-note"
              placeholder="Add context for the doctor..."
              className="min-h-[80px] text-sm"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={!selectedDoctor}
            onClick={() => {
              onForward(voicemail.id, selectedDoctor);
              onOpenChange(false);
            }}
          >
            Forward
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
