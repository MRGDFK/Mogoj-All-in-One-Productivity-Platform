"use client";

import { Inbox } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useInboxItems } from "@/hooks/useInbox";
import { EmptyState } from "@/components/shared/EmptyState";
import { Loader } from "@/components/shared/Loader";
import { InboxItemRow } from "@/components/inbox/InboxItemRow";

export function InboxList({ status }: { status?: "captured" | "processed" }) {
  const { data: items, isLoading } = useInboxItems(status ? { status } : {});

  if (isLoading) return <Loader label="Loading inbox…" />;

  if (!items || items.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        title={status === "processed" ? "Nothing processed yet" : "Inbox zero"}
        description={
          status === "processed"
            ? "Items you turn into tasks, projects, or resources are listed here."
            : "Capture anything above, then turn it into a task, project, or resource later."
        }
      />
    );
  }

  return (
    <ul className="glass row-lines @container overflow-x-clip rounded-xl p-1.5 sm:p-2">
      {/* Items stagger in on load; captured/processed items animate in and out */}
      <AnimatePresence>
        {items.map((item, i) => (
          <InboxItemRow key={item.id} item={item} index={i} />
        ))}
      </AnimatePresence>
    </ul>
  );
}
