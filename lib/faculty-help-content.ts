export const topics = {
  general: "Getting started",
  quizzes: "Quizzes",
  students: "Students",
  analytics: "Grades and reports",
  technical: "Technical help",
  canvas: "eCourses Canvas",
}
export type Topic = keyof typeof topics
type Guide = {
  id: number
  category: Topic
  title: string
  content: string
  sections: { title: string; content: string }[]
  path?: string
  action: string
}
export const helpContent: Guide[] = [
  {
    id: 1,
    category: "general",
    title: "Set up a course section",
    content: "Choose the right term and section before sharing content.",
    sections: [
      {
        title: "Choose a course",
        content:
          "Open My Courses and select the course you teach. Check the section in the top bar before editing assignments.",
      },
      {
        title: "Check the term",
        content:
          "Open Academic Terms to review section dates. Switch sections from the top bar to check what each group will see.",
      },
    ],
    path: "/administration/my-courses",
    action: "My Courses",
  },
  {
    id: 2,
    category: "quizzes",
    title: "Create and check a quiz",
    content: "Build an assessment, review availability and preview it before publishing.",
    sections: [
      {
        title: "Choose questions",
        content: "In Manage Quizzes, choose Create to start from scratch or Create from Bank to reuse questions.",
      },
      {
        title: "Verify access",
        content:
          "Check the assigned section, opening and closing times, time zone, attempt limits and duration. Preview the questions and point values before publishing.",
      },
    ],
    path: "/assessments/quizzes",
    action: "Manage Quizzes",
  },
  {
    id: 3,
    category: "students",
    title: "Help a student access a course",
    content: "Look up enrollment, section placement and account requests.",
    sections: [
      {
        title: "Find the student",
        content:
          "Search the Student Directory by name or student ID. Compare the section on their profile with the section selected in your dashboard.",
      },
      {
        title: "Review a request",
        content:
          "Check pending requests for your course. Verify the student’s identity and enrollment before approving access. Never ask for a password.",
      },
    ],
    path: "/management/students",
    action: "Student Directory",
  },
  {
    id: 4,
    category: "analytics",
    title: "Review results and class progress",
    content: "Investigate a missing score or find students who need help.",
    sections: [
      {
        title: "Check an individual result",
        content:
          "In Manage Results, select the assessment and search for the student. Check whether the attempt was submitted and finalized.",
      },
      {
        title: "Compare class activity",
        content:
          "Use Class Analytics to compare performance and participation. Open the class roster to review an individual’s activity. Use Reports to export a summary.",
      },
    ],
    path: "/analytics?section=student-progress",
    action: "Class Analytics",
  },
  {
    id: 5,
    category: "technical",
    title: "Troubleshoot a loading or submission error",
    content: "Protect work in progress and gather details for support.",
    sections: [
      {
        title: "Protect the attempt",
        content:
          "During a timed assessment, record the error and time before changing pages. Check Manage Results for a recorded submission before advising a retry.",
      },
      {
        title: "Report the issue",
        content:
          "Include the module, time zone, browser, steps and exact error. Omit passwords, access tokens and private student records.",
      },
    ],
    action: "Contact support",
  },
  {
    id: 6,
    category: "canvas",
    title: "Check a Canvas course link",
    content: "Verify eCourses access and confirm which course is linked.",
    sections: [
      {
        title: "Check your account",
        content:
          "Open eCourses here to check your connection and teaching courses. If access has expired, reconnect from My Courses.",
      },
      {
        title: "Check the destination",
        content:
          "Compare the linked course and term with your active section before exporting. In Manage Results, review the assignment mapping and student matches before syncing grades.",
      },
    ],
    action: "Check eCourses",
  },
]
export const faqs: { id: number; category: Topic; question: string; answer: string }[] = [
  {
    id: 1,
    category: "quizzes",
    question: "Why can’t a student open a quiz?",
    answer:
      "Check that the quiz is published for their section. Compare the opening and closing times, time zone and attempts remaining.",
  },
  {
    id: 2,
    category: "quizzes",
    question: "Can I reuse or import questions?",
    answer:
      "Open Question Bank under Assessments. Review the import options there, then choose Create from Bank in Manage Quizzes to reuse questions.",
  },
  {
    id: 3,
    category: "analytics",
    question: "Where can I check individual progress?",
    answer:
      "In Class Analytics, open Class roster and search for the student. Review their activity alongside scores in Manage Results.",
  },
  {
    id: 4,
    category: "technical",
    question: "What should I include in a bug report?",
    answer:
      "Include the page, browser, approximate time, expected result and error text. Remove personal data, passwords and tokens.",
  },
  {
    id: 5,
    category: "general",
    question: "How do I switch academic sessions?",
    answer:
      "Use the section picker in the top bar. If a section is missing, check its term under Academic Terms and confirm the selected course.",
  },
  {
    id: 6,
    category: "students",
    question: "Why can’t I find a student?",
    answer:
      "Check the selected section, clear filters and search by student ID in Student Directory. Review pending account requests if the student has not joined.",
  },
  {
    id: 7,
    category: "canvas",
    question: "Why is the wrong Canvas course showing?",
    answer:
      "Compare the course code, term and section. Check eCourses here, then update the link in My Courses before syncing any grades.",
  },
  {
    id: 8,
    category: "technical",
    question: "How do I know a request was saved?",
    answer:
      "A successful submission displays a reference number. Open My requests to see the latest status before submitting again.",
  },
]
