import "dotenv/config";
import "../src/db/register-plugins.ts";
import mongoose from "mongoose";

import { env } from "../src/env.ts";
import { Notes } from "../src/models/notes.models.ts";
import {
  PROJECT_ROLE,
  ProjectMember,
} from "../src/models/project-member.models.ts";
import { Project } from "../src/models/project.models.ts";
import { Session } from "../src/models/session.models.ts";
import { Subtask } from "../src/models/subtask.models.ts";
import { TASK_STATUS, Task } from "../src/models/tasks.models.ts";
import { User } from "../src/models/user.models.ts";
import { DEMO_EMAIL_DOMAIN } from "../src/utils/constants.ts";
import { sha256 } from "../src/utils/hash.ts";

// Every seeded user shares this password and uses an @seed.test email.
const PASSWORD = "Password123!";
const SEED_EMAIL_DOMAIN = DEMO_EMAIL_DOMAIN;

// The account behind the frontend's "Try the demo" button. The password is
// public on purpose: this account only ever holds seed data.
export const DEMO_USER = {
  username: "alice",
  email: `alice${SEED_EMAIL_DOMAIN}`,
  password: PASSWORD,
} as const;

const userSeeds = [
  { username: "alice", fullname: "Alice Johnson", verified: true },
  { username: "bob", fullname: "Bob Smith", verified: true },
  { username: "carol", fullname: "Carol Davis", verified: true },
  { username: "dave", fullname: "Dave Wilson", verified: false },
];

type TaskSeed = {
  title: string;
  description: string;
  status: TASK_STATUS;
  assignee?: string;
  subtasks: { title: string; done: boolean }[];
};

