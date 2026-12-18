import { useEffect, useState } from "react";
import SubtopicCard from "../../components/shared/SubtopicCard";
import { useRoleBasedSubtopics } from "../../hooks/useRoleBasedSubtopics";
import { useReportRenderer } from "../../hooks/useReportRenderer";

const PUCSLTestingCategory = () => {
    const { subtopics, selectedSubtopicId } = useRoleBasedSubtopics(["PUCSL Testing"]);
    const [expandedCard, setExpandedCard] = useState<number | null>(null);
    const renderReport = useReportRenderer();

    useEffect(() => {
        if (typeof selectedSubtopicId === "number") {
            setExpandedCard(selectedSubtopicId);
            return;
        }

        const originalReport = subtopics.find((subtopic) =>
            subtopic.name.toLowerCase().replace(/[^a-z0-9]/g, "") === "pucslsolarconnectionreporttest"
        );
        if (originalReport) setExpandedCard(originalReport.id);
    }, [selectedSubtopicId, subtopics]);

    return (
        <div className="flex flex-col gap-4 pt-5">
            {subtopics.map((subtopic) => (
                <SubtopicCard
                    key={subtopic.id}
                    id={subtopic.id}
                    title={subtopic.name}
                    expanded={expandedCard === subtopic.id}
                    onToggle={(id) => setExpandedCard((current) => current === id ? null : id)}
                >
                    {renderReport(subtopic.name, subtopic.repIdNo ?? String(subtopic.id))}
                </SubtopicCard>
            ))}
        </div>
    );
};

export default PUCSLTestingCategory;
