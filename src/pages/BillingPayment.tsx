import { useState, useEffect } from "react";
import { useRoleBasedSubtopics } from "../hooks/useRoleBasedSubtopics";
import { Outlet } from "react-router-dom";
import SubtopicCard from "../components/shared/SubtopicCard";
import { useReportRenderer } from "../hooks/useReportRenderer";
import { matchesReportName } from "../utils/reportNameMatch";

const writeOffRecordsCard = { id: -1, name: "Write Off Records" };

const BillingPayment = () => {
  const { subtopics, selectedSubtopicId } = useRoleBasedSubtopics(["Customer Details"]);
  const [expandedCard, setExpandedCard] = useState<number | null>(null);
  const renderReport = useReportRenderer();

  const displaySubtopics = [...subtopics];
  if (!displaySubtopics.some((s) => s.name.toLowerCase().includes("standing order"))) {
    displaySubtopics.push({
      id: 9999,
      name: "Standing Order",
    });
  }
  if (!displaySubtopics.some((s) => s.name.toLowerCase().includes("bill sms inquiry"))) {
    displaySubtopics.push({
      id: 9998,
      name: "Bill SMS Inquiry – Messages & Notices",
    });
  }
  if (!displaySubtopics.some((s) => matchesReportName(s.name, writeOffRecordsCard.name))) {
    displaySubtopics.push(writeOffRecordsCard);
  }

  useEffect(() => {
    if (typeof selectedSubtopicId === "number") {
      setExpandedCard(selectedSubtopicId);
    }
  }, [selectedSubtopicId]);

  const toggleCard = (id: number) => {
    if (expandedCard === id) {
      setExpandedCard(null);
    } else {
      setExpandedCard(id);
    }
  };

  return (
    <div className="flex flex-col gap-4 pt-5">
      {displaySubtopics.map((subtopic) => (
        <SubtopicCard
          key={subtopic.id}
          id={subtopic.id}
          title={subtopic.name}
          expanded={expandedCard === subtopic.id}
          onToggle={toggleCard}
        >
          {renderReport(subtopic.name, subtopic.repIdNo ?? String(subtopic.id))}
        </SubtopicCard>
      ))}
      <Outlet />
    </div>
  );
};

export default BillingPayment;