const projectSeeds: {
  name: string;
  description: string;
  owner: string;
  members: { user: string; role: PROJECT_ROLE }[];
  notes: { title: string; content: string; by: string }[];
  tasks: TaskSeed[];
}[] = [
  {
    name: "Website Redesign",
    description: "Refresh the marketing site with the new brand guidelines.",
    owner: "alice",
    members: [
      { user: "bob", role: PROJECT_ROLE.ADMIN },
      { user: "carol", role: PROJECT_ROLE.MEMBER },
    ],
    notes: [
      {
        title: "Kickoff meeting",
        content: "Agreed on scope, timeline of 6 weeks, weekly Friday demos.",
        by: "alice",
      },
      {
        title: "Brand assets",
        content: "Logos and color palette live in the shared design folder.",
        by: "bob",
      },
    ],
    tasks: [
      {
        title: "Audit current pages",
        description: "List every page and decide keep, merge or drop.",
        status: TASK_STATUS.DONE,
        assignee: "carol",
        subtasks: [
          { title: "Export sitemap", done: true },
          { title: "Tag pages by traffic", done: true },
        ],
      },
      {
        title: "Design homepage mockup",
        description: "Hero, feature grid and pricing teaser in Figma.",
        status: TASK_STATUS.IN_PROGRESS,
        assignee: "bob",
        subtasks: [
          { title: "Hero section", done: true },
          { title: "Feature grid", done: false },
          { title: "Pricing teaser", done: false },
        ],
      },
      {
        title: "Set up staging environment",
        description: "Deploy preview builds for every pull request.",
        status: TASK_STATUS.TODO,
        assignee: "alice",
        subtasks: [{ title: "Configure CI", done: false }],
      },
      {
        title: "Write launch announcement",
        description: "",
        status: TASK_STATUS.BACKLOG,
        subtasks: [],
      },
      {
        title: "Collect customer quotes",
        description: "Ask five customers for a short quote and a photo.",
        status: TASK_STATUS.BACKLOG,
        assignee: "carol",
        subtasks: [],
      },
      {
        title: "Migrate blog posts",
        description: "Move the 40 most read posts and redirect the old URLs.",
        status: TASK_STATUS.TODO,
        assignee: "carol",
        subtasks: [
          { title: "Export posts", done: false },
          { title: "Map redirects", done: false },
        ],
      },
      {
        title: "Build pricing page",
        description: "Three plans, monthly and yearly, with a short FAQ.",
        status: TASK_STATUS.IN_PROGRESS,
        assignee: "alice",
        subtasks: [
          { title: "Plan cards", done: true },
          { title: "Billing toggle", done: true },
          { title: "FAQ section", done: false },
        ],
      },
      {
        title: "Choose a typeface",
        description: "Compare three options on real pages, then pick one.",
        status: TASK_STATUS.DONE,
        assignee: "bob",
        subtasks: [],
      },
      {
        title: "Agree on the sitemap",
        description: "Five top-level pages, signed off by marketing.",
        status: TASK_STATUS.DONE,
        assignee: "alice",
        subtasks: [
          { title: "Draft structure", done: true },
          { title: "Get sign-off", done: true },
        ],
      },
    ],
  },
  {
    name: "Customer Onboarding",
    description: "Help new teams finish setup in their first week.",
    owner: "alice",
    members: [
      { user: "carol", role: PROJECT_ROLE.ADMIN },
      { user: "grace", role: PROJECT_ROLE.MEMBER },
    ],
    notes: [
      {
        title: "Where new teams stop",
        content:
          "Most teams leave before they invite a second person, so the first email is about that.",
        by: "alice",
      },
    ],
    tasks: [
      {
        title: "Map the first-week journey",
        description: "From sign-up to the first finished project.",
        status: TASK_STATUS.DONE,
        assignee: "alice",
        subtasks: [
          { title: "Interview three teams", done: true },
          { title: "Draw the timeline", done: true },
        ],
      },
      {
        title: "Rewrite the welcome email",
        description: "One clear action: invite a teammate.",
        status: TASK_STATUS.IN_PROGRESS,
        assignee: "carol",
        subtasks: [
          { title: "First draft", done: true },
          { title: "Review with support", done: false },
        ],
      },
      {
        title: "Add a setup checklist",
        description: "Show the three steps that are left to do.",
        status: TASK_STATUS.TODO,
        assignee: "grace",
        subtasks: [
          { title: "Write the steps", done: false },
          { title: "Design the empty state", done: false },
        ],
      },
      {
        title: "Record a two-minute tour",
        description: "",
        status: TASK_STATUS.BACKLOG,
        subtasks: [],
      },
    ],
  },
  {
    name: "Help Center",
    description: "Short answers to the questions support gets most.",
    owner: "carol",
    members: [
      { user: "alice", role: PROJECT_ROLE.ADMIN },
      { user: "bob", role: PROJECT_ROLE.MEMBER },
    ],
    notes: [
      {
        title: "Writing style",
        content:
          "One question per article. Put the answer in the first sentence.",
        by: "carol",
      },
    ],
    tasks: [
      {
        title: "List the top 20 questions",
        description: "Count the support tickets from the last quarter.",
        status: TASK_STATUS.DONE,
        assignee: "carol",
        subtasks: [],
      },
      {
        title: "Write the billing articles",
        description: "Invoices, refunds and changing a plan.",
        status: TASK_STATUS.IN_PROGRESS,
        assignee: "alice",
        subtasks: [
          { title: "Invoices", done: true },
          { title: "Refunds", done: false },
          { title: "Changing a plan", done: false },
        ],
      },
      {
        title: "Set up search",
        description: "Search titles and body text, with typo tolerance.",
        status: TASK_STATUS.TODO,
        assignee: "bob",
        subtasks: [],
      },
      {
        title: "Translate to Spanish",
        description: "Start with the ten most read articles.",
        status: TASK_STATUS.BACKLOG,
        subtasks: [],
      },
    ],
  },
  {
    name: "Mobile App",
    description: "Companion app for iOS and Android.",
    owner: "bob",
    members: [
      { user: "alice", role: PROJECT_ROLE.MEMBER },
      { user: "dave", role: PROJECT_ROLE.MEMBER },
    ],
    notes: [
      {
        title: "Tech stack",
        content: "React Native with Expo, shared API client with the web app.",
        by: "bob",
      },
    ],
    tasks: [
      {
        title: "Login screen",
        description: "Email and password login with refresh token handling.",
        status: TASK_STATUS.IN_PROGRESS,
        assignee: "alice",
        subtasks: [
          { title: "Form validation", done: true },
          { title: "Secure token storage", done: false },
        ],
      },
      {
        title: "Push notifications",
        description: "Notify members when a task is assigned to them.",
        status: TASK_STATUS.BACKLOG,
        assignee: "dave",
        subtasks: [],
      },
      {
        title: "App store listing",
        description: "Screenshots, description and privacy policy.",
        status: TASK_STATUS.TODO,
        subtasks: [
          { title: "Capture screenshots", done: false },
          { title: "Draft description", done: false },
        ],
      },
    ],
  },
  {
    name: "Personal Tasks",
    description: "Solo project with no other members.",
    owner: "carol",
    members: [],
    notes: [
      {
        title: "Reading list",
        content: "Designing Data-Intensive Applications, Staff Engineer.",
        by: "carol",
      },
    ],
    tasks: [
      {
        title: "Renew passport",
        description: "",
        status: TASK_STATUS.TODO,
        assignee: "carol",
        subtasks: [],
      },
    ],
  },
];

