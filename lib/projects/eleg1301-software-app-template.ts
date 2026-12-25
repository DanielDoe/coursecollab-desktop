import type { ProjectResponseField, ProjectTemplateSection } from "@/lib/projects/project-template-types"
import { DEFAULT_SECTION_CONFIG } from "@/lib/projects/project-template-types"
import type { ProjectRubric } from "@/lib/projects/project-grading-types"

type SectionDraft = {
  title: string
  points: number
  instructions: string
  focus: string
  fields: ProjectResponseField[]
}

const SECTIONS: SectionDraft[] = [
  {
    title: "Application Overview",
    points: 5,
    instructions:
      "Start with the cover information: course, semester, instructor, and every group member. Then introduce the application. State the application name; whether it is Web, Desktop, Mobile, Console, or another kind of application; the programming language(s); and the development environment or tools. In one concise paragraph, explain what the application does, who it is for, and what problem it addresses. List the primary project objectives and the major outcomes the team intended to achieve. Identify what was actually completed and submitted (source code, executable, deployed site, mobile app, documentation, demonstration, supporting files). Clearly distinguish completed deliverables from planned work.",
    focus:
      "A complete cover (course, semester, instructor, and members), a clear identity, a concise summary of purpose and users, stated objectives, and an honest list of completed versus planned deliverables.",
    fields: [
      { id: "cover-course", label: "Course number and name", kind: "short_text", required: true },
      { id: "cover-term", label: "Semester", kind: "short_text", required: true },
      { id: "cover-instructor", label: "Instructor name", kind: "short_text", required: true },
      { id: "cover-members", label: "Group member full names", kind: "roster", required: true, track_typing: false },
      { id: "s1-name", label: "Application name", kind: "short_text", required: true },
      {
        id: "s1-type",
        label: "Application type",
        kind: "short_text",
        required: true,
        help: "Web, Desktop, Mobile, Console, or another kind of application.",
      },
      { id: "s1-languages", label: "Programming language(s) and tools", kind: "short_text", required: true },
      { id: "s1-summary", label: "Application summary", kind: "long_text", required: true },
      { id: "s1-objectives", label: "Project objectives and intended outcomes", kind: "long_text", required: true },
      { id: "s1-deliverables", label: "Completed deliverables vs planned work", kind: "long_text", required: true },
    ],
  },
  {
    title: "Problem Statement and User Need",
    points: 8,
    instructions:
      "Define the problem before discussing the software solution. State the real-world problem, where or when it occurs, why it is meaningful, and what happens if it is not addressed. Identify the target users, their needs, current difficulties, and the technical knowledge you can reasonably expect from them. Explain how users currently solve or manage the problem and the limitations of that approach (time, cost, complexity, accessibility, accuracy, convenience, organization, or efficiency). Explain specifically how software can improve the current situation. Conclude with a clear statement connecting Problem → User Need → Need for Proposed Application.",
    focus:
      "A real-world problem stated before the solution; identifiable users; limitations of the current approach; and a clear Problem → User Need → Application chain.",
    fields: [
      { id: "s2-problem", label: "Problem statement", kind: "long_text", required: true },
      { id: "s2-users", label: "Target users and their needs", kind: "long_text", required: true },
      { id: "s2-existing", label: "Existing approach and its limitations", kind: "long_text", required: true },
      { id: "s2-need", label: "Need for the application (Problem → User Need → Application)", kind: "long_text", required: true },
    ],
  },
  {
    title: "Proposed Software Solution and Requirements",
    points: 10,
    instructions:
      "Describe the proposed application and how it addresses the problem from Section 2. Do not discuss detailed code yet. Identify the application type (Web / Desktop / Mobile / Console) and explain why that platform is appropriate. List major functional requirements with identifiers (FR-01, FR-02, …) that describe application behavior, not implementation details. Document inputs (data type, source, expected format, validation rules), processing (calculations, decisions, comparisons, searches, loops, transformations, algorithms), and outputs (text, calculations, recommendations, reports, alerts, tables, saved records, or visual results).",
    focus:
      "A solution tied to Section 2; justified platform choice; identifiable functional requirements; and complete input, processing, and output descriptions.",
    fields: [
      { id: "s3-solution", label: "Proposed solution", kind: "long_text", required: true },
      { id: "s3-platform", label: "Why this application type is appropriate", kind: "long_text", required: true },
      {
        id: "s3-fr",
        label: "Functional requirements (FR-01, FR-02, …)",
        kind: "long_text",
        required: true,
      },
      { id: "s3-inputs", label: "Inputs, formats, and validation", kind: "long_text", required: true },
      { id: "s3-processing", label: "Processing, decisions, and algorithms", kind: "long_text", required: true },
      { id: "s3-outputs", label: "Outputs and results", kind: "long_text", required: true },
    ],
  },
  {
    title: "Application Design and Architecture",
    points: 10,
    instructions:
      "Explain how the application was designed before describing individual code statements. Provide a diagram of the major components (adapt the User → Interface → Logic → Data → Results pattern to your actual application). Include a flowchart of the primary user task showing inputs, decisions, processing, loops, outputs, and completion conditions. Identify major modules and, for each, its purpose, what it receives, what it processes, and what it produces. Explain the data the application maintains (variables, arrays, lists, files, structures, objects, or records) and why that organization is appropriate.",
    focus:
      "An accurate architecture diagram, a primary-task flowchart, module responsibilities, and justified data organization.",
    fields: [
      { id: "s4-architecture", label: "Architecture narrative", kind: "long_text", required: true },
      { id: "s4-architecture-diagram", label: "Architecture diagram", kind: "image", required: true },
      { id: "s4-workflow", label: "Primary-task workflow", kind: "long_text", required: true },
      { id: "s4-flowchart", label: "Application workflow flowchart", kind: "image", required: true },
      { id: "s4-components", label: "Major components / modules", kind: "long_text", required: true },
      { id: "s4-data", label: "Data design", kind: "long_text", required: true },
    ],
  },
  {
    title: "User Interface and Navigation",
    points: 6,
    instructions:
      "Document how users interact with the application. Describe the primary interface (pages/screens, navigation, buttons, menus, forms, tables, dialogs, and result displays — or, for console apps, menus, prompts, commands, and formatted output). For each major screen or interface provide: Name, Purpose, User Inputs, Available Actions, Output/Result, and Where the User Goes Next. Include screenshots where appropriate. Explain navigation between major parts. Describe how the interface handles missing information, incorrect types, out-of-range values, invalid menu selections, duplicates, and other inappropriate inputs.",
    focus:
      "Documented primary interface, per-screen purpose and actions, navigation flow, and input-validation / error handling.",
    fields: [
      { id: "s5-main", label: "Main interface description", kind: "long_text", required: true },
      { id: "s5-screenshot", label: "Primary interface screenshot", kind: "image", required: true },
      { id: "s5-screens", label: "Screen / page / interface documentation", kind: "long_text", required: true },
      { id: "s5-nav", label: "Navigation flow", kind: "long_text", required: true },
      { id: "s5-validation", label: "Input validation and user errors", kind: "long_text", required: true },
    ],
  },
  {
    title: "Programming and Implementation",
    points: 12,
    instructions:
      "Demonstrate how programming concepts from ELEG 1301/1304 were used to build the application. Identify the technologies actually used (language, libraries, environment, version control) and the purpose of each. For every important course concept (variables, types, operators, I/O, conditionals, switch, loops, arrays, strings, functions, parameters, return values, file handling, structures/classes where applicable) write Concept → Where Used → Why Needed — do not only list concepts. Document important functions or modules (Name, Purpose, Inputs/Parameters, Processing, Output/Return Value, Where Used). Describe the most important algorithms (problem solved, input, steps, decisions/loops, result) and include pseudocode where appropriate. Include selected code snippets only — do not paste the entire source code.",
    focus:
      "Actual technologies; course concepts tied to where and why they were used; documented functions and algorithms; and representative (not complete) source snippets.",
    fields: [
      { id: "s6-tech", label: "Development technologies and why each was used", kind: "long_text", required: true },
      { id: "s6-concepts", label: "Programming concepts (Concept → Where Used → Why Needed)", kind: "long_text", required: true },
      { id: "s6-functions", label: "Major functions / modules", kind: "long_text", required: true },
      { id: "s6-algorithms", label: "Important algorithms (with pseudocode if useful)", kind: "long_text", required: true },
      {
        id: "s6-code",
        label: "Representative code snippets",
        kind: "long_text",
        required: true,
        help: "A few short functions that show important logic. Do not paste the entire program.",
      },
    ],
  },
  {
    title: "Application Features",
    points: 8,
    instructions:
      "Document each major completed capability. For every feature include Purpose (user need), User Interaction, Program Behavior, Programming Implementation, Result, and Evidence (screenshot, console output, or other proof). Repeat for each major feature. End with a feature-status table using Complete / Partial / Planned. Do not describe planned functionality as completed functionality.",
    focus:
      "Each major feature documented with evidence; status table that does not treat planned work as complete.",
    fields: [
      { id: "s7-features", label: "Major features (purpose, interaction, behavior, implementation, result)", kind: "long_text", required: true },
      { id: "s7-evidence", label: "Feature evidence (screenshot or console output)", kind: "image", required: true },
      {
        id: "s7-status",
        label: "Feature-status table",
        kind: "long_text",
        required: true,
        help: "Feature | Purpose | Status (Complete / Partial / Planned).",
      },
    ],
  },
  {
    title: "User Manual",
    points: 6,
    instructions:
      "Write a user manual for a reader who did not develop the software. State system requirements (OS, browser, Internet, runtime, files, hardware, account). Give installation or access steps for your application type only. Explain what to do when first opening the application. Document the main workflow step by step (launch, enter information, run/submit, review results, save/continue/exit). Provide one complete real-world example: User Goal → User Input → Application Actions → Result. Include a troubleshooting table (Problem | Possible Cause | Recommended Solution). Another student should be able to operate the application without help from the developers.",
    focus:
      "Requirements and access for the chosen platform; a first-run path; a complete example scenario; and usable troubleshooting.",
    fields: [
      { id: "s8-requirements", label: "System requirements", kind: "long_text", required: true },
      { id: "s8-access", label: "Installation / access", kind: "long_text", required: true },
      { id: "s8-start", label: "Getting started", kind: "long_text", required: true },
      { id: "s8-steps", label: "Step-by-step usage", kind: "long_text", required: true },
      { id: "s8-example", label: "Example scenario (Goal → Input → Actions → Result)", kind: "long_text", required: true },
      { id: "s8-trouble", label: "Troubleshooting table", kind: "long_text", required: true },
    ],
  },
  {
    title: "Testing and Validation",
    points: 10,
    instructions:
      "Demonstrate that the software works as intended. Describe the testing strategy, including normal inputs, invalid inputs, boundary cases, major features, navigation, calculations/logic, and error handling. Document meaningful test cases (Test | Input/Action | Expected Result | Actual Result | Pass/Fail). Return to the Section 3 requirements and mark each FR-xx as Met / Partially Met / Not Met with evidence. Identify important bugs discovered and whether they were fixed, partially fixed, or unresolved. Based on actual evidence, explain how successfully the application satisfies its original requirements. Do not invent successful results for functionality that was not tested.",
    focus:
      "A real testing strategy; documented cases with expected vs actual results; FR verification; honest bugs; and conclusions limited to tested behavior.",
    fields: [
      { id: "s9-strategy", label: "Testing strategy", kind: "long_text", required: true },
      { id: "s9-cases", label: "Test cases (expected vs actual)", kind: "long_text", required: true },
      { id: "s9-fr", label: "Functional requirements verification (Met / Partially Met / Not Met)", kind: "long_text", required: true },
      { id: "s9-bugs", label: "Bugs discovered and current status", kind: "long_text", required: true },
      { id: "s9-final", label: "Final testing results", kind: "long_text", required: true },
    ],
  },
  {
    title: "Development Challenges and Debugging",
    points: 6,
    instructions:
      "Document the technical problem-solving involved in developing the software. For each major challenge write Challenge → Cause → Investigation → Solution → Result. Include at least one meaningful programming bug case study: expected behavior, what actually happened, how it was identified, the cause, the correction, and how you verified the fix. Identify technical problems that remain unresolved. Do not hide incomplete functionality.",
    focus:
      "Significant challenges with cause and solution; one concrete debugging case study; and unresolved issues stated plainly.",
    fields: [
      { id: "s10-challenges", label: "Major development challenges", kind: "long_text", required: true },
      { id: "s10-debug", label: "Debugging case study", kind: "long_text", required: true },
      { id: "s10-unresolved", label: "Unresolved technical challenges", kind: "long_text", required: true },
    ],
  },
  {
    title: "Team Development and Contributions",
    points: 4,
    instructions:
      "Required for group projects; individual projects should state that the work was completed by one student and still summarize personal responsibilities. Explain how development responsibilities were divided. For each member identify meaningful contributions to requirements, design, programming, interface, debugging, testing, documentation, and presentation. If different students implemented different components, explain how those components were integrated. Explain how the group coordinated development, reviewed each other's work, resolved problems, and managed changes. CourseCollab contribution and revision history may be used by the instructor as supporting evidence.",
    focus:
      "Clear division of work, specific individual contributions, integration of components, and how the team coordinated changes.",
    fields: [
      { id: "s11-org", label: "Team organization and division of work", kind: "long_text", required: true },
      { id: "s11-contributions", label: "Individual contributions", kind: "long_text", required: true },
      { id: "s11-integration", label: "Code integration", kind: "long_text", required: true },
      { id: "s11-collab", label: "Collaboration and change management", kind: "long_text", required: true },
    ],
  },
  {
    title: "Limitations and Future Development",
    points: 4,
    instructions:
      "Evaluate the completed software realistically. What can the application not currently do? Identify technical, usability, data, platform, or scope limitations. What planned features were not completed, and what is their current status? What functionality would be added in a future version? How could program structure, algorithms, interface, reliability, performance, error handling, data management, or maintainability be improved?",
    focus:
      "Honest current limitations, incomplete features with status, realistic future work, and specific technical improvements.",
    fields: [
      { id: "s12-limits", label: "Current limitations", kind: "long_text", required: true },
      { id: "s12-incomplete", label: "Incomplete features and status", kind: "long_text", required: true },
      { id: "s12-future", label: "Future features", kind: "long_text", required: true },
      { id: "s12-improve", label: "Technical improvements", kind: "long_text", required: true },
    ],
  },
  {
    title: "Conclusion and Learning Reflection",
    points: 5,
    instructions:
      "Summarize the completed project: the problem addressed, the application developed, major completed features, programming concepts demonstrated, whether major requirements were satisfied, the most important limitations, and the most important technical lesson learned. Each student should briefly answer: (1) What part of the application did you personally contribute to? (2) What programming concept did you understand better after completing the project? (3) What was the most difficult technical problem you worked on? (4) How did you solve or attempt to solve it? (5) What would you do differently on your next software project?",
    focus:
      "A synthesis of problem, solution, features, concepts, requirements, and limitations, plus individual reflections — not new technical content.",
    fields: [
      { id: "s13-conclusion", label: "Project conclusion", kind: "long_text", required: true },
      { id: "s13-reflection", label: "Individual learning reflection(s)", kind: "long_text", required: true },
    ],
  },
  {
    title: "References, Resources, and AI/External Tools",
    points: 2,
    instructions:
      "List the resources actually used to develop the application (course materials, textbooks, language/framework documentation, APIs, datasets, tutorials, and other credible sources). Use one consistent citation format. Disclose use of AI or other external development tools and explain how they were used. Students remain responsible for understanding and explaining the submitted application and source code.",
    focus:
      "Relevant cited sources in one style, plus an honest disclosure of AI or other external tools actually used.",
    fields: [
      { id: "s14-references", label: "Reference list", kind: "long_text", required: true },
      { id: "s14-ai", label: "AI and external tool disclosure", kind: "long_text", required: true },
    ],
  },
  {
    title: "Presentation and Live Application Demonstration",
    points: 4,
    instructions:
      "The final presentation must demonstrate both the problem-solving value and the technical implementation. Cover: problem, users, solution, application type, requirements, design, programming concepts, completed features, testing evidence, challenges, and a live demonstration. The live demo must show a complete workflow: Start Application → Provide Input → Execute Application Logic → Produce Result. Be prepared to answer questions about source code, algorithms, functions, application logic, and individual contributions. Upload the slide deck here (do not paste slide screenshots into earlier sections). The instructor still verifies the live talk and demonstration in class.",
    focus:
      "A complete presentation outline, an uploaded slide deck, and a specific live-demo workflow the instructor can verify in class.",
    fields: [
      { id: "s15-outline", label: "Presentation outline (problem through live demo)", kind: "long_text", required: true },
      {
        id: "s15-slides",
        label: "Slide deck (PowerPoint or PDF)",
        kind: "file",
        required: true,
        help: "Upload a .pptx or .pdf, 15 MB or smaller. Do not paste slides into the written report.",
      },
      { id: "s15-demo", label: "Live demonstration plan (Start → Input → Logic → Result)", kind: "long_text", required: true },
    ],
  },
]

