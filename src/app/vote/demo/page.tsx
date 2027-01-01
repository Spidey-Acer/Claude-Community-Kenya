import { voteEmail } from "@/lib/email";
import { Demo } from "./Demo";
/* Temporary: made-up data for looking at the screens. Removed before review. */
export default function Page() {
  const mails = [[true, false], [false, true], [false, false]].map(([hasProof, answered]) =>
    voteEmail({ kind: "nudge", to: "a@example.com", eventName: "Season Finale", mark: "2027", voteUrl: "https://example.com/vote", entriesClose: "on Saturday 2 January at 8 PM", voteCloses: "on Sunday 3 January at 8 PM", hasProof, answered }).html);
  return <Demo mails={mails} />;
}
