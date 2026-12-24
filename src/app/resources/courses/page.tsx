import type { Metadata } from "next";
import { COMMUNITY_SHARE_IMAGE } from "@/lib/constants";
import { ARTICLE_LINK, ArticleLayout, ArticleSection } from "@/components/karibu/ArticleLayout";
import { Button, META, NewTabNote } from "@/components/karibu/kit";

export const metadata: Metadata = {
  title: "Courses & Learning Paths",
  description:
    "Free structured courses from Anthropic covering API fundamentals, prompt engineering, real-world prompting, evaluations, and tool use.",
  alternates: {
    canonical: "https://www.claudekenya.org/resources/courses",
  },
  openGraph: {
    images: [COMMUNITY_SHARE_IMAGE],
    title: "Courses & Learning Paths | Claude Community Kenya",
    description:
      "Free structured courses from Anthropic covering API fundamentals, prompt engineering, real-world prompting, evaluations, and tool use.",
    url: "https://www.claudekenya.org/resources/courses",
    siteName: "Claude Community Kenya",
    type: "website",
  },
};

const courses = [
  {
    number: 1,
    title: "Anthropic API Fundamentals",
    description:
      "The essentials of working with the Claude SDK. Learn how to get an API key, understand the messages format, explore the Claude model family, configure model parameters, stream responses, and work with vision/multimodal prompting.",
    format: "6 Jupyter notebooks",
    prereqs: "Python basics, an Anthropic API key",
    topics: [
      "Getting started & API key setup",
      "Messages format",
      "Claude model family",
      "Model parameters (temperature, max_tokens, etc.)",
      "Streaming responses",
      "Vision & multimodal prompting",
    ],
    url: "https://github.com/anthropics/courses/tree/master/anthropic_api_fundamentals",
  },
  {
    number: 2,
    title: "Prompt Engineering Interactive Tutorial",
    description:
      "A comprehensive 9-chapter guide to prompt engineering, from basic structure through advanced techniques. Covers role prompting, separating data from instructions, formatting output, chain-of-thought reasoning, few-shot examples, and avoiding hallucinations.",
    format: "13 Jupyter notebooks (Anthropic API + AWS Bedrock versions)",
    prereqs: "Course 1 or basic API familiarity",
    topics: [
      "Basic prompt structure & being clear",
      "Assigning roles to Claude",
      "Separating data from instructions",
      "Formatting output (JSON, XML, markdown)",
      "Chain-of-thought reasoning",
      "Few-shot examples",
      "Avoiding hallucinations",
      "Complex prompts from scratch",
    ],
    url: "https://github.com/anthropics/courses/tree/master/prompt_engineering_interactive_tutorial",
  },
  {
    number: 3,
    title: "Real World Prompting",
    description:
      "Apply prompting techniques to complex, real-world domains. Work through medical, customer support, and call summarization use cases using the iterative prompt engineering process.",
    format: "5 Jupyter notebooks",
    prereqs: "Course 2 (Prompt Engineering Tutorial)",
    topics: [
      "Prompting technique recap",
      "Medical domain prompts",
      "Iterative prompt engineering process",
      "Call summarization",
      "Customer support AI",
    ],
    url: "https://github.com/anthropics/courses/tree/master/real_world_prompting",
  },
  {
    number: 4,
    title: "Prompt Evaluations",
    description:
      "Learn how to measure and evaluate prompt quality in production. Covers human-graded evals, code-graded evals, classification evaluations, and integration with the promptfoo evaluation framework.",
    format: "9 lesson folders with notebooks, configs, and test data",
    prereqs: "Courses 1-3, Node.js (for promptfoo lessons)",
    topics: [
      "Introduction to evaluations",
      "Human-graded evals (Workbench)",
      "Code-graded evaluations",
      "Classification evaluations",
      "promptfoo framework integration",
      "Custom grader functions",
      "Model-as-judge evaluations",
    ],
    url: "https://github.com/anthropics/courses/tree/master/prompt_evaluations",
  },
  {
    number: 5,
    title: "Tool Use (Function Calling)",
    description:
      "Everything you need to implement tool use successfully. Learn how Claude calls external functions, how to structure tool definitions, control tool choice, and build multi-tool chatbots.",
    format: "6 Jupyter notebooks",
    prereqs: "Course 1 or basic API familiarity",
    topics: [
      "Tool use overview & architecture",
      "Building your first tool",
      "Structured outputs via tool use",
      "Complete request/response workflow",
      "Controlling tool choice",
      "Multi-tool chatbot",
    ],
    url: "https://github.com/anthropics/courses/tree/master/tool_use",
  },
];

const JUMP_LINKS = [
  { id: "requirements", label: "Requirements" },
  ...courses.map((course) => ({ id: `course-${course.number}`, label: `Course ${course.number}` })),
  { id: "all-free", label: "All free" },
];

export default function CoursesPage() {
  return (
    <ArticleLayout
      title="Learning Paths"
      lead="Free structured courses from Anthropic. Complete them in order for the best learning experience — or jump to the topic you need."
      jumpLinks={JUMP_LINKS}
    >
      <ArticleSection id="requirements" title="Requirements">
        <ul className="list-disc space-y-2 pl-6 marker:text-clay">
          <li>
            <span className="font-semibold text-ink">Python</span> — Basic Python knowledge
          </li>
          <li>
            <span className="font-semibold text-ink">API key</span> — An Anthropic API key (
            <a
              href="https://console.anthropic.com"
              target="_blank"
              rel="noopener noreferrer"
              className={ARTICLE_LINK}
            >
              get one here
              <NewTabNote />
            </a>
            )
          </li>
          <li>
            <span className="font-semibold text-ink">Jupyter</span> — Jupyter Notebook or Google Colab
          </li>
        </ul>
      </ArticleSection>

      {courses.map((course) => (
        <ArticleSection key={course.number} id={`course-${course.number}`} title={course.title}>
          <p className={META}>Course {course.number} of {courses.length}</p>
          <p>{course.description}</p>
          <dl className="space-y-1 text-small text-ink-muted">
            <div>
              <dt className="inline font-semibold text-ink-soft">Format: </dt>
              <dd className="inline">{course.format}</dd>
            </div>
            <div>
              <dt className="inline font-semibold text-ink-soft">Prerequisites: </dt>
              <dd className="inline">{course.prereqs}</dd>
            </div>
          </dl>
          <div>
            <h3 className="mb-2 font-inter text-body font-semibold text-ink">Topics covered</h3>
            <ul className="list-disc space-y-1 pl-6 text-body sm:text-small marker:text-clay">
              {course.topics.map((topic) => (
                <li key={topic}>{topic}</li>
              ))}
            </ul>
          </div>
          <div>
            <Button variant="outline" href={course.url} external>
              Start course {course.number}
            </Button>
          </div>
        </ArticleSection>
      ))}

      <ArticleSection id="all-free" title="All courses are free">
        <p>
          These courses are maintained by Anthropic and hosted on GitHub. They use Claude 3 Haiku by default to keep
          API costs low, but you can use any Claude model. Run the notebooks locally or on Google Colab.
        </p>
        <div>
          <Button variant="outline" href="https://github.com/anthropics/courses" external>
            All courses on GitHub
          </Button>
        </div>
      </ArticleSection>
    </ArticleLayout>
  );
}
