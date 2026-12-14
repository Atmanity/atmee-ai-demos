export interface SlipView { id: string; mine: boolean; text: string; at: number }
/** Everything one person may know. */
export interface View {
  me: string;
  friend: string;
  draft: { id: string; text: string } | null;
  paused: boolean;
  slips: SlipView[];
}