// Generated data on top of the handwritten set above, so the totals are 5x
// the original (20 users, 15 projects, 40 tasks, ...). Deterministic, so
// re-running produces the same data.
const firstNames = [
  "Erin",
  "Frank",
  "Grace",
  "Henry",
  "Ivy",
  "Jack",
  "Kara",
  "Liam",
  "Mia",
  "Noah",
  "Olivia",
  "Paul",
  "Quinn",
  "Ruby",
  "Sam",
  "Tina",
];
const lastNames = [
  "Brown",
  "Miller",
  "Garcia",
  "Lopez",
  "Clark",
  "Lewis",
  "Young",
  "Hall",
  "Allen",
  "King",
  "Wright",
  "Scott",
  "Green",
  "Baker",
  "Adams",
  "Nelson",
];
firstNames.forEach((first, i) => {
  userSeeds.push({
    username: first.toLowerCase(),
    fullname: `${first} ${lastNames[i]}`,
    verified: i % 5 !== 4,
  });
});

const extraProjects = [
  ["Customer Portal", "Self-service portal for account and billing."],
  ["Data Pipeline", "Nightly ETL jobs feeding the analytics warehouse."],
  ["Marketing Campaign", "Q4 launch campaign across email and social."],
  ["Internal Wiki", "Consolidate team docs into a single searchable wiki."],
  ["API v2", "Next major version of the public REST API."],
  ["Onboarding Flow", "Reduce time-to-value for new signups."],
  ["Design System", "Shared component library and tokens."],
  ["Security Audit", "Annual penetration test and remediation."],
  ["Payments Integration", "Add Stripe subscriptions and invoices."],
  ["Analytics Dashboard", "Usage metrics for the customer success team."],
  ["Hiring Pipeline", "Track candidates from application to offer."],
  ["Office Move", "Logistics for the new office in Q1."],
];
const taskTitles = [
  "Define requirements",
  "Create initial prototype",
  "Review with stakeholders",
  "Write test plan",
  "Implement core feature",
  "Fix reported bugs",
  "Update documentation",
  "Performance profiling",
  "Prepare release notes",
  "Set up monitoring",
  "Gather user feedback",
  "Refactor legacy module",
];
const subtaskTitles = [
  "Draft outline",
  "Get sign-off",
  "Write unit tests",
  "Open pull request",
  "Update changelog",
  "Verify in staging",
];
const statuses = Object.values(TASK_STATUS);
const generatedUsers = firstNames.map((n) => n.toLowerCase());
const pick = (i: number) => generatedUsers[i % generatedUsers.length]!;

let taskCounter = 0;
extraProjects.forEach(([name, description], i) => {
  const owner = pick(i);
  const members = [
    {
      user: pick(i + 1),
      role: i % 2 === 0 ? PROJECT_ROLE.ADMIN : PROJECT_ROLE.MEMBER,
    },
  ];
  if (i < 4) members.push({ user: pick(i + 5), role: PROJECT_ROLE.MEMBER });
  const people = [owner, ...members.map((m) => m.user)];

  const notes = [
    {
      title: `${name} overview`,
      content: `Goals, scope and key contacts for ${name}.`,
      by: owner,
    },
  ];
  if (i < 4) {
    notes.push({
      title: "Weekly sync",
      content: "Notes from the weekly sync: blockers, owners and next steps.",
      by: pick(i + 1),
    });
  }

  const taskCount = i < 8 ? 3 : 2;
  const tasks: TaskSeed[] = [];
  for (let t = 0; t < taskCount; t++, taskCounter++) {
    const subtaskCount = taskCounter < 16 ? 2 : taskCounter < 24 ? 1 : 0;
    tasks.push({
      title: taskTitles[taskCounter % taskTitles.length]!,
      description: `Part of ${name}.`,
      status: statuses[taskCounter % statuses.length]!,
      assignee:
        taskCounter % 5 === 4 ? undefined : people[taskCounter % people.length],
      subtasks: Array.from({ length: subtaskCount }, (_, s) => ({
        title: subtaskTitles[(taskCounter + s) % subtaskTitles.length]!,
        done: (taskCounter + s) % 3 === 0,
      })),
    });
  }

  projectSeeds.push({
    name: name!,
    description: description!,
    owner,
    members,
    notes,
    tasks,
  });
});

async function clearPreviousSeed() {
  const oldUsers = await User.find({
    email: { $regex: `${SEED_EMAIL_DOMAIN.replace(".", "\\.")}$` },
  }).select("_id");
  const userIds = oldUsers.map((u) => u._id);
  if (userIds.length === 0) return;

  const projects = await Project.find({ createdBy: { $in: userIds } }).select(
    "_id",
  );
  const projectIds = projects.map((p) => p._id);

  await Promise.all([
    Subtask.deleteMany({ projectId: { $in: projectIds } }),
    Task.deleteMany({ projectId: { $in: projectIds } }),
    Notes.deleteMany({ projectId: { $in: projectIds } }),
    ProjectMember.deleteMany({
      $or: [{ projectId: { $in: projectIds } }, { userId: { $in: userIds } }],
    }),
    Session.deleteMany({ userId: { $in: userIds } }),
  ]);
  await Project.deleteMany({ _id: { $in: projectIds } });
  await User.deleteMany({ _id: { $in: userIds } });
}

