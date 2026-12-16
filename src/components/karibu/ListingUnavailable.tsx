import { BTN_PRIMARY, Button, Masthead } from "./kit";

type Listing = "events" | "blog";

export function ListingUnavailable({ listing }: { listing: Listing }) {
  const isEvents = listing === "events";
  return (
    <Masthead
      title={isEvents ? "Events" : "Blog"}
      lead={isEvents ? "We couldn’t load the event calendar. Please try again." : "We couldn’t load the posts. Please try again."}
    >
      <div className="mt-6 flex flex-wrap gap-3">
        {/* A fresh document request retries a failed read even on the current URL. */}
        <a href={`/${listing}`} className={BTN_PRIMARY}>Try again</a>
        {isEvents ? (
          <Button href="/join" variant="outline">Get community updates</Button>
        ) : (
          <Button href="/resources" variant="outline">Browse resources</Button>
        )}
      </div>
    </Masthead>
  );
}
