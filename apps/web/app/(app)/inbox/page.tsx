"use client";

import { useState } from "react";
import { CheckCheck, Inbox } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { SummaryLine } from "@/components/shared/SummaryLine";
import { ViewToggle, type ViewToggleOption } from "@/components/shared/ViewToggle";
import { useUnprocessedInboxCount } from "@/hooks/useInbox";
import { InboxCapture } from "@/components/inbox/InboxCapture";
import { InboxList } from "@/components/inbox/InboxList";
import { ProcessModal } from "@/components/inbox/ProcessModal";

type Tab = "captured" | "processed";

const TABS: ViewToggleOption<Tab>[] = [
  { value: "captured", label: "Unprocessed", icon: Inbox },
  { value: "processed", label: "Processed", icon: CheckCheck },
];

export default function InboxPage() {
  const [tab, setTab] = useState<Tab>("captured");
  const { data: waiting } = useUnprocessedInboxCount();

  return (
    <div>
      <PageHeader
        title="Inbox"
        description={
          waiting ? <SummaryLine parts={[{ strong: waiting, text: "waiting to be sorted" }]} /> : "Capture first, organize later."
        }
      />

      <InboxCapture />

      <div className="mb-3 mt-3.5">
        <ViewToggle value={tab} onChange={setTab} options={TABS} phoneLabels="all" />
      </div>

      <InboxList status={tab} />
      <ProcessModal />
    </div>
  );
}
