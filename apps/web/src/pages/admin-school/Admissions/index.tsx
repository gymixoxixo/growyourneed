import type React from "react";
import { useLocation } from "react-router-dom";
import Applications from "./Applications";
import Documents from "./Documents";
import Enrollment from "./Enrollment";
import EnrollmentFunnel from "./EnrollmentFunnel";
import Hub from "./Hub";
import Inquiries from "./Inquiries";

/* Hub wrappers for each group */
const PipelineHub = () => <Hub group="pipeline" />;
const ProcessHub = () => <Hub group="process" />;
const EnrollHub = () => <Hub group="enroll" />;

const componentMap: Record<string, React.ComponentType> = {
  /* Hub landing pages (header tabs) */
  pipeline: PipelineHub,
  process: ProcessHub,
  enroll: EnrollHub,

  /* Individual sub-pages (navigated from hub cards) */
  inquiries: Inquiries,
  applicants: Applications,
  guardians: Applications,
  stages: Applications,
  interviews: Applications,
  documents: Documents,
  decisions: Applications,
  enrollment: Enrollment,
  seats: Enrollment,
  "enrollment-funnel": EnrollmentFunnel,
};

export default function Admissions() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[1] || "pipeline";
  const Component = componentMap[slug] || componentMap.pipeline;
  return <Component />;
}
