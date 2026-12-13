import { z } from "zod";
import { defineService } from "../../sdk/types.js";
import { assertOk } from "../../sdk/errors.js";

const API = "https://api.github.com";
const name = /^[A-Za-z0-9_.-]+$/; // owner and repo names, also keeps them safe inside the url path

const repoParams = {
  owner: z
    .string()
    .regex(name)
    .describe("Owner of the repository (user or organisation)"),
  repo: z.string().regex(name).describe("Name of the repository")
};

const headers = {
  Accept: "application/vnd.github+json",
  "Content-Type": "application/json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "area-backend" //github rejects requests without one
};

export const github = defineService({
  id: "github",
  name: "GitHub",
  description: "Issues and pull requests on GitHub",
  auth: { type: "oauth2", provider: "github", scopes: ["repo"] },
  actions: [
    {
      id: "manual",
      name: "Manual trigger",
      description: "Starts the workflow by hand",
      kind: "manual",
      params: z.object({}),
      outputs: {}
    }
  ],
  reactions: [
    {
      id: "create_issue",
      name: "Create an issue",
      description: "Opens a new issue in a repository",
      params: z.object({
        ...repoParams,
        title: z.string().min(1).max(256),
        body: z.string().max(65536).optional(),
        labels: z.array(z.string().min(1)).max(20).optional()
      }),
      outputs: {
        number: { type: "number", description: "Number of the new issue" },
        url: { type: "string", description: "Web address of the new issue" }
      },
      execute: async (ctx, params) => {
        const { owner, repo, ...issue } = params;
        const res = await assertOk(
          await ctx.http.fetch(`${API}/repos/${owner}/${repo}/issues`, {
            method: "POST",
            headers,
            body: JSON.stringify(issue)
          })
        );
        const created = (await res.json()) as {
          number: number;
          html_url: string;
        };
        return { number: created.number, url: created.html_url };
      }
    },
    {
      id: "comment",
      name: "Comment on an issue or a PR",
      description:
        "Adds a comment to an issue or a pull request (both use the same number)",
      params: z.object({
        ...repoParams,
        number: z
          .number()
          .int()
          .positive()
          .describe("Number of the issue or pull request"),
        body: z.string().min(1).max(65536)
      }),
      outputs: {
        id: { type: "number", description: "Id of the new comment" },
        url: { type: "string", description: "Web address of the new comment" }
      },
      execute: async (ctx, params) => {
        const { owner, repo, number, body } = params;
        const res = await assertOk(
          await ctx.http.fetch(
            `${API}/repos/${owner}/${repo}/issues/${number}/comments`,
            {
              method: "POST",
              headers,
              body: JSON.stringify({ body })
            }
          )
        );
        const created = (await res.json()) as { id: number; html_url: string };
        return { id: created.id, url: created.html_url };
      }
    }
  ]
});
