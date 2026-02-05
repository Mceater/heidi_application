export interface Transcription {
  id: string;
  text: string;
  model: string;
  createdAt: string;
  language?: string;
  prompt?: string;
  fileName?: string;
  mimeType?: string;
  size?: number;
}