// Needs an open mongoose connection. Removes the previous seed data (only
// @seed.test users and what they own), then inserts it again.
export async function seedDatabase() {
  await clearPreviousSeed();

  // Created one by one so the pre-save hook hashes the password.
  const users = new Map<string, InstanceType<typeof User>>();
  for (const u of userSeeds) {
    const doc = new User({
      username: u.username,
      fullname: u.fullname,
      email: `${u.username}${SEED_EMAIL_DOMAIN}`,
      password: PASSWORD,
      isEmailVerified: u.verified,
    });
    if (!u.verified) {
      const { hashedToken, tokenExpiry } = doc.generateTemporaryToken();
      doc.emailVerificationToken = hashedToken;
      doc.emailVerificationExpiry = new Date(tokenExpiry);
    }
    await doc.save();
    users.set(u.username, doc);
  }
  const id = (username: string) => users.get(username)!._id;

  // Placeholder sessions (alice has two devices). The refresh tokens are not
  // usable, so log in through the API to get working ones.
  const day = 24 * 60 * 60 * 1000;
  const devices = [
    ["Mozilla/5.0 (Macintosh) Chrome/120", "127.0.0.1"],
    ["Mozilla/5.0 (iPhone) Safari/17", "192.168.1.20"],
    ["Mozilla/5.0 (Windows NT 10.0) Firefox/121", "10.0.0.8"],
  ] as const;
  const sessionOwners = [
    "alice",
    "alice",
    "bob",
    ...generatedUsers.slice(0, 7),
  ];
  await Session.insertMany(
    sessionOwners.map((username, i) => ({
      userId: id(username),
      refreshTokenHash: sha256(`seed-session-${i}`),
      userAgent: devices[i % devices.length]![0],
      ip: devices[i % devices.length]![1],
      expiresAt: new Date(Date.now() + 10 * day),
    })),
  );

  const counts = { projects: 0, members: 0, notes: 0, tasks: 0, subtasks: 0 };

  // The API lists the newest project first, so insert in reverse: the first
  // project above ("Website Redesign") is then the first one in the app.
  for (const p of projectSeeds.toReversed()) {
    const project = await Project.create({
      name: p.name,
      description: p.description,
      createdBy: id(p.owner),
    });
    counts.projects++;

    const memberDocs = [
      { user: p.owner, role: PROJECT_ROLE.OWNER },
      ...p.members,
    ].map((m) => ({
      projectId: project._id,
      userId: id(m.user),
      role: m.role,
    }));
    await ProjectMember.insertMany(memberDocs);
    counts.members += memberDocs.length;

    await Notes.insertMany(
      p.notes.map((n) => ({
        projectId: project._id,
        title: n.title,
        content: n.content,
        createdBy: id(n.by),
      })),
    );
    counts.notes += p.notes.length;

    for (const t of p.tasks) {
      const task = await Task.create({
        projectId: project._id,
        title: t.title,
        description: t.description,
        status: t.status,
        assignedTo: t.assignee ? id(t.assignee) : null,
        createdBy: id(p.owner),
      });
      counts.tasks++;

      if (t.subtasks.length > 0) {
        await Subtask.insertMany(
          t.subtasks.map((s) => ({
            taskId: task._id,
            projectId: project._id,
            title: s.title,
            isCompleted: s.done,
            createdBy: id(p.owner),
          })),
        );
        counts.subtasks += t.subtasks.length;
      }
    }
  }

  return { users: users.size, sessions: sessionOwners.length, ...counts };
}

async function main() {
  if (env.NODE_ENV === "production") {
    console.error("Refusing to seed with NODE_ENV=production");
    process.exitCode = 1;
    return;
  }

  await mongoose.connect(env.MONGODB_URI);
  try {
    const counts = await seedDatabase();
    console.log("Seeded", counts);
    console.log(
      `Demo login: ${DEMO_USER.username} (or ${DEMO_USER.email}) / ${DEMO_USER.password}`,
    );
    console.log(
      `Every user: <username>${SEED_EMAIL_DOMAIN} with the same password. Unverified: ${userSeeds
        .filter((u) => !u.verified)
        .map((u) => u.username)
        .join(", ")}`,
    );
  } finally {
    await mongoose.disconnect();
  }
}

// Run only when started as a script (`pnpm seed`), not when a test imports it.
if (import.meta.main) {
  main().catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  });
}