export const ELEG1301_SOFTWARE_APP_TITLE = "ELEG 1301/1304 Application Development Project"

export const ELEG1301_SOFTWARE_APP_DESCRIPTION =
  "Students work individually or in a group of not more than three to design, implement, test, document, and demonstrate a functional application that addresses a meaningful real-world problem. The application may be a web app, mobile app, desktop app, console application, or another kind of application. AI grades the full report out of 100. The instructor reviews that grade and can change it before it is final. It must let another person understand why the application was created, what it does, how it was designed and programmed, how to use it, and how the team verified that it works."

export const ELEG1301_SOFTWARE_APP_INSTRUCTIONS =
  "Complete all 15 sections under their own headings. Do not combine sections. Describe work you actually completed. Do not present planned features as completed features. Include diagrams, screenshots, representative code, and test evidence where the section asks for them."

export function eleg1301SoftwareAppSections(): ProjectTemplateSection[] {
  return SECTIONS.map((s, i) => ({
    section_key: `eleg1301-s${i + 1}`,
    sort_order: i,
    title: `Section ${i + 1}. ${s.title} (${s.points} ${s.points === 1 ? "point" : "points"})`,
    instructions: s.instructions,
    config: {
      ...DEFAULT_SECTION_CONFIG(),
      points: s.points,
      required: true,
      expected_content: s.focus,
      rubric_criterion_ids: [`eleg1301-s${i + 1}`],
      response_fields: s.fields.map((field) => ({
        ...field,
        track_typing: field.kind === "long_text",
      })),
    },
  }))
}

export function eleg1301SoftwareAppRubric(): ProjectRubric {
  const total = SECTIONS.reduce((n, s) => n + s.points, 0)
  return {
    type: "analytic",
    overall_comment_enabled: true,
    criteria: SECTIONS.map((s, i) => ({
      id: `eleg1301-s${i + 1}`,
      title: s.title,
      description: `Worth ${s.points} ${s.points === 1 ? "point" : "points"} of ${total}. ${s.focus}`,
      weight_percent: Math.round((s.points / total) * 1000) / 10,
      max_points: s.points,
      levels: [],
    })),
  }
}

export const ELEG1301_SOFTWARE_APP_MAX_POINTS = SECTIONS.reduce((n, s) => n + s.points, 0)
