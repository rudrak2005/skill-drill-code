
import {
  disconnectDatabase,
  getPrismaClient,
} from "../src/index.js";

const permissions = [
  ["profile.read", "Read permitted profile information"],
  ["profile.update", "Update permitted profile information"],

  ["problem.read", "Read published problems"],
  ["problem.create", "Create problem drafts"],
  ["problem.edit.own", "Edit owned problem drafts"],
  ["problem.review", "Review submitted problem versions"],
  ["problem.publish", "Publish approved problem content"],
  ["problem.archive", "Archive problem records"],

  ["submission.create", "Submit code for evaluation"],
  ["submission.read.own", "Read own submission history"],

  ["contest.read", "Read visible contests"],
  ["contest.create", "Create contests"],
  ["contest.manage", "Manage permitted contests"],

  ["assessment.create", "Create assessments"],
  ["organization.manage", "Manage organization resources"],
  ["user.moderate", "Perform authorized moderation actions"],
  ["analytics.read", "Read authorized analytics"],
  ["billing.manage", "Manage billing configuration"],
] as const;

type PermissionCode = (typeof permissions)[number][0];

const roles: {
  code: string;
  name: string;
  description: string;
  permissions: PermissionCode[];
}[] = [
  {
    code: "USER",
    name: "User",
    description: "Standard learning platform user",
    permissions: [
      "profile.read",
      "profile.update",
      "problem.read",
      "submission.create",
      "submission.read.own",
      "contest.read",
    ],
  },
  {
    code: "AUTHOR",
    name: "Author",
    description: "Creates problem drafts",
    permissions: [
      "problem.read",
      "problem.create",
      "problem.edit.own",
    ],
  },
  {
    code: "MENTOR",
    name: "Mentor",
    description: "Supports learning workflows",
    permissions: [
      "profile.read",
      "problem.read",
      "contest.read",
    ],
  },
  {
    code: "MODERATOR",
    name: "Moderator",
    description: "Handles authorized moderation",
    permissions: [
      "problem.read",
      "problem.review",
      "user.moderate",
    ],
  },
  {
    code: "ADMIN",
    name: "Administrator",
    description: "Privileged platform administration",
    permissions: [
      "profile.read",
      "profile.update",
      "problem.read",
      "problem.create",
      "problem.edit.own",
      "problem.review",
      "problem.publish",
      "problem.archive",
      "submission.read.own",
      "contest.read",
      "contest.create",
      "contest.manage",
      "assessment.create",
      "organization.manage",
      "user.moderate",
      "analytics.read",
      "billing.manage",
    ],
  },
  {
    code: "ORGANIZATION_ADMIN",
    name: "Organization administrator",
    description: "Manages permitted organization resources",
    permissions: [
      "profile.read",
      "problem.read",
      "contest.read",
      "organization.manage",
      "analytics.read",
    ],
  },
  {
    code: "RECRUITER",
    name: "Recruiter",
    description: "Uses authorized recruitment workflows",
    permissions: [
      "problem.read",
      "contest.read",
      "assessment.create",
    ],
  },
];

async function main(): Promise<void> {
  const prisma = getPrismaClient();
  const permissionIds = new Map<string, string>();

  for (const [code, description] of permissions) {
    const record = await prisma.permission.upsert({
      where: { code },
      create: { code, description },
      update: { description },
    });

    permissionIds.set(code, record.id);
  }

  for (const item of roles) {
    const role = await prisma.role.upsert({
      where: { code: item.code },
      create: {
        code: item.code,
        name: item.name,
        description: item.description,
        isSystem: true,
      },
      update: {
        name: item.name,
        description: item.description,
        isSystem: true,
      },
    });

    for (const permissionCode of item.permissions) {
      const permissionId = permissionIds.get(permissionCode);

      if (!permissionId) {
        throw new Error(
          `Missing permission definition: ${permissionCode}`,
        );
      }

      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: role.id,
            permissionId,
          },
        },
        create: {
          roleId: role.id,
          permissionId,
        },
        update: {},
      });
    }
  }

  console.log("Initial roles and permissions seeded successfully.");
}

main()
  .catch((error: unknown) => {
    console.error("Database seeding failed.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
